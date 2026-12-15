import assert from "node:assert/strict";
import { register as registerLoader } from "node:module";
import test from "node:test";
import { register as registerTsx } from "tsx/esm/api";

registerTsx();
registerLoader("./helpers/raw-markdown-loader.mjs", import.meta.url);

const [
  { default: learningRagSources },
  { searchRagDocuments, staticRagDocuments },
  { automationTrackForModule },
  { learningTopicPages },
] = await Promise.all([
  import("../content/learning-rag-registry.ts"),
  import("../worker/rag.ts"),
  import("../content/automation-learning/tracks.ts"),
  import("../app/learning-topic-seo.ts"),
]);

const env = {
  DB: {
    prepare() {
      return { async all() { return { results: [] }; } };
    },
  },
};

test("canonical learning registry includes current Git-backed learning surfaces", () => {
  const routes = new Set(learningRagSources.map((source) => `${source.route}${source.track ? `#${source.track}` : ""}`));

  assert.ok(routes.has("/learn/api"));
  assert.ok(routes.has("/learn/networking"));
  assert.ok(routes.has("/learn/embedded"));
  assert.ok(routes.has("/learn/programming#python"));
  assert.ok(routes.has("/learn/programming#csharp"));
  assert.ok(routes.has("/learn/certifications#ct-ai-v2"));
  assert.ok(routes.has("/learn/certifications#ctfl-v4"));
  assert.ok(routes.has("/learn/certifications#ct-genai-v1"));
  assert.ok(routes.has("/learn/certifications#claude-architect"));
  assert.ok(routes.has("/learn/certifications#github-copilot-gh-300"));
  for (const track of ["claude-101", "claude-code-101", "claude-platform-101", "claude-developer"]) {
    assert.ok(routes.has(`/learn/certifications#${track}`), `${track} is searchable`);
  }
});

test("published markdown sections become first-class RAG documents with canonical deep links", async () => {
  const documents = staticRagDocuments().filter((document) => document.kind === "learning");
  const statusCodes = documents.find((document) =>
    document.metadata.route === "/learn/api"
    && document.metadata.topic === "http-foundations"
    && document.metadata.section === "http-status-codes"
  );

  assert.ok(statusCodes);
  assert.equal(statusCodes.title, "HTTP status codes");
  assert.match(statusCodes.text, /200 OK/);

  const result = await searchRagDocuments(env as never, "HTTP status codes", ["learning"], 8);
  const hit = result.results.find((item) => item.sourcePath.includes("section=http-status-codes"));
  assert.ok(hit);
  assert.equal(hit.sourcePath, "/learn/api?topic=http-foundations&section=http-status-codes");
});

test("learning documents preserve track-specific navigation without AI-specific route registration", () => {
  const documents = staticRagDocuments().filter((document) => document.kind === "learning");
  const csharp = documents.find((document) =>
    document.metadata.catalog === "csharp"
    && document.metadata.track === "csharp"
    && typeof document.metadata.section === "string"
  );
  const certification = documents.find((document) =>
    document.metadata.catalog === "istqb-ai-testing"
    && document.metadata.track === "ct-ai-v2"
  );

  const claudeSection = documents.find((document) =>
    document.metadata.catalog === "claude-certification"
    && document.metadata.track === "claude-architect"
    && document.metadata.topic === "tools-mcp"
    && typeof document.metadata.section === "string"
  );

  assert.ok(csharp);
  assert.ok(certification);
  assert.ok(claudeSection);
});

test("Test automation deep links carry the track that opens their module", async () => {
  const automation = staticRagDocuments().filter((document) =>
    document.kind === "learning" && document.metadata.route === "/learn/automation");
  assert.ok(automation.length > 0);
  for (const document of automation) {
    assert.equal(document.metadata.track, automationTrackForModule(String(document.metadata.topic)), document.refId);
  }

  // Outside the default track a link without its track opens the first foundations chapter instead.
  const result = await searchRagDocuments(env as never, "Allure pipeline raw results HTML report preserved artifacts", ["learning"], 8);
  const hit = result.results.find((item) => item.sourcePath.startsWith("/learn/automation?topic=desktop-automation-ci&"));
  assert.ok(hit, "the desktop CI chapter is retrievable");
  assert.equal(new URL(hit.sourcePath, "https://gimme-job.com").searchParams.get("track"), "real-projects");
});

test("QA fundamentals deep links open the chapter page, sections included", async () => {
  const qa = staticRagDocuments().filter((document) => document.kind === "learning" && document.metadata.catalog === "qa-fundamentals");
  assert.ok(qa.length > 0);
  assert.ok(qa.every((document) => document.metadata.route === "/learn/qa-fundamentals"));

  const result = await searchRagDocuments(env as never, "boundary value analysis equivalence partitioning test design", ["learning"], 8);
  const hit = result.results.find((item) => item.sourcePath.startsWith("/learn/qa-fundamentals?topic=") && item.sourcePath.includes("&section="));
  assert.ok(hit, "a QA fundamentals section is retrievable with a deep link to its chapter");
});

test("SQL learning path modules are retrievable as sections of their SQL-track chapter", async () => {
  const sql = staticRagDocuments().filter((document) => document.kind === "learning" && document.metadata.catalog === "sql");
  assert.ok(sql.some((document) => typeof document.metadata.section === "string"), "SQL chapters split into sections");
  assert.ok(sql.every((document) => document.metadata.route === "/learn/data" && document.metadata.track === "sql"));

  const result = await searchRagDocuments(env as never, "ROW_NUMBER RANK DENSE_RANK window functions", ["learning"], 8);
  const hit = result.results.find((item) => item.sourcePath.startsWith("/learn/data?topic=window-functions&section="));
  assert.ok(hit, "a SQL path section is retrievable with a deep link to its chapter");
  assert.equal(new URL(hit.sourcePath, "https://gimme-job.com").searchParams.get("track"), "sql");
});

test("SQL quick-reference cards and tasks are retrieved as cards of the reference page", async () => {
  const result = await searchRagDocuments(env as never, "SQL task: find customers without orders, entities with no related rows", ["learning"], 8);
  const hit = result.results.find((item) => item.sourcePath === "/reference/data?topic=task-missing-related-rows");
  assert.ok(hit, "the practical task links to its card on the SQL quick reference");
  assert.equal(result.results.some((item) => item.sourcePath.startsWith("/learn/data?topic=task-")), false);
});

test("learning deep links open the same topic page search engines index", () => {
  const pages = new Map(learningTopicPages().map((page) => [`${page.route}\n${page.topic}`, page]));
  let compared = 0;
  for (const document of staticRagDocuments().filter((entry) => entry.kind === "learning")) {
    const page = pages.get(`${document.metadata.route}\n${document.metadata.topic}`);
    if (!page) continue;
    compared += 1;
    assert.equal(document.metadata.track, page.track, `${document.refId} links the track its topic page uses`);
  }
  assert.ok(compared > 0);
});

test("AI reliability guarantees are discoverable as a linked learning section", async () => {
  const result = await searchRagDocuments(env as never, "What can actually be guaranteed?", ["learning"], 8);
  const hit = result.results.find((item) => item.sourcePath ===
    "/learn/llm?topic=ai-reliability&section=what-can-actually-be-guaranteed");

  assert.ok(hit, "the new chapter must participate in canonical section retrieval");
});

test("everyday AI review guidance is discoverable at its own section deep link", async () => {
  const result = await searchRagDocuments(env as never, "Independent review with another AI", ["learning"], 8);
  const hit = result.results.find((item) => item.sourcePath ===
    "/learn/llm?topic=using-ai-reliably&section=independent-review-with-another-ai");

  assert.ok(hit, "the practical guide must be retrievable through the canonical learning registry");
});

test("AI model comparison is discoverable through its canonical chapter and section", async () => {
  const documents = staticRagDocuments();
  const section = documents.find((item) => item.metadata.topic === "ai-models-and-usage"
    && item.metadata.section === "quick-comparison" && item.metadata.language === "en");
  assert.ok(section);
  assert.equal(section.metadata.route, "/learn/llm");
  const result = await searchRagDocuments(env as never, "Quick comparison AI models usage", ["learning"], 8);
  assert.ok(result.results.some((item) => item.sourcePath === "/learn/llm?topic=ai-models-and-usage&section=quick-comparison"));
  for (const provider of ["gpt", "claude"]) {
    for (const language of ["en", "uk"]) {
      assert.ok(documents.some((item) => item.metadata.topic === "ai-models-and-usage"
        && item.metadata.section === provider && item.metadata.language === language));
    }
    const providerResult = await searchRagDocuments(env as never, `${provider} API price trade-offs`, ["learning"], 8);
    assert.ok(providerResult.results.some((item) => item.sourcePath === `/learn/llm?topic=ai-models-and-usage&section=${provider}`));
  }
});

test("under-construction topic catalogs do not leak placeholder pages into retrieval", () => {
  const documents = staticRagDocuments().filter((document) => document.kind === "learning");

  assert.equal(documents.some((document) => document.metadata.catalog === "api-integration" && document.metadata.topic === "graphql"), false);
  assert.equal(documents.some((document) => document.metadata.catalog === "networking" && document.metadata.topic === "network-diagnostics"), false);
});

test("new certification practice and worked sections are derived with canonical links", async () => {
  const { istqbCertificationCatalogs } = await import("../content/istqb-certifications/catalog.ts");
  const { aiEngineeringCertificationCatalogs } = await import("../content/ai-engineering-certifications/catalog.ts");
  const documents = staticRagDocuments().filter((item) => item.kind === "learning");
  for (const catalog of [...istqbCertificationCatalogs, ...aiEngineeringCertificationCatalogs]) {
    for (const chapter of catalog.taxonomy) {
      const sections = documents.filter((item) => item.metadata.language === "en" && item.metadata.track === catalog.trackId && item.metadata.topic === chapter.id && typeof item.metadata.section === "string");
      assert.equal(sections.length, (chapter.markdown.match(/^## /gm) ?? []).length, `${catalog.trackId}/${chapter.id} publishes every section`);
      assert.equal(new Set(sections.map((item) => item.metadata.section)).size, sections.length);
    }
  }
  const hit = await searchRagDocuments(env as never, "Worked decision table and state model", ["learning"], 8);
  assert.ok(hit.results.some((item) => item.sourcePath === "/learn/certifications?topic=ctfl-test-techniques&section=worked-decision-table-and-state-model&track=ctfl-v4"));
  assert.ok(documents.some((item) => item.metadata.topic === "ctfl-hands-on-lab" && item.metadata.section === "requirements-and-expected-coverage"));
});

test("Playwright hit-target failures resolve to the actionability section", async () => {
  const docs = staticRagDocuments().filter((doc) =>
    doc.metadata.route === "/learn/automation" && doc.metadata.track === "playwright" && doc.metadata.section === "pointer-events");
  assert.equal(docs.length, 2, "English and Ukrainian share the canonical section ID");
  assert.ok(docs.every((doc) => doc.metadata.topic === "playwright-actionability"));
  const result = await searchRagDocuments(env as never, "Playwright intercepts pointer events overlay", ["learning"], 8);
  assert.ok(result.results.some((item) =>
    item.sourcePath === "/learn/automation?topic=playwright-actionability&section=pointer-events&track=playwright"),
  "the error text is searchable by its precise section link");
});
