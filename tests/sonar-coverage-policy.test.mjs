import assert from "node:assert/strict";
import test from "node:test";
import { isCoverageExcluded } from "../scripts/sonar-coverage-policy.mjs";

test("presentation shells are excluded from coverage by naming convention", () => {
  for (const path of [
    "app/learn/new-track/page.tsx",
    "app/learn/new-track/layout.tsx",
    "app/new-track-learning-page.tsx",
    "app/interview/new/new-page-client.tsx",
    "app/new-runnable-overlay.tsx",
    "app/playgrounds/new-lab/new-lab-playground.tsx",
    "scripts/validate-new-content.mjs",
    "ops/hetzner/new-lab/server.mjs",
  ]) {
    assert.equal(isCoverageExcluded(path), true, `${path} should follow the presentation-shell convention`);
  }
});

test("testable modules stay in the coverage denominator", () => {
  for (const path of [
    "app/learn/new-track/catalog.ts",
    "app/playgrounds/new-lab/engine.ts",
    "app/global-search.tsx",
    "worker/auth.ts",
    "scripts/ci-changed-areas.mjs",
  ]) {
    assert.equal(isCoverageExcluded(path), false, `${path} should be covered by tests`);
  }
});
