import assert from "node:assert/strict";
import test from "node:test";
import { changedAreas, ciAreas } from "../scripts/ci-changed-areas.mjs";

const none = Object.fromEntries(Object.keys(ciAreas).map((area) => [area, false]));
const all = Object.fromEntries(Object.keys(ciAreas).map((area) => [area, true]));

test("application-only changes skip the optional example and AI-service suites", () => {
  assert.deepEqual(changedAreas(["app/page.tsx", "tests/rendered-html.test.mjs", "package-lock.json"]), none);
});

test("a change inside one lab runs only that lab", () => {
  assert.deepEqual(changedAreas(["examples/observability-lab/test_slo.py"]), { ...none, observability_lab: true });
  assert.deepEqual(changedAreas(["ai-service/src/app.py"]), { ...none, ai_service: true });
});

test("labs that read shared repository files run when those files change", () => {
  assert.deepEqual(changedAreas(["public/playwright-lab/actionability.html"]), {
    ...none,
    playwright_recordings: true,
    playwright_python_lab: true,
  });
  assert.equal(changedAreas(["content/agentic-learning/04-state-memory-rag.md"]).agentic_lab, true);
  assert.deepEqual(changedAreas(["app/playgrounds/playwright/lab/engine.ts"]), { ...none, playwright_recordings: true });
});

test("workflow changes and an unknown change set run every suite", () => {
  assert.deepEqual(changedAreas([".github/workflows/ci.yml"]), all);
  assert.deepEqual(changedAreas(["scripts/ci-changed-areas.mjs"]), all);
  assert.deepEqual(changedAreas(null), all);
});

test("the CLI parses the changed-file list and writes GitHub step outputs", async () => {
  const { mkdtemp, readFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { parseChangedFiles, writeAreaOutputs } = await import("../scripts/ci-changed-areas.mjs");
  assert.deepEqual(parseChangedFiles("ai-service/src/app.py\r\n\napp/page.tsx\n", true), ["ai-service/src/app.py", "app/page.tsx"]);
  assert.equal(parseChangedFiles("ai-service/src/app.py", false), null);

  const directory = await mkdtemp(join(tmpdir(), "ci-areas-"));
  try {
    const output = join(directory, "github-output.txt");
    const logged = [];
    const lines = writeAreaOutputs(["ai-service/src/app.py"], output, (text) => logged.push(text));
    assert.ok(lines.includes("ai_service=true"));
    assert.ok(lines.includes("docker_learning=false"));
    assert.equal(logged[0], lines.join("\n"));
    assert.equal(await readFile(output, "utf8"), `${lines.join("\n")}\n`);
    assert.ok(writeAreaOutputs(null, undefined, () => {}).every((line) => line.endsWith("=true")));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
