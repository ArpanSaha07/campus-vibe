// Imported only by dev.test.mjs into a scratch checkout. Never contacts Docker
// or Infisical; all values are dummy test data.
import childProcess from "node:child_process";
import fs from "node:fs";
import { EventEmitter } from "node:events";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";

const mode = process.env.DEV_TEST_MODE;
const root = process.env.DEV_TEST_ROOT;
const calls = [];
const password = "dummy:'\"$${literal}\\\nsecond line";
const jwt = "dummy-jwt-value-for-testing-only-000000";
let snapshot;
const realRead = fs.readFileSync;
fs.readFileSync = (path, ...args) => {
  if (/(^|[/\\])\.env(?:\.|$)/.test(String(path))) throw new Error("Unexpected secret-file read");
  return realRead(path, ...args);
};

function record(command, args, options) {
  const isCompose = args[0] === "compose";
  if (isCompose) snapshot ??= options.env;
  calls.push({
    command, args,
    sameSnapshot: !isCompose || options.env === snapshot,
    secretsCorrect: options.env?.POSTGRES_PASSWORD === password && options.env?.JWT_SECRET === jwt,
    optionalAbsent: !Object.hasOwn(options.env ?? {}, "OPENAI_API_KEY"),
    privateAbsent: !Object.hasOwn(options.env ?? {}, "AWS_ACCESS_KEY_ID") &&
      !Object.hasOwn(options.env ?? {}, "INFISICAL_TOKEN") && !Object.hasOwn(options.env ?? {}, "NEXT_PUBLIC_JWT_SECRET"),
    envFileDisabled: options.env?.COMPOSE_DISABLE_ENV_FILE === "1" && !Object.hasOwn(options.env, "COMPOSE_ENV_FILES"),
    project: options.env?.COMPOSE_PROJECT_NAME,
    noAppSecrets: !Object.hasOwn(options.env ?? {}, "JWT_SECRET") && !Object.hasOwn(options.env ?? {}, "POSTGRES_PASSWORD"),
    shutdownDummy: options.env?.POSTGRES_PASSWORD === "unused",
  });
}

childProcess.spawnSync = (command, args, options = {}) => {
  record(command, args, options);
  if (command.startsWith("infisical")) {
    if (mode === "auth") return { status: 1, stderr: `401 not logged in ${password}`, stdout: jwt };
    if (mode === "missing-cli") return { error: { code: "ENOENT" }, status: null };
    if (mode === "malformed") return { status: 0, stdout: `invalid ${password}`, stderr: "" };
    if (args.includes("--path=/frontend")) {
      if (mode === "frontend-auth") return { status: 1, stderr: `401 ${password}` };
      if (mode === "wrong-folder") return { status: 0, stdout: JSON.stringify([{ key: "JWT_SECRET", value: jwt }]) };
      return { status: 0, stdout: "[]", stderr: "" };
    }
    return { status: 0, stdout: JSON.stringify([
      { key: "POSTGRES_PASSWORD", value: password },
      { key: "JWT_SECRET", value: mode === "short-jwt" ? "short" : jwt },
      { key: "UNKNOWN_SECRET", value: "never-injected" },
      { key: "NEXT_PUBLIC_JWT_SECRET", value: jwt },
    ]), stderr: "" };
  }
  if (command !== "docker") throw new Error("Unexpected executable in test");
  if (args[0] === "info") return { status: 0 };
  if (args[0] === "run") {
    fs.mkdirSync(join(root, "backend", "target"), { recursive: true });
    fs.writeFileSync(join(root, "backend", "target", "campusvibe-0.0.1-SNAPSHOT.jar"), "dummy jar");
    return { status: mode === "jar-fail" ? 8 : 0 };
  }
  const operation = args[3];
  if (operation === "config") {
    if (mode === "config-fail") return { status: 1, stderr: password };
    if (mode === "config-json") return { status: 0, stdout: password };
    return { status: 0, stdout: JSON.stringify({ name: "docker", services: {
      backend: { ports: [{ published: "8080" }] }, frontend: { ports: [{ published: "3000" }] },
    } }) };
  }
  if (operation === "ps") {
    return { status: 0, stdout: args.includes("--format")
      ? JSON.stringify([{ Publishers: [{ PublishedPort: 8080 }, { PublishedPort: 3000 }] }])
      : mode === "existing" ? "existing-containers" : "" };
  }
  if (operation === "exec") {
    if (!args.at(-1).includes("-h db ")) throw new Error("Credential check must use the app network, not loopback trust");
    return { status: mode === "db-fail" ? 2 : 0, stdout: "", stderr: password };
  }
  if (["stop", "down"].includes(operation)) return { status: mode === "shutdown-fail" ? 7 : 0 };
  if (["up", "build"].includes(operation)) return { status: 0 };
  throw new Error(`Unexpected Docker operation: ${operation}`);
};

const timer = globalThis.setTimeout;
globalThis.setTimeout = (callback, ms, ...args) => timer(callback, ms === 3000 ? 0 : ms, ...args);
globalThis.fetch = async (url) => { calls.push({ health: url }); return { status: 200 }; };
childProcess.spawn = (command, args, options) => {
  record(command, args, options);
  const child = new EventEmitter();
  timer(() => {
    if (mode === "interrupt") process.emit("SIGINT");
    child.emit("exit", mode === "interrupt" ? 130 : 0);
  }, 30);
  return child;
};
syncBuiltinESMExports();
process.on("exit", () => console.log(`DEV_TEST_CALLS=${JSON.stringify(calls)}`));
