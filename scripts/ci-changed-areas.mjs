// Decides which optional pull-request CI suites must run for a change.
// The canonical `npm run verify` always runs; these suites only exercise
// self-contained example labs and the Python AI service, so they are skipped
// when nothing they read has changed. Any workflow or detector change runs all.
//
// Usage: git diff --name-only "$CI_BASE_SHA"...HEAD | node scripts/ci-changed-areas.mjs
// Without CI_BASE_SHA (for example on pushes to main) the change set is unknown and every suite runs.
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const ciAreas = {
  docker_learning: ["examples/docker-learning/"],
  ai_service: ["ai-service/"],
  llm_examples: ["examples/llm-testing/"],
  agentic_lab: ["examples/agentic-mcp-lab/", "content/agentic-learning/"],
  observability_lab: ["examples/observability-lab/"],
  playwright_recordings: ["examples/playwright-lab/", "public/playwright-lab/", "app/playgrounds/playwright/"],
  fixture_examples: ["examples/pytest-fixtures/"],
  playwright_python_lab: ["examples/playwright-python-lab/", "public/playwright-lab/"],
};

const runEverything = new Set([".github/workflows/ci.yml", "scripts/ci-changed-areas.mjs"]);

/** @param {string[] | null} changedFiles null means the change set is unknown. */
export function changedAreas(changedFiles) {
  const all = changedFiles === null || changedFiles.some((file) => runEverything.has(file));
  return Object.fromEntries(Object.entries(ciAreas).map(([area, prefixes]) => [
    area,
    all || changedFiles.some((file) => prefixes.some((prefix) => file.startsWith(prefix))),
  ]));
}

/** Parses a newline-separated changed-file list; an unknown change set is null. */
export function parseChangedFiles(text, known) {
  if (!known) return null;
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

/** Prints `area=true|false` lines and appends them to the GitHub step output when set. */
export function writeAreaOutputs(changedFiles, githubOutput, log = console.log) {
  const lines = Object.entries(changedAreas(changedFiles)).map(([area, run]) => `${area}=${run}`);
  log(lines.join("\n"));
  if (githubOutput) appendFileSync(githubOutput, `${lines.join("\n")}\n`);
  return lines;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const known = Boolean(process.env.CI_BASE_SHA);
  writeAreaOutputs(parseChangedFiles(known ? readFileSync(0, "utf8") : "", known), process.env.GITHUB_OUTPUT);
}
