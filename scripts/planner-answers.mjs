#!/usr/bin/env node
/**
 * Asks the real OpenAI model every question in planner-questions.json, through
 * the planner's own endpoint, and writes the answers to
 * backend/target/planner-answers.txt.
 *
 *   node scripts/planner-answers.mjs              # all 108, a few minutes
 *   node scripts/planner-answers.mjs "my events"  # only those with this text; separate several with ;
 *
 * The key comes from Infisical dev /backend, in memory, as dev.mjs reads it, or
 * from OPENAI_API_KEY when PLANNER_KEY_FROM_ENV=true. The database is a throwaway container:
 * the running app and its data are not touched. Needs Docker and a Java 25 JDK.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadSecrets } from "./lib/dev-secrets.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BACKEND = join(ROOT, "backend");
const WIN = process.platform === "win32";

const secrets = process.env.PLANNER_KEY_FROM_ENV === "true" ? process.env : loadSecrets({ root: ROOT });
if (!secrets.OPENAI_API_KEY) {
  console.error("OPENAI_API_KEY is not in Infisical dev /backend.");
  process.exit(1);
}
const openAi = Object.fromEntries(Object.entries(secrets).filter(([key]) => key.startsWith("OPENAI_")));

const javaHome = [
  process.env.JAVA_HOME,
  "C:/Program Files/JetBrains/IntelliJ IDEA 2026.2/jbr",
  "C:/Program Files/JetBrains/IntelliJ IDEA 2026.1/jbr",
  "C:/Program Files/JetBrains/IntelliJ IDEA Community Edition/jbr",
].find((path) => path && existsSync(path));
if (!javaHome) {
  console.error("No JDK found. Set JAVA_HOME to a Java 25 JDK.");
  process.exit(1);
}

const mvnw = join(BACKEND, WIN ? "mvnw.cmd" : "mvnw");
const run = (goals) =>
  spawnSync(WIN ? `"${mvnw}"` : mvnw, ["-q", "-B", ...goals], {
    cwd: BACKEND,
    stdio: "inherit",
    shell: WIN,
    env: {
      ...process.env,
      ...openAi,
      JAVA_HOME: javaHome,
      PLANNER_REAL_MODEL: "true",
      PLANNER_ONLY: process.argv[2] ?? "",
    },
  }).status ?? 1;

const status = run(["test-compile"]) ||
  run(["failsafe:integration-test", "failsafe:verify", "-Dit.test=PlannerRealAnswersIT"]);
console.log(status === 0 ? "\nAnswers are in backend/target/planner-answers.txt" : "\nFailed; see the output above.");
process.exit(status);
