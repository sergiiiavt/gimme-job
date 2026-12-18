// Decides which optional pull-request CI suites must run for a change.
// The canonical `npm run verify` always runs; these suites only exercise
// self-contained example labs and the Python AI service, so they are skipped
// when nothing they read has changed. Any workflow or detector change runs all.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const ciAreas = {
  docker_learning: ["examples/docker-learning/"],
  ai_service: ["ai-service/"],
  llm_examples: ["examples/llm-testing/"],
  agentic_lab: ["examples/agentic-mcp-lab/", "content/agentic-learning/"],
  observability_lab: ["examples/observability-lab/"],
  playwright_recordings: ["examples/playwright-lab/", "public/playwright-lab/"],
  fixture_examples: ["examples/pytest-fixtures/"],
  playwright_python_lab: ["examples/playwright-python-lab/", "public/playwright-lab/"],
};

const runEverything = [".github/workflows/ci.yml", "scripts/ci-changed-areas.mjs"];

/** @param {string[] | null} changedFiles null means the change set is unknown. */
export function changedAreas(changedFiles) {
  const all = changedFiles === null || changedFiles.some((file) => runEverything.includes(file));
  return Object.fromEntries(Object.entries(ciAreas).map(([area, prefixes]) => [
    area,
    all || changedFiles.some((file) => prefixes.some((prefix) => file.startsWith(prefix))),
  ]));
}

function listChangedFiles(base) {
  if (!base) return null;
  try {
    const output = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" });
    return output.split(/\r?\n/).filter(Boolean);
  } catch {
    return null;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const areas = changedAreas(listChangedFiles(process.env.CI_BASE_SHA));
  const lines = Object.entries(areas).map(([area, run]) => `${area}=${run}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
}
