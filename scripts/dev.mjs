#!/usr/bin/env node
/**
 * Start the whole local stack with one command:
 *
 *   node scripts/dev.mjs              start, building only what is missing
 *   node scripts/dev.mjs --jar        rebuild the backend jar, then start
 *   node scripts/dev.mjs --rebuild    rebuild the backend jar and every image, then start
 *   node scripts/dev.mjs --check-secrets validate Infisical dev folders without starting
 *   node scripts/dev.mjs --env-only   alias for --check-secrets
 *   node scripts/dev.mjs --stop       stop the containers, keep them
 *   node scripts/dev.mjs --down       remove the containers; data volumes are kept
 *
 * What a start does, in order — each step is skipped when there is nothing to do:
 *
 *   1. Load Infisical dev /backend and /frontend once into one memory snapshot.
 *   2. Docker is running. If the daemon is down it starts Docker Desktop
 *      (Windows, macOS) and waits up to two minutes; on Linux it says how.
 *   3. The published ports are free, or held by this project's own containers.
 *   4. The database accepts the imported credentials. Never rotate a role or
 *      delete a volume automatically (BUG-020).
 *   5. The backend jar exists. backend/Dockerfile copies a prebuilt jar
 *      rather than compiling, so with no jar the image cannot build. It is
 *      built in a throwaway Maven container, so no JDK is needed on the host,
 *      and only when missing or asked for with --jar or --rebuild. A jar older
 *      than the Java source is reported, not rebuilt.
 *   6. Images exist. With no containers yet, `docker compose build` runs first.
 *   7. `docker compose watch` runs in the foreground until Ctrl+C, and the
 *      URLs are printed once the backend and frontend actually answer.
 *
 * How it works and why: docs/architecture/dev-script.md.
 */

import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:net";
import { userInfo } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { composeEnvironment, loadSecrets, processEnvironment, shutdownEnvironment } from "./lib/dev-secrets.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DOCKER_DIR = join(ROOT, "docker");
const COMPOSE_FILE = join(DOCKER_DIR, "docker-compose.yml");
const BACKEND = join(ROOT, "backend");
// Must match the COPY in backend/Dockerfile and the watch path in compose.
const JAR = join(BACKEND, "target", "campusvibe-0.0.1-SNAPSHOT.jar");
const WIN = process.platform === "win32";
// Maven 3.9.11 is what backend/.mvn/wrapper pins; Java 25 is what CI's
// setup-java and backend/Dockerfile use. Change all three together.
const MAVEN_IMAGE = "maven:3.9.11-eclipse-temurin-25";
// Named volume holding ~/.m2, so dependencies download once, not every build.
const MAVEN_CACHE = "campusvibe-maven-cache";
const BACKEND_HEALTH = "http://localhost:8080/actuator/health";
const FRONTEND_URL = "http://localhost:3000";
const PROCESS_ENV = processEnvironment();
let composeEnv;

const USAGE = `Usage: node scripts/dev.mjs [--jar | --rebuild]
       node scripts/dev.mjs --check-secrets | --env-only | --stop | --down
--env-only is a validation-only alias for --check-secrets; no files are written.
See docs/architecture/dev-script.md.`;

const KNOWN = new Set(["--jar", "--rebuild", "--check-secrets", "--env-only", "--stop", "--down", "--help", "-h"]);
const FLAGS = new Set(process.argv.slice(2));
for (const flag of FLAGS) {
  if (!KNOWN.has(flag)) {
    console.error(`Unknown option ${flag}\n${USAGE}`);
    process.exit(1);
  }
}
const ACTIONS = ["--check-secrets", "--env-only", "--stop", "--down"].filter((flag) => FLAGS.has(flag));
if (ACTIONS.length > 1 || (ACTIONS.length === 1 && (FLAGS.has("--jar") || FLAGS.has("--rebuild")))) {
  console.error(`${ACTIONS.join(", ")} cannot be combined with other options.\n${USAGE}`);
  process.exit(1);
}
const REBUILD = FLAGS.has("--rebuild");
const REBUILD_JAR = REBUILD || FLAGS.has("--jar");

// --- output -----------------------------------------------------------------

function step(message) {
  console.log(`\n\u25b8 ${message}`);
}

function warn(message) {
  console.log(`\n\u26a0 ${message}`);
}

function fail(message) {
  console.error(`\n\u2716 ${message}`);
  process.exit(1);
}

// --- process helpers --------------------------------------------------------

/** Run `docker compose -f docker/docker-compose.yml …`. */
function compose(args, { capture = false, timeout } = {}) {
  if (!composeEnv) fail("Compose environment has not been validated.");
  return spawnSync("docker", ["compose", "-f", COMPOSE_FILE, ...args], {
    cwd: ROOT,
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    env: composeEnv,
    timeout,
  });
}

/** `docker compose ps --format json` prints an array or one object per line, by version. */
function parseJsonLines(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) return JSON.parse(trimmed);
  return trimmed
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

let resolvedConfig;
/** Secret-bearing resolved config stays in memory and is never printed. */
function composeConfig() {
  if (!resolvedConfig) {
    const res = compose(["config", "--format", "json"], { capture: true });
    if (res.status !== 0) fail("docker compose config failed. Check the Compose file and your Docker Compose installation; resolved values were not printed.");
    try {
      resolvedConfig = JSON.parse(res.stdout);
    } catch {
      fail("Docker Compose returned invalid configuration JSON; resolved values were not printed.");
    }
  }
  return resolvedConfig;
}

function dockerIsUp() {
  const res = spawnSync("docker", ["info"], { stdio: "ignore", env: PROCESS_ENV });
  if (res.error && res.error.code === "ENOENT") {
    fail("Docker is not installed, or `docker` is not on PATH. Install Docker Desktop, then run this again.");
  }
  return res.status === 0;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- 1. Docker --------------------------------------------------------------

async function ensureDocker() {
  if (dockerIsUp()) return;

  step("Docker is not running. Starting it…");
  if (WIN) {
    const exe = join(process.env.ProgramFiles ?? "C:\\Program Files", "Docker", "Docker", "Docker Desktop.exe");
    if (!existsSync(exe)) fail(`Docker Desktop was not found at ${exe}. Start Docker yourself, then run this again.`);
    spawn(exe, [], { detached: true, stdio: "ignore", env: PROCESS_ENV }).unref();
  } else if (process.platform === "darwin") {
    spawn("open", ["-a", "Docker"], { detached: true, stdio: "ignore", env: PROCESS_ENV }).unref();
  } else {
    fail("The Docker daemon is not running. Start it (usually `sudo systemctl start docker`), then run this again.");
  }

  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    await sleep(3_000);
    if (dockerIsUp()) {
      console.log("  Docker is up.");
      return;
    }
  }
  fail("Docker did not become ready within two minutes. Check Docker Desktop, then run this again.");
}

// --- 3. ports ---------------------------------------------------------------

/** Resolve true when nothing is listening on host:port. */
function canBind(port, host) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen({ port, host, exclusive: true });
  });
}

/**
 * Compose claims each port as it starts that service, so a taken 3000 is only
 * found after the database, the object store and the backend are already up.
 * Check first.
 * A port held by this project's own containers is fine: compose reuses them.
 */
async function checkPorts() {
  const wanted = new Map(); // port -> service
  for (const [service, def] of Object.entries(composeConfig().services ?? {})) {
    for (const mapping of def.ports ?? []) {
      if (mapping.published) wanted.set(Number(mapping.published), service);
    }
  }

  const ours = new Set();
  const ps = compose(["ps", "--format", "json"], { capture: true });
  if (ps.status === 0) {
    for (const container of parseJsonLines(ps.stdout)) {
      for (const publisher of container.Publishers ?? []) {
        if (publisher.PublishedPort) ours.add(publisher.PublishedPort);
      }
    }
  }

  const taken = [];
  for (const [port, service] of wanted) {
    if (ours.has(port)) continue;
    // Docker publishes on 0.0.0.0; a dev server often binds 127.0.0.1 only.
    // Either one being taken blocks compose.
    if ((await canBind(port, "0.0.0.0")) && (await canBind(port, "127.0.0.1"))) continue;
    const holder = spawnSync("docker", ["ps", "--filter", `publish=${port}`, "--format", "{{.Names}}"], {
      encoding: "utf8",
      env: PROCESS_ENV,
    }).stdout?.trim();
    taken.push(`    ${port} for ${service}` + (holder ? `, held by the container ${holder}` : ""));
  }
  if (taken.length === 0) return;

  const find = WIN ? "netstat -ano | findstr :<port>" : "lsof -i :<port>";
  fail(
    `These ports are taken by something other than CampusVibe:\n${taken.join("\n")}\n` +
      `  Free them and run this again. To see what holds one: ${find}`,
  );
}

// --- 4. database credentials ------------------------------------------------

/** pg_isready and loopback trust cannot validate passwords; use the app's db host. */
function checkDatabaseCredentials() {
  step("Starting the local database and checking credentials (shared data is kept)...");
  if (compose(["up", "-d", "--wait", "db"]).status !== 0) fail("The db service did not become healthy.");
  // Expand quoted environment references inside the container. Passwords never
  // become command arguments or SQL, even when they contain quotes/newlines.
  const check = 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -X -h db -U "$POSTGRES_USER" -d "$POSTGRES_DB" -w -v ON_ERROR_STOP=1 -c "SELECT 1"';
  const res = compose(["exec", "-T", "db", "sh", "-c", check], { capture: true, timeout: 30_000 });
  if (res.status !== 0) {
    fail(
      "The local database did not accept the Infisical credentials. Restore the exact existing\n" +
        "  POSTGRES_DB, POSTGRES_USER and POSTGRES_PASSWORD in Infisical dev /backend, then restart.\n" +
        "  No role was changed and no volume was removed. For an intentional local-only rotation,\n" +
        "  see docs/architecture/dev-script.md (interactive psql password prompt). All worktrees share this database.",
    );
  }
}

// --- 5. backend jar ---------------------------------------------------------

/** Newest modification time of any file under dir, in ms. */
function newestMtime(dir) {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    const time = entry.isDirectory() ? newestMtime(path) : statSync(path).mtimeMs;
    if (time > newest) newest = time;
  }
  return newest;
}

/** The jar is never rebuilt on its own, so say when it is behind the source. */
function reportStaleJar() {
  const jarTime = statSync(JAR).mtimeMs;
  const sourceTime = Math.max(newestMtime(join(BACKEND, "src")), statSync(join(BACKEND, "pom.xml")).mtimeMs);
  if (sourceTime <= jarTime) return;
  warn(
    "The backend jar is older than the backend source, so the backend will run the old code.\n" +
      "  Rerun with --jar to rebuild it.",
  );
}

/**
 * Build in a throwaway Maven container rather than with backend/mvnw, so the
 * host needs Docker and nothing else: no JDK, no JAVA_HOME. backend/ is
 * mounted, so the jar lands in backend/target exactly where a host build puts
 * it, and compose watch syncs it in from there.
 */
function ensureJar() {
  if (existsSync(JAR) && !REBUILD_JAR) {
    reportStaleJar();
    return;
  }

  step(
    existsSync(JAR)
      ? "Rebuilding the backend jar in a Maven container (tests skipped)…"
      : "No backend jar yet. Building it in a Maven container (tests skipped)…",
  );
  console.log(`  ${MAVEN_IMAGE}; the first build downloads the image and dependencies and is slow.`);

  // The container runs as root. On Linux a bind mount keeps that owner, which
  // would leave backend/target undeletable by you, so hand it back at the end.
  // Docker Desktop (Windows, macOS) maps ownership itself.
  let build = "mvn -q -B -DskipTests package";
  if (process.platform === "linux") {
    const { uid, gid } = userInfo();
    build += ` && chown -R ${uid}:${gid} target`;
  }

  const res = spawnSync(
    "docker",
    ["run", "--rm", "-v", `${BACKEND}:/workspace`, "-v", `${MAVEN_CACHE}:/root/.m2`, "-w", "/workspace", MAVEN_IMAGE, "sh", "-c", build],
    { stdio: "inherit", env: PROCESS_ENV },
  );
  if (res.status !== 0 || !existsSync(JAR)) fail("The backend build failed; see the Maven output above.");
  console.log(`  Built ${JAR}`);
}

// --- 6. images --------------------------------------------------------------

function ensureImages() {
  // The credential check has already created db. Only app containers tell us
  // whether this is an existing stack with images built on an earlier start.
  const ps = compose(["ps", "-a", "-q", "backend", "frontend"], { capture: true });
  const hasContainers = ps.status === 0 && ps.stdout.trim() !== "";
  if (hasContainers && !REBUILD) return;

  step(REBUILD ? "Rebuilding the images…" : "No containers yet. Building the images…");
  if (compose(["build"]).status !== 0) fail("docker compose build failed; see the output above.");
}

// --- 7. watch, and say when it is ready -------------------------------------

/** True once url answers with any status below 500 within timeoutMs. */
async function answers(url, timeoutMs) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return res.status < 500;
  } catch {
    return false;
  }
}

/**
 * Run compose watch in the foreground and, alongside it, poll the backend's
 * health endpoint and then the frontend. The URLs are printed once both
 * answer, not when the containers merely start: the backend runs Flyway first,
 * and next dev compiles the first page on its first request.
 */
function watch() {
  step("Starting the stack with docker compose watch. Ctrl+C to stop watching.");
  const child = spawn("docker", ["compose", "-f", COMPOSE_FILE, "watch"], { cwd: ROOT, stdio: "inherit", env: composeEnv });

  // Ctrl+C reaches compose as well; let it shut down and exit with its code.
  process.on("SIGINT", () => {});

  let exited = false;
  const done = new Promise((resolve) => {
    child.on("exit", (code) => {
      exited = true;
      resolve(code ?? 1);
    });
    child.on("error", () => {
      exited = true;
      console.error("Could not start Docker Compose Watch. Check your Docker installation.");
      resolve(1);
    });
  });

  (async () => {
    const deadline = Date.now() + 10 * 60_000;
    let backendUp = false;
    while (!exited && Date.now() < deadline) {
      await sleep(3_000);
      backendUp ||= await answers(BACKEND_HEALTH, 5_000);
      // Generous timeout: the first request to next dev compiles the page.
      if (backendUp && (await answers(FRONTEND_URL, 60_000))) {
        if (!exited) {
          console.log(
            "\n\u2714 CampusVibe is up.\n" +
              `    Frontend  ${FRONTEND_URL}\n` +
              "    API       http://localhost:8080\n" +
              "  Ctrl+C stops watching. node scripts/dev.mjs --stop or --down stops the containers.\n",
          );
        }
        return;
      }
    }
    if (!exited) warn("The app is still not answering after ten minutes. Check the compose output above.");
  })();

  return done;
}

// --- --stop and --down ------------------------------------------------------

/**
 * stop keeps the containers; down removes them and the network. Neither
 * touches the named data volumes. Only `down -v` would, and that
 * stays a command you type yourself.
 */
function shutDown(mode) {
  if (!dockerIsUp()) {
    step("Docker is not running, so nothing is running.");
    return 0;
  }
  // Interpolation is still required, but these commands never start services.
  composeEnv = shutdownEnvironment();
  step(
    mode === "stop"
      ? "Stopping the containers. They stay, and node scripts/dev.mjs starts them again…"
      : "Removing the containers and network. The database and uploads are kept…",
  );
  console.log("  Every checkout of this repo shares these containers, so this stops the other checkouts' stack too.");
  return compose([mode]).status ?? 1;
}

// --- main -------------------------------------------------------------------

if (FLAGS.has("--help") || FLAGS.has("-h")) {
  console.log(USAGE);
  process.exit(0);
}

if (FLAGS.has("--stop")) process.exit(shutDown("stop"));
if (FLAGS.has("--down")) process.exit(shutDown("down"));

step("Loading and validating Infisical dev /backend and /frontend secrets…");
try {
  composeEnv = composeEnvironment(loadSecrets({ root: ROOT }));
} catch (error) {
  fail(error.message);
}
if (FLAGS.has("--check-secrets") || FLAGS.has("--env-only")) {
  console.log("  Development secrets validated. No files were written and no services were started.");
  process.exit(0);
}

await ensureDocker();
await checkPorts();
checkDatabaseCredentials();
ensureJar();
ensureImages();
process.exit(await watch());
