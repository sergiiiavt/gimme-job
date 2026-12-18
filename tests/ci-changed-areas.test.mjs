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
});

test("workflow changes and an unknown change set run every suite", () => {
  assert.deepEqual(changedAreas([".github/workflows/ci.yml"]), all);
  assert.deepEqual(changedAreas(["scripts/ci-changed-areas.mjs"]), all);
  assert.deepEqual(changedAreas(null), all);
});
