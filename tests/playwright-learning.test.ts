import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { register as registerLoader } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { register as registerTsx } from "tsx/esm/api";

registerTsx();
registerLoader("./helpers/raw-markdown-loader.mjs", import.meta.url);

const [
  { default: playwrightCatalog },
  { staticRagDocuments },
  { learningTopicMetadata, learningTopicPages },
  { isIndexableSeoPage, LEARNING_SEO },
  { automationTrackForModule, automationTrackOptions },
] = await Promise.all([
  import("../content/playwright-learning/catalog.ts"),
  import("../worker/rag.ts"),
  import("../app/learning-topic-seo.ts"),
  import("../app/seo.ts"),
  import("../content/automation-learning/tracks.ts"),
]);

type Topic = (typeof playwrightCatalog.topics)[number];

const chapterIds = [
  "playwright-getting-started",
  "playwright-locators",
  "playwright-actionability",
  "playwright-assertions",
  "playwright-fixtures-page-objects",
  "playwright-authentication",
  "playwright-network-and-api",
  "playwright-debugging",
  "playwright-running-at-scale",
  "playwright-ci-capstone",
];
const route = "/learn/automation";
const track = "playwright";
const labFolder = fileURLToPath(new URL("../examples/playwright-python-lab/", import.meta.url));

function fencedBlocks(markdown: string, languages: readonly string[]) {
  const blocks: Array<{ language: string; source: string }> = [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const opening = lines[index].match(/^```([\w-]*)\s*$/);
    if (!opening) continue;
    let end = index + 1;
    while (end < lines.length && !/^```\s*$/.test(lines[end])) end += 1;
    if (languages.includes(opening[1])) blocks.push({ language: opening[1], source: lines.slice(index + 1, end).join("\n") });
    index = end;
  }
  return blocks;
}

function labSources() {
  const sources: string[] = [];
  const skip = new Set([".venv", "__pycache__", ".pytest_cache", "test-results"]);
  const walk = (folder: string) => {
    for (const name of readdirSync(folder)) {
      if (skip.has(name)) continue;
      const path = join(folder, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(py|yml)$/.test(name)) sources.push(readFileSync(path, "utf8").replace(/\r\n/g, "\n"));
    }
  };
  walk(labFolder);
  return sources;
}

test("every chapter of the tutorial is written, in reading order", () => {
  assert.deepEqual(playwrightCatalog.topics.map((topic: Topic) => topic.id), chapterIds);
  for (const topic of playwrightCatalog.topics) {
    assert.equal(topic.status, "published");
    assert.ok(topic.label && topic.labelUk && topic.description && topic.descriptionUk, `${topic.id} needs bilingual labels and descriptions`);
  }
});

test("every chapter is bilingual, substantive and shares identical code and section order in both languages", () => {
  const codeLanguages = ["python", "json", "text", "bash", "yaml", "sql"];
  for (const topic of playwrightCatalog.topics) {
    for (const [language, markdown] of [["en", topic.markdown], ["uk", topic.markdownUk]] as const) {
      assert.ok(markdown.length > 4000, `${topic.id} (${language}) must contain real material`);
      assert.ok((markdown.match(/^## /gm) ?? []).length >= 5, `${topic.id} (${language}) must have sections`);
      assert.match(markdown, /^# \S/m, `${topic.id} (${language}) needs a chapter title`);
    }
    assert.notEqual(topic.markdown, topic.markdownUk, `${topic.id} needs a distinct Ukrainian translation`);
    assert.equal((topic.markdownUk.match(/^## /gm) ?? []).length, (topic.markdown.match(/^## /gm) ?? []).length, `${topic.id} section ids map by position`);
    assert.deepEqual(fencedBlocks(topic.markdownUk, codeLanguages), fencedBlocks(topic.markdown, codeLanguages), `${topic.id} must contain the same code in English and Ukrainian`);
  }
});

test("chapters follow the course format with Python examples and cited references", () => {
  for (const topic of playwrightCatalog.topics) {
    assert.match(topic.markdown, /\*\*Prerequisites:\*\*/);
    assert.match(topic.markdownUk, /\*\*Передумови:\*\*/);
    assert.match(topic.markdown, /^## Common mistakes$/m);
    assert.match(topic.markdown, /^## Summary$/m);
    assert.match(topic.markdownUk, /^## Типові помилки$/m);
    assert.match(topic.markdownUk, /^## Підсумок$/m);
    assert.ok((topic.markdown.match(/^```diagram$|^\| .* \|$/gm) ?? []).length >= 3, `${topic.id} needs flows or tables`);
    assert.doesNotMatch(topic.markdown, /^## Sources$/m, `${topic.id} uses the source registry instead of an inline Sources section`);
    assert.ok(fencedBlocks(topic.markdown, ["python"]).length >= 1, `${topic.id} needs a Python example`);
    assert.doesNotMatch(topic.markdown, /```(?:js|ts|javascript|typescript)\n/, `${topic.id} teaches the Python binding`);
    assert.ok(topic.sourceIds.length >= 5, `${topic.id} must cite its references`);
  }
});

test("every Python and YAML example is copied from the lab, which CI runs", () => {
  const sources = labSources();
  assert.ok(sources.length > 10, "the lab has its sources");
  let checked = 0;
  for (const topic of playwrightCatalog.topics) {
    for (const block of fencedBlocks(topic.markdown, ["python", "yaml"])) {
      checked += 1;
      assert.ok(sources.some((source) => source.includes(block.source)), `${topic.id} shows code that is not in the lab:\n${block.source.split("\n")[0]}`);
    }
  }
  assert.ok(checked >= 40);
});

test("the lab has a pinned requirements file, a test file per chapter and a README", () => {
  const files = readdirSync(labFolder);
  for (const name of ["README.md", "requirements.txt", "pytest.ini", "conftest.py"]) assert.ok(files.includes(name), `lab needs ${name}`);
  for (const line of readFileSync(join(labFolder, "requirements.txt"), "utf8").trim().split(/\r?\n/)) {
    assert.match(line, /^[\w-]+==\d+(\.\d+)+$/, `pinned requirement: ${line}`);
  }
  const pins = readFileSync(join(labFolder, "requirements.txt"), "utf8").trim().split(/\r?\n/);
  const workflow = readFileSync(fileURLToPath(new URL("../.github/workflows/ci.yml", import.meta.url)), "utf8");
  const ciInstall = workflow.match(/python -m pip install --only-binary :all: \\\n\s+(playwright==[^\n]+)/);
  assert.ok(ciInstall, "CI installs the lab packages with pinned versions");
  assert.deepEqual(ciInstall[1].trim().split(/\s+/), pins, "CI installs exactly the versions in requirements.txt");
  const tests = readdirSync(join(labFolder, "tests")).filter((name) => /^test_\d\d_.+\.py$/.test(name)).sort();
  assert.equal(tests.length, chapterIds.length, "one test file per chapter");
  const gettingStarted = playwrightCatalog.topics[0];
  for (const markdown of [gettingStarted.markdown, gettingStarted.markdownUk]) {
    assert.ok(markdown.includes("(https://github.com/sergiiiavt/gimme-job/tree/main/examples/playwright-python-lab)"), "chapter 1 links the lab");
  }
});

test("the source registry is complete, unique and fully referenced", () => {
  const ids = playwrightCatalog.sources.map((source: { id: string }) => source.id);
  assert.equal(new Set(ids).size, ids.length, "source ids are unique");
  for (const source of playwrightCatalog.sources) {
    assert.match(source.url, /^https:\/\//, `${source.id} needs an https URL`);
    for (const field of ["title", "publisher", "kind", "role", "checkedAt"] as const) assert.ok(source[field], `${source.id} needs ${field}`);
    if (source.url.startsWith("https://playwright.dev/")) assert.match(source.url, /^https:\/\/playwright\.dev\/python\//, `${source.id} cites the Python docs`);
  }
  const cited = new Set(playwrightCatalog.topics.flatMap((topic: Topic) => topic.sourceIds));
  for (const sourceId of cited) assert.ok(ids.includes(sourceId), `unknown source ${sourceId}`);
  for (const sourceId of ids) assert.ok(cited.has(sourceId), `source ${sourceId} is not cited by any chapter`);
});

test("chapter links open published learning pages, topics and sections", () => {
  const sectionsByTopic = new Map<string, Set<string>>();
  for (const document of staticRagDocuments().filter((entry) => entry.kind === "learning")) {
    const key = `${document.metadata.route}?${document.metadata.topic}`;
    const sections = sectionsByTopic.get(key) ?? new Set<string>();
    if (typeof document.metadata.section === "string") sections.add(document.metadata.section);
    sectionsByTopic.set(key, sections);
  }
  const indexableRoutes = new Set(Object.values(LEARNING_SEO).filter(isIndexableSeoPage).map((page) => page.path));

  let checked = 0;
  for (const topic of playwrightCatalog.topics) {
    for (const markdown of [topic.markdown, topic.markdownUk]) {
      for (const [, linkRoute, query] of markdown.matchAll(/\]\((\/learn\/[\w-]+)(?:\?([^)#]+))?\)/g)) {
        checked += 1;
        if (!query) {
          assert.ok(indexableRoutes.has(linkRoute), `${topic.id} links ${linkRoute}, which is not a published learning page`);
          continue;
        }
        const params = new URLSearchParams(query);
        const sections = sectionsByTopic.get(`${linkRoute}?${params.get("topic")}`);
        assert.ok(sections, `${topic.id} links an unpublished topic: ${linkRoute}?${query}`);
        const section = params.get("section");
        if (section) assert.ok(sections.has(section), `${topic.id} links a missing section: ${linkRoute}?${query}`);
      }
    }
  }
  assert.ok(checked > 0);
});

test("the tutorial is one track of Test automation, holding every chapter in order", () => {
  const option = automationTrackOptions.find((candidate: { id: string }) => candidate.id === track);
  assert.ok(option?.available, "Test automation offers the Playwright track");
  assert.equal(option.label, "Playwright (Python)");
  assert.deepEqual(option.moduleIds, chapterIds);
  for (const id of chapterIds) assert.equal(automationTrackForModule(id), track);
  for (const other of automationTrackOptions.filter((candidate: { id: string }) => candidate.id !== track)) {
    assert.ok(!other.moduleIds.some((id: string) => chapterIds.includes(id)), `${other.id} does not repeat tutorial chapters`);
  }
});

test("chapters are retrievable section by section and each is a topic page", () => {
  const documents = staticRagDocuments().filter((document) => document.kind === "learning" && document.metadata.route === route && document.metadata.track === track);
  assert.deepEqual([...new Set(documents.map((document) => document.metadata.topic))].sort(), [...chapterIds].sort());
  for (const id of chapterIds) {
    assert.ok(documents.some((document) => document.metadata.topic === id && typeof document.metadata.section === "string"), `${id} sections are retrievable`);
  }
  const pages = learningTopicPages().filter((page) => page.route === route && page.track === track);
  assert.deepEqual(pages.map((page) => page.path), chapterIds.map((id) => `${route}?topic=${id}&track=${track}`));
  assert.equal(learningTopicMetadata(route, { topic: "playwright-locators", track }).alternates?.canonical, `${route}?topic=playwright-locators&track=${track}`);
  assert.deepEqual(learningTopicMetadata(route, { topic: "playwright-locators", track: "foundations" }), {}, "a chapter opens only in its own track");
});

test("both learning destinations of every Playground topic are retrievable canonical sections", async () => {
  const { TOPICS } = await import("../app/playgrounds/playwright/lab/topics.ts");
  const documents = staticRagDocuments().filter((document) => document.kind === "learning");
  for (const topic of TOPICS) {
    for (const href of [topic.learningPath, topic.technicalReference]) {
      const url = new URL(href, "https://gimme-job.com");
      assert.ok(documents.some(({ metadata }) =>
        metadata.route === url.pathname && metadata.track === url.searchParams.get("track") &&
        metadata.topic === url.searchParams.get("topic") && metadata.section === url.searchParams.get("section")),
      `${topic.id}: ${href} is discoverable by the Learning Advisor`);
    }
  }
});
