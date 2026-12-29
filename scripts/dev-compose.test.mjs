import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { composeEnvironment, processEnvironment } from "./lib/dev-secrets.mjs";

test("installed Compose ignores old env files, keeps defaults and enforces CI guards", {
  skip: process.env.CAMPUSVIBE_COMPOSE_TEST !== "1",
}, (t) => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const scratch = mkdtempSync(join(tmpdir(), "campusvibe-compose-test-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  mkdirSync(join(scratch, "docker"));
  const file = join(scratch, "docker/docker-compose.yml");
  cpSync(join(root, "docker/docker-compose.yml"), file);
  const old = "POSTGRES_PASSWORD=old-file\nJWT_SECRET=old-file\nOPENAI_API_KEY=old-file\nSPRING_PROFILES_ACTIVE=prod\n";
  writeFileSync(join(scratch, ".env"), old);
  writeFileSync(join(scratch, "docker/.env"), old);
  const dummy = { POSTGRES_PASSWORD: "dummy:'\"$${literal}\\\nsecond line", JWT_SECRET: "dummy-jwt-value-for-testing-only-000000" };
  const env = composeEnvironment(dummy, { ...process.env, OPENAI_API_KEY: "stale-shell", COMPOSE_ENV_FILES: "absent.env" });
  const config = (childEnv) => spawnSync("docker", ["compose", "-f", file, "config", "--format", "json"], {
    cwd: scratch, env: childEnv, encoding: "utf8", timeout: 30_000,
  });
  const result = config(env);
  assert.equal(result.status, 0, "Compose dummy interpolation failed; output suppressed.");
  const { services } = JSON.parse(result.stdout);
  // `compose config` escapes dollars for re-loadable output. Startup uses this
  // config only for ports, never as a source of secret values for other calls.
  assert.equal(services.db.environment.POSTGRES_PASSWORD, dummy.POSTGRES_PASSWORD.replaceAll("$", () => "$$"));
  assert.equal(services.backend.environment.JWT_SECRET, dummy.JWT_SECRET);
  assert.equal(services.backend.environment.OPENAI_API_KEY, "");
  assert.equal(services.backend.environment.SPRING_PROFILES_ACTIVE, "dev");
  assert.equal(services.backend.environment.AWS_S3_ENDPOINT, "http://s3mock:9090");
  assert.equal(services.backend.environment.SPRING_DATASOURCE_URL, "jdbc:postgresql://db:5432/campusvibe");
  assert.deepEqual(Object.keys(services.frontend.environment).sort(), ["API_INTERNAL_URL", "NEXT_PUBLIC_API_URL", "NEXT_PUBLIC_GOOGLE_CLIENT_ID", "NEXT_PUBLIC_TURNSTILE_SITE_KEY"]);
  assert.equal(services.frontend.build.args?.JWT_SECRET, undefined);
  const ignores = services.frontend.develop.watch[0].ignore;
  for (const pattern of [".env", ".env.*", "**/.env", "**/.env.*"]) assert.ok(ignores.includes(pattern));

  // Same guard behavior as CI; no personal Infisical login involved.
  for (const required of ["POSTGRES_PASSWORD", "JWT_SECRET"]) {
    const missing = { ...env };
    delete missing[required];
    const failed = config(missing);
    assert.notEqual(failed.status, 0);
    assert.ok(failed.stderr.includes(required));
  }
  // CI intentionally keeps its own file-based test environment. This operation
  // uses only scratch dummy files, and the committed workflow is untouched.
  const ci = config(processEnvironment());
  assert.equal(ci.status, 0, "CI-style dummy env-file interpolation failed.");
  assert.equal(JSON.parse(ci.stdout).services.db.environment.POSTGRES_PASSWORD, "old-file");
});
