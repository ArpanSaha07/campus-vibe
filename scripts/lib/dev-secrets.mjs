import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

// Only variables interpolated by docker/docker-compose.yml. A test checks parity.
export const COMPOSE_KEYS = Object.freeze([
  "POSTGRES_DB", "POSTGRES_USER", "POSTGRES_PASSWORD", "JWT_SECRET", "SPRING_PROFILES_ACTIVE",
  "OPENAI_API_KEY", "OPENAI_EMBEDDING_MODEL", "OPENAI_BASE_URL", "OPENAI_CONNECT_TIMEOUT",
  "OPENAI_READ_TIMEOUT", "OPENAI_MAX_RETRIES", "OPENAI_CHAT_MODEL", "OPENAI_MAX_OUTPUT_TOKENS",
  "OPENAI_CHAT_TIMEOUT", "ANTHROPIC_API_KEY", "INSTAGRAM_IMPORT_ENABLED", "INSTAGRAM_FETCHER_URL",
  "INSTAGRAM_FETCHER_API_KEY", "INSTAGRAM_IMPORT_MAX_ACCOUNTS", "GOOGLE_CLIENT_ID", "GOOGLE_PLACES_API_KEY",
  "SPRING_MAIL_HOST", "SPRING_MAIL_PORT", "SPRING_MAIL_USERNAME", "SPRING_MAIL_PASSWORD", "MAIL_FROM",
  "EMAIL_NOTIFICATIONS_ENABLED", "EMAIL_NOTIFICATIONS_ONLY_TO", "EMAIL_MAILING_ADDRESS", "EMAIL_DIGEST_FROM",
  "APP_BASE_URL", "APP_BOOTSTRAP_ADMIN_ENABLED", "APP_BOOTSTRAP_ADMIN_EMAIL", "DEV_SEED_ENABLED",
  "TURNSTILE_SECRET_KEY", "AUTH_SESSION_TTL", "AUTH_SESSION_COOKIE_SECURE", "AUTH_RATE_LIMIT_ENABLED",
  "AUTH_RATE_LIMIT_IP_REQUESTS", "AUTH_RATE_LIMIT_WINDOW", "AUTH_RATE_LIMIT_SESSION_REQUESTS",
  "AUTH_RATE_LIMIT_TRUST_XFF", "AUTH_RATE_LIMIT_TRUSTED_PROXY_HOPS", "AWS_S3_BUCKET", "AWS_REGION",
  "AWS_S3_ENDPOINT", "AWS_S3_ACCESS_KEY", "AWS_S3_SECRET_KEY", "NEXT_PUBLIC_API_URL",
  "NEXT_PUBLIC_GOOGLE_CLIENT_ID", "NEXT_PUBLIC_TURNSTILE_SITE_KEY", "API_INTERNAL_URL",
]);
const MANAGED = new Set(COMPOSE_KEYS);
export const SECRET_PATHS = Object.freeze(["/backend", "/frontend"]);
const FRONTEND_KEYS = new Set(["API_INTERNAL_URL", "NEXT_PUBLIC_API_URL", "NEXT_PUBLIC_GOOGLE_CLIENT_ID", "NEXT_PUBLIC_TURNSTILE_SITE_KEY"]);

// Keep executable lookup, CLI login storage, Docker transport and terminal/proxy
// settings. Arbitrary application variables, AWS credentials, NODE_OPTIONS and
// COMPOSE_* overrides must not reach child processes.
const PROCESS_KEYS = new Set([
  "PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC", "SYSTEMDRIVE", "PROGRAMFILES",
  "PROGRAMFILES(X86)", "PROGRAMW6432", "USERPROFILE", "HOMEDRIVE", "HOMEPATH", "HOME",
  "APPDATA", "LOCALAPPDATA", "TEMP", "TMP", "TMPDIR", "USER", "USERNAME", "LOGNAME",
  "TERM", "COLORTERM", "LANG", "LC_ALL", "LC_CTYPE", "TZ", "NO_COLOR", "FORCE_COLOR",
  "DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_CONFIG", "DOCKER_CERT_PATH", "DOCKER_TLS",
  "DOCKER_TLS_VERIFY", "DOCKER_API_VERSION", "DOCKER_DEFAULT_PLATFORM", "DOCKER_BUILDKIT",
  "BUILDKIT_PROGRESS", "BUILDX_BUILDER", "SSH_AUTH_SOCK", "HTTP_PROXY", "HTTPS_PROXY",
  "ALL_PROXY", "NO_PROXY", "SSL_CERT_FILE", "SSL_CERT_DIR",
]);

export function processEnvironment(base = process.env) {
  return Object.fromEntries(Object.entries(base).filter(([key, value]) =>
    PROCESS_KEYS.has(key.toUpperCase()) && typeof value === "string"));
}

const INVALID_EXPORT = "Infisical returned an invalid or unreadable JSON export. Update the native CLI and check development folder access; no values were printed.";

/** CLI 0.46.4 JSON is an array of { key, value, ...metadata }, not a key/value map. */
export function parseSecrets(stdout, path = "/") {
  let entries;
  try {
    entries = JSON.parse(stdout);
  } catch {
    // JSON.parse errors can contain a fragment of the secret-bearing input.
    throw new Error(INVALID_EXPORT);
  }
  if (!Array.isArray(entries)) throw new Error(INVALID_EXPORT);
  const seen = new Set();
  const secrets = Object.create(null);
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || typeof entry.key !== "string" ||
        !/^[A-Za-z_][A-Za-z0-9_]*$/.test(entry.key) || typeof entry.value !== "string" ||
        entry.value.includes("\0") || entry.secretValueHidden === true ||
        (entry.secretPath && entry.secretPath !== path) || seen.has(entry.key)) {
      throw new Error(INVALID_EXPORT);
    }
    seen.add(entry.key);
    if (MANAGED.has(entry.key)) secrets[entry.key] = entry.value;
  }
  return secrets;
}

export function validateSecrets(secrets) {
  if (!secrets.POSTGRES_PASSWORD?.trim()) {
    throw new Error("Set a nonempty POSTGRES_PASSWORD in Infisical dev /backend, preserving the existing local database password.");
  }
  if (!secrets.JWT_SECRET?.trim() || Buffer.byteLength(secrets.JWT_SECRET, "utf8") < 32) {
    throw new Error("Set JWT_SECRET to at least 32 UTF-8 bytes in Infisical dev /backend. Preserve the existing secret when migrating.");
  }
  // A DB name forms part of the fixed JDBC URL. Disallow URL options/host escapes.
  if (secrets.POSTGRES_DB && !/^[A-Za-z0-9_-]+$/.test(secrets.POSTGRES_DB)) {
    throw new Error("POSTGRES_DB must be a local database name using letters, digits, underscores or hyphens.");
  }
  const localOnly = {
    SPRING_PROFILES_ACTIVE: "dev",
    AWS_S3_ENDPOINT: "http://s3mock:9090",
    AWS_S3_ACCESS_KEY: "campusvibe-local",
    AWS_S3_SECRET_KEY: "campusvibe-local-secret",
    API_INTERNAL_URL: "http://backend:8080",
  };
  for (const [key, expected] of Object.entries(localOnly)) {
    if (secrets[key] && secrets[key] !== expected) {
      throw new Error(`${key} must use the local Compose default. Remove its development override in Infisical; see docker/.env.example.`);
    }
  }
  for (const [key, port] of [["NEXT_PUBLIC_API_URL", "8080"], ["APP_BASE_URL", "3000"]]) {
    if (!secrets[key]) continue;
    let url;
    try { url = new URL(secrets[key]); } catch { /* handled below without the value */ }
    if (!url || url.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
        url.port !== port || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
      throw new Error(`${key} must point to the local development service; remove its override to use the Compose default.`);
    }
  }
}

export function composeEnvironment(secrets, base = process.env) {
  validateSecrets(secrets);
  return Object.freeze({
    ...processEnvironment(base),
    ...Object.fromEntries(COMPOSE_KEYS.filter((key) => Object.hasOwn(secrets, key)).map((key) => [key, secrets[key]])),
    COMPOSE_DISABLE_ENV_FILE: "1",
    // All worktrees deliberately share the existing containers and data volumes.
    COMPOSE_PROJECT_NAME: "docker",
  });
}

export function shutdownEnvironment(base = process.env) {
  // Only stop/down may use placeholders. These are never passed to a start.
  return composeEnvironment({ POSTGRES_PASSWORD: "unused", JWT_SECRET: "unused-for-stop-and-down-only-0000" }, base);
}

export function loadSecrets({ root, run = spawnSync, base = process.env, platform = process.platform } = {}) {
  if (!existsSync(join(root, ".infisical.yaml")) && !existsSync(join(root, ".infisical.json"))) {
    throw new Error("No Infisical project is linked in this checkout. Run infisical login, then infisical init from the repository root; select the CampusVibe development project.");
  }
  const env = processEnvironment(base);
  // Use personal login profiles, never inherited machine/service tokens or an
  // INFISICAL_PROJECT_ID that silently selects a different project.
  for (const key of ["INFISICAL_DOMAIN", "INFISICAL_PROFILE", "INFISICAL_ORG"]) {
    if (base[key]) env[key] = base[key];
  }
  Object.assign(env, { INFISICAL_DISABLE_TELEMETRY: "1", NO_COLOR: "1" });
  const secrets = Object.create(null);
  // Fetch each approved development folder exactly once, then validate and
  // freeze the combined snapshot before any Compose call. Never read root/prod.
  for (const path of SECRET_PATHS) {
    let result;
    try {
      result = run(platform === "win32" ? "infisical.exe" : "infisical", [
        "secrets-manager", "secrets", "export", "--env=dev", `--path=${path}`, "--format=json", "--silent",
        // Do not follow imports/references into other environments or transform $.
        "--include-imports=false", "--expand=false",
      ], { cwd: root, shell: false, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8",
        timeout: 30_000, maxBuffer: 1024 * 1024, windowsHide: true, env });
    } catch {
      throw new Error("Could not execute the native Infisical CLI. Check its installation and PATH, then reopen the terminal.");
    }
    if (result.error?.code === "ENOENT") {
      throw new Error("Native Infisical CLI not found on PATH. Install it once (Windows: winget install infisical), then reopen the terminal.");
    }
    if (result.error?.code === "ETIMEDOUT" || result.signal) {
      throw new Error(`Infisical dev ${path} did not respond within 30 seconds. Check your connection and Infisical availability, then retry.`);
    }
    if (result.error || result.status !== 0) {
      // Inspect only to choose fixed guidance. Never forward stderr/stdout/errors.
      const diagnostic = `${result.stderr ?? ""}\n${result.stdout ?? ""}`;
      if (/unauthori[sz]ed|forbidden|not logged|log[ -]?in|expired|authenticate|\b40[13]\b/i.test(diagnostic)) {
        throw new Error(`Infisical authentication is missing, expired or lacks access. Run infisical login, and check access to the linked project's dev ${path} secrets.`);
      }
      throw new Error(`Could not retrieve Infisical dev ${path} secrets. Check your connection, Infisical availability and project access; run infisical login and infisical init if needed. No local-file fallback was used.`);
    }
    const folder = parseSecrets(result.stdout, path);
    for (const [key, value] of Object.entries(folder)) {
      const expectedPath = FRONTEND_KEYS.has(key) ? "/frontend" : "/backend";
      if (path !== expectedPath) throw new Error(`${key} belongs in Infisical dev ${expectedPath}. Remove it from dev ${path} to avoid conflicting configuration.`);
      secrets[key] = value;
    }
  }
  validateSecrets(secrets);
  return secrets;
}
