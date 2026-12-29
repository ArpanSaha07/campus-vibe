import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import { COMPOSE_KEYS, composeEnvironment, loadSecrets, parseSecrets, processEnvironment, shutdownEnvironment, validateSecrets } from "./lib/dev-secrets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const valid = { POSTGRES_PASSWORD: "dummy:'\"$${literal}\\\nsecond line", JWT_SECRET: "dummy-jwt-value-for-testing-only-000000" };
const exportJson = (values) => JSON.stringify(Object.entries(values).map(([key, value]) => ({ key, value, secretPath: "/" })));
function scratch(t) {
  const path = mkdtempSync(join(tmpdir(), "campusvibe-dev-test-"));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

test("allowlist matches every Compose interpolation and excludes unknown public secrets", () => {
  const compose = readFileSync(join(root, "docker/docker-compose.yml"), "utf8").replace(/^\s*#.*$/gm, "");
  const keys = new Set([...compose.matchAll(/(?<!\$)\$\{([A-Z][A-Z0-9_]*):/g)].map((match) => match[1]));
  assert.deepEqual([...COMPOSE_KEYS].sort(), [...keys].sort());
  const env = composeEnvironment({ ...valid, NEXT_PUBLIC_JWT_SECRET: valid.JWT_SECRET });
  assert.equal(env.NEXT_PUBLIC_JWT_SECRET, undefined);
});

test("JSON contract preserves punctuation, newlines, empty optional values and UTF-8", () => {
  const values = { ...valid, JWT_SECRET: "é".repeat(16), OPENAI_API_KEY: "", UNKNOWN: "not-injected" };
  const parsed = parseSecrets(exportJson(values));
  assert.equal(parsed.POSTGRES_PASSWORD, valid.POSTGRES_PASSWORD);
  assert.equal(parsed.OPENAI_API_KEY, "");
  assert.equal(parsed.UNKNOWN, undefined);
  assert.doesNotThrow(() => validateSecrets(parsed));
});

test("invalid exports and required secrets fail without reflecting input", () => {
  for (const raw of ["private-input-invalid", "null", "{}", '[{"key":"JWT_SECRET","value":7}]',
    '[{"key":"A","value":"x"},{"key":"A","value":"y"}]',
    '[{"key":"A","value":"x","secretValueHidden":true}]',
    '[{"key":"A","value":"x","secretPath":"/prod"}]',
    '[{"key":"A","value":"a\\u0000b"}]']) {
    assert.throws(() => parseSecrets(raw), (error) => !error.message.includes("private-input") && /invalid/.test(error.message));
  }
  for (const values of [{}, { ...valid, POSTGRES_PASSWORD: " " }, { ...valid, JWT_SECRET: "é".repeat(15) }]) {
    assert.throws(() => validateSecrets(values), /POSTGRES_PASSWORD|JWT_SECRET/);
  }
});

test("Compose uses only its snapshot and OS settings, clearing stale overrides including Windows casing", () => {
  const base = { Path: "dummy-path", SystemRoot: "dummy-system", HOME: "dummy-home", DOCKER_CONTEXT: "desktop-linux",
    POSTGRES_PASSWORD: "stale", JWT_SECRET: "stale", OPENAI_API_KEY: "stale", openai_api_key: "stale",
    COMPOSE_ENV_FILES: "old.env", compose_env_files: "other.env", COMPOSE_DISABLE_ENV_FILE: "0",
    COMPOSE_PROJECT_NAME: "wrong-project", SPRING_DATASOURCE_URL: "jdbc:postgresql://production/db",
    AWS_ACCESS_KEY_ID: "production", INFISICAL_TOKEN: "token", NODE_OPTIONS: "--inspect", OTHER: "private" };
  const before = { ...base };
  const env = composeEnvironment(valid, base);
  assert.deepEqual(base, before);
  assert.equal(env.POSTGRES_PASSWORD, valid.POSTGRES_PASSWORD);
  assert.equal(env.COMPOSE_DISABLE_ENV_FILE, "1");
  assert.equal(env.COMPOSE_PROJECT_NAME, "docker");
  assert.equal(env.Path, base.Path);
  for (const name of ["OPENAI_API_KEY", "openai_api_key", "COMPOSE_ENV_FILES", "compose_env_files",
    "SPRING_DATASOURCE_URL", "AWS_ACCESS_KEY_ID", "INFISICAL_TOKEN", "NODE_OPTIONS", "OTHER"]) assert.equal(env[name], undefined);
  assert.equal(Object.isFrozen(env), true);
  assert.equal(processEnvironment(base).JWT_SECRET, undefined);
  assert.equal(shutdownEnvironment(base).POSTGRES_PASSWORD, "unused");
});

test("local restrictions reject profiles, remote services, real AWS credentials and JDBC options", () => {
  for (const [key, value] of Object.entries({ SPRING_PROFILES_ACTIVE: "dev,prod", AWS_S3_ENDPOINT: "https://s3.amazonaws.com",
    AWS_S3_ACCESS_KEY: "AKIA-example", AWS_S3_SECRET_KEY: "live-key", API_INTERNAL_URL: "https://api.example.com",
    POSTGRES_DB: "db?host=production", NEXT_PUBLIC_API_URL: "https://prod.example.com", APP_BASE_URL: "http://localhost:3000@prod.example.com" })) {
    assert.throws(() => validateSecrets({ ...valid, [key]: value }), new RegExp(key));
  }
});

test("loader fetches each folder once with bounded native spawns and discards shell overrides", (t) => {
  const project = scratch(t);
  writeFileSync(join(project, ".infisical.yaml"), "general:\n  project_id: dummy-project\n");
  let calls = 0;
  const values = loadSecrets({ root: project, platform: "win32", base: { PATH: "dummy", INFISICAL_PROFILE: "personal",
    INFISICAL_TOKEN: "forbidden", INFISICAL_PROJECT_ID: "wrong-project", JWT_SECRET: "stale" },
    run(command, args, options) {
      calls++;
      assert.equal(command, "infisical.exe");
      for (const flag of ["--env=dev", `--path=${calls === 1 ? "/backend" : "/frontend"}`, "--format=json", "--silent", "--expand=false", "--include-imports=false"]) assert.ok(args.includes(flag));
      assert.equal(options.cwd, project);
      assert.equal(options.shell, false);
      assert.equal(options.timeout, 30_000);
      assert.deepEqual(options.stdio, ["ignore", "pipe", "pipe"]);
      assert.equal(options.env.INFISICAL_PROFILE, "personal");
      for (const key of ["INFISICAL_TOKEN", "INFISICAL_PROJECT_ID", "JWT_SECRET"]) assert.equal(options.env[key], undefined);
      return { status: 0, stdout: exportJson(calls === 1 ? valid : {}).replaceAll('"secretPath":"/"', '"secretPath":"/backend"') };
    } });
  assert.equal(calls, 2);
  assert.equal(values.POSTGRES_PASSWORD, valid.POSTGRES_PASSWORD);
});

test("missing project, CLI, authentication, network and malformed output give sanitized guidance", (t) => {
  const project = scratch(t);
  assert.throws(() => loadSecrets({ root: project, run() { assert.fail("must not export"); } }), /infisical init/);
  writeFileSync(join(project, ".infisical.json"), '{"workspaceId":"dummy-project"}');
  for (const [result, expected] of [
    [{ error: { code: "ENOENT" } }, /not found on PATH/],
    [{ error: { code: "ETIMEDOUT" } }, /30 seconds/],
    [{ status: 1, stderr: "401 expired private-input" }, /infisical login/],
    [{ status: 1, stderr: "network down private-input" }, /connection/],
    [{ status: 0, stdout: "invalid private-input" }, /invalid/],
    [{ status: 0, stdout: "[]" }, /POSTGRES_PASSWORD/],
  ]) assert.throws(() => loadSecrets({ root: project, run: () => result }), (error) => expected.test(error.message) && !error.message.includes("private-input"));
});

function runDev(t, flags = [], mode = "normal", oldFile = false) {
  const project = scratch(t);
  mkdirSync(join(project, "scripts/lib"), { recursive: true });
  mkdirSync(join(project, "docker"));
  mkdirSync(join(project, "backend/src"), { recursive: true });
  for (const path of ["scripts/dev.mjs", "scripts/lib/dev-secrets.mjs", "docker/docker-compose.yml"]) cpSync(join(root, path), join(project, path));
  writeFileSync(join(project, "backend/pom.xml"), "dummy");
  if (mode === "existing") {
    mkdirSync(join(project, "backend/target"));
    writeFileSync(join(project, "backend/target/campusvibe-0.0.1-SNAPSHOT.jar"), "existing dummy jar");
  }
  writeFileSync(join(project, ".infisical.yaml"), "general:\n  project_id: dummy-project\n");
  if (oldFile) writeFileSync(join(project, "docker/.env"), "POSTGRES_PASSWORD=stale-file\nJWT_SECRET=stale-file\n");
  const result = spawnSync(process.execPath, ["--import", pathToFileURL(join(root, "scripts/test/dev-preload.mjs")).href, join(project, "scripts/dev.mjs"), ...flags], {
    encoding: "utf8", timeout: 15_000, env: { ...process.env, DEV_TEST_MODE: mode, DEV_TEST_ROOT: project,
      OPENAI_API_KEY: "stale-shell", JWT_SECRET: "stale-shell", AWS_ACCESS_KEY_ID: "production",
      INFISICAL_TOKEN: "forbidden", NEXT_PUBLIC_JWT_SECRET: "private", COMPOSE_ENV_FILES: "old.env" },
  });
  assert.ifError(result.error);
  const calls = JSON.parse(result.stdout.match(/^DEV_TEST_CALLS=(.*)$/m)?.[1] ?? "[]");
  const output = result.stdout.replace(/^DEV_TEST_CALLS=.*$/m, "") + result.stderr;
  assert.equal(output.includes(valid.POSTGRES_PASSWORD), false);
  assert.equal(output.includes(valid.JWT_SECRET), false);
  assert.equal(existsSync(join(project, "docker/.env")), oldFile);
  if (oldFile) assert.equal(readFileSync(join(project, "docker/.env"), "utf8"), "POSTGRES_PASSWORD=stale-file\nJWT_SECRET=stale-file\n");
  return { ...result, calls, output };
}

test("startup, jar/rebuild, readiness and foreground watch all use one snapshot", (t) => {
  for (const flags of [[], ["--jar"], ["--rebuild"]]) {
    const result = runDev(t, flags, "normal", true);
    assert.equal(result.status, 0, result.output);
    assert.equal(result.calls.filter((call) => call.command?.startsWith("infisical")).length, 2);
    const composeCalls = result.calls.filter((call) => call.args?.[0] === "compose");
    for (const call of composeCalls) {
      assert.ok(call.sameSnapshot && call.secretsCorrect && call.optionalAbsent && call.privateAbsent && call.envFileDisabled);
      assert.equal(call.project, "docker");
    }
    for (const op of ["config", "ps", "up", "exec", "build", "watch"]) assert.ok(composeCalls.some((call) => call.args[3] === op), op);
    for (const call of result.calls.filter((call) => ["info", "run"].includes(call.args?.[0]))) assert.ok(call.noAppSecrets && call.privateAbsent);
    assert.deepEqual(result.calls.filter((call) => call.health).map((call) => call.health), ["http://localhost:8080/actuator/health", "http://localhost:3000"]);
    assert.equal(JSON.stringify(result.calls).includes("ALTER USER"), false);
  }
});

test("validation aliases start nothing; help and teardown never use Infisical", (t) => {
  for (const flag of ["--check-secrets", "--env-only"]) {
    const result = runDev(t, [flag]);
    assert.equal(result.status, 0);
    assert.equal(result.calls.length, 2);
    assert.ok(result.calls[0].command.startsWith("infisical"));
  }
  for (const flag of ["--help", "--stop", "--down"]) {
    const result = runDev(t, [flag], "auth", true);
    assert.equal(result.status, 0);
    assert.equal(result.calls.some((call) => call.command?.startsWith("infisical")), false);
    if (flag === "--help") assert.equal(result.calls.length, 0);
    else {
      const call = result.calls.find((call) => call.args?.[0] === "compose");
      assert.ok(call.shutdownDummy && call.envFileDisabled && call.optionalAbsent);
      assert.deepEqual(call.args.slice(3), [flag.slice(2)]);
    }
  }
});

test("existing artifacts are reused; jar and rebuild flags force their respective work", (t) => {
  for (const flags of [[], ["--jar"], ["--rebuild"]]) {
    const result = runDev(t, flags, "existing");
    assert.equal(result.status, 0, result.output);
    const maven = result.calls.some((call) => call.args?.[0] === "run");
    const images = result.calls.some((call) => call.args?.[3] === "build");
    assert.equal(maven, flags.length > 0);
    assert.equal(images, flags.includes("--rebuild"));
    const query = result.calls.find((call) => call.args?.includes("-q"));
    assert.deepEqual(query.args.slice(-2), ["backend", "frontend"]);
  }
});

test("failures stop before app startup, preserve exit codes and do not print secrets", (t) => {
  for (const mode of ["auth", "frontend-auth", "wrong-folder", "missing-cli", "malformed", "short-jwt", "config-fail", "config-json", "db-fail", "jar-fail"]) {
    const result = runDev(t, [], mode);
    assert.equal(result.status, 1, mode);
    assert.equal(result.calls.some((call) => call.args?.includes("watch")), false);
    if (["auth", "frontend-auth", "wrong-folder", "missing-cli", "malformed", "short-jwt"].includes(mode)) assert.equal(result.calls.some((call) => call.command === "docker"), false);
    if (mode === "db-fail") assert.match(result.output, /No role was changed/);
  }
  assert.equal(runDev(t, ["--stop"], "shutdown-fail").status, 7);
  assert.equal(runDev(t, [], "interrupt").status, 130);
  for (const flags of [["--unknown"], ["--down", "--jar"], ["--check-secrets", "--rebuild"]]) {
    const result = runDev(t, flags);
    assert.equal(result.status, 1);
    assert.equal(result.calls.length, 0);
  }
});
