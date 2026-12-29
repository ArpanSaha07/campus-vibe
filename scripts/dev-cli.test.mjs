import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseSecrets, processEnvironment } from "./lib/dev-secrets.mjs";

// Explicit opt-in: invokes the installed CLI against ONLY a loopback dummy API,
// with an isolated home and a dummy token. Never uses personal authentication.
test("native Infisical JSON contract against dummy loopback API", {
  skip: process.env.CAMPUSVIBE_NATIVE_CLI_TEST !== "1", timeout: 20_000,
}, async (t) => {
  const home = mkdtempSync(join(tmpdir(), "campusvibe-cli-contract-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const dummy = { POSTGRES_PASSWORD: "dummy:'\"$${literal}\\\nsecond line", JWT_SECRET: "dummy-jwt-for-testing-only-00000000" };
  const requests = [];
  const server = createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    requests.push(url);
    response.setHeader("Content-Type", "application/json");
    if (url.pathname === "/api/v4/secrets") {
      response.end(JSON.stringify({ secrets: Object.entries(dummy).map(([secretKey, secretValue]) => ({
        secretKey, secretValue, secretPath: "/backend", type: "shared", workspace: "dummy-project",
      })), imports: [] }));
    } else {
      response.statusCode = 404;
      response.end('{"message":"unexpected dummy API endpoint"}');
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const child = spawn(process.platform === "win32" ? "infisical.exe" : "infisical", [
    "secrets-manager", "secrets", "export", "--env=dev", "--path=/backend", "--format=json", "--silent",
    "--include-imports=false", "--expand=false", "--token=dummy-test-access-token", "--projectId=dummy-project",
    `--domain=http://127.0.0.1:${server.address().port}/api`,
  ], { cwd: home, stdio: ["ignore", "pipe", "pipe"], timeout: 15_000, env: {
    ...processEnvironment(), HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home,
    HTTP_PROXY: "", HTTPS_PROXY: "", ALL_PROXY: "", NO_PROXY: "*", NO_COLOR: "1", INFISICAL_DISABLE_TELEMETRY: "1",
  } });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  const code = await new Promise((resolve, reject) => { child.on("error", reject); child.on("close", resolve); });
  // This test never handles real credentials, but avoid echoing CLI responses.
  assert.equal(code, 0, `Dummy-only CLI contract failed (${stderr.length} diagnostic bytes; ${requests.length} requests).`);
  const parsed = parseSecrets(stdout, "/backend");
  assert.equal(parsed.POSTGRES_PASSWORD, dummy.POSTGRES_PASSWORD);
  assert.equal(parsed.JWT_SECRET, dummy.JWT_SECRET);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].searchParams.get("environment"), "dev");
  assert.equal(requests[0].searchParams.get("secretPath"), "/backend");
  assert.equal(requests[0].searchParams.get("includeImports"), "false");
  assert.equal(requests[0].searchParams.get("expandSecretReferences"), "false");
});
