import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const projectFile = (path) => new URL(`../${path}`, import.meta.url);

test("waiting-for-review banner is yellow and reusable", async () => {
  const source = await readFile(projectFile("app/learning-review-status.ts"), "utf8");

  assert.match(source, /Waiting for review/);
  assert.match(source, /background:\s*#fff3b0/i);
  assert.match(source, /border:\s*1px solid #e1b934/i);
  assert.match(source, /\.kb-content::before/);
});

test("review-required banner is available for material that still needs review", async () => {
  const source = await readFile(projectFile("app/learning-review-status.ts"), "utf8");

  assert.match(source, /reviewRequiredBannerStyle/);
  assert.match(source, /Review required/);
  assert.match(source, /background:\s*#fff3b0/i);
});

test("Embedded and IoT shows the review banner on every topic page", async () => {
  const source = await readFile(projectFile("app/embedded-iot-page.tsx"), "utf8");

  assert.match(source, /waitingForReviewBannerStyle/);
  assert.match(source, /<style>\{waitingForReviewBannerStyle\}<\/style>/);
  assert.match(source, /<TopicLearningPage/);
});

test("API and Integration shows Review required on every topic page", async () => {
  const source = await readFile(projectFile("app/api-integration-page.tsx"), "utf8");

  assert.match(source, /reviewRequiredBannerStyle/);
  assert.match(source, /<style>\{reviewRequiredBannerStyle\}<\/style>/);
  assert.match(source, /<TopicLearningPage/);
  assert.match(source, /secondaryTitle="API & Integration"/);
});

test("SQL shows the review banner without applying it to unfinished sibling data tracks", async () => {
  const source = await readFile(projectFile("app/data-learning-page.tsx"), "utf8");

  assert.match(source, /const requestedTrack = searchParams\.get\("track"\)/);
  assert.match(source, /const showReviewBanner = !requestedTrack \|\| requestedTrack === "sql"/);
  assert.match(source, /showReviewBanner \? waitingForReviewBannerStyle : ""/);
});

test("Generative AI & LLM keeps the review banner except on reviewed chapters", async () => {
  const source = await readFile(projectFile("app/llm-testing-page.tsx"), "utf8");

  assert.match(source, /const reviewedTopicIds = new Set\(\["ai-models-and-usage"\]\)/);
  assert.match(source, /const showReviewBanner = !reviewedTopicIds\.has\(searchParams\.get\("topic"\) \?\? ""\)/);
  assert.match(source, /\{showReviewBanner && <style>\{waitingForReviewBannerStyle\}<\/style>\}/);
  assert.match(source, /<TopicLearningPage/);
});

test("Performance Testing and Cloud & DevOps show the shared review banner in public and personal modes", async () => {
  for (const page of ["app/performance-testing-page.tsx", "app/cloud-devops-page.tsx"]) {
    const source = await readFile(projectFile(page), "utf8");

    assert.match(source, /import \{ waitingForReviewBannerStyle \} from "\.\/learning-review-status"/);
    assert.match(source, /<style>\{waitingForReviewBannerStyle\}<\/style>/);
    assert.match(source, /<LearningDocumentPage/);
    assert.match(source, /mode=\{mode\}/);
  }
});
