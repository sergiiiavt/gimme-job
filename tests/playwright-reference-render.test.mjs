import assert from "node:assert/strict";
import { register as registerLoader, registerHooks } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { register as registerTsx } from "tsx/esm/api";
import { assertAtLeast } from "./helpers/contracts.mjs";

registerTsx();
registerLoader("./helpers/raw-markdown-loader.mjs", import.meta.url);
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith(".module.css")) {
      return { format: "module", shortCircuit: true, source: "export default {};" };
    }
    return nextLoad(url, context);
  },
});

const { default: PlaygroundPage } = await import("../app/playgrounds/playwright/page.tsx");
const { default: AutomationLearningPage } = await import("../app/automation-learning-page.tsx");
const { generateMetadata } = await import("../app/learn/automation/page.tsx");
const { default: OldTutorialPage } = await import("../app/learn/playwright/page.tsx");
const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime.js");
const { PathnameContext, SearchParamsContext } = await import("next/dist/shared/lib/hooks-client-context.shared-runtime.js");
const searchParams = (params) => ({ searchParams: Promise.resolve(params) });

test("the selected Ukrainian scene opens the matching failed run, trace, and reference", async () => {
  const html = renderToStaticMarkup(await PlaygroundPage(searchParams({ topic: "actionability", scene: "overlay", action: "click", lang: "uk" })));
  assert.match(html, /\/playwright-lab\/actionability\.html\?scene=overlay&amp;lang=uk/);
  assert.match(html, /intercepts pointer events/);
  assert.match(html, /\/playwright-lab\/captures\/overlay-click\.zip/);
  assert.match(html, /\/learn\/automation\?topic=playwright-actionability&amp;track=playwright&amp;section=pointer-events&amp;lang=uk/);
});

test("the disabled hover run shows a real event and no failure log", async () => {
  const html = renderToStaticMarkup(await PlaygroundPage(searchParams({ scene: "disabled", action: "hover", lang: "en" })));
  assert.match(html, /Action completed/);
  assert.match(html, /pointerenter/);
  assert.doesNotMatch(html, /Playwright call log/);
  assert.match(html, /\/playwright-lab\/captures\/disabled-hover\.zip/);
  assert.match(html, /\/learn\/automation\?topic=playwright-actionability&amp;track=playwright&amp;section=enabled&amp;lang=en/);
});

test("old links without a topic still open the actionability topic", async () => {
  const html = renderToStaticMarkup(await PlaygroundPage(searchParams({ scene: "overlay", action: "click", lang: "uk" })));
  assert.match(html, /\/playwright-lab\/actionability\.html\?scene=overlay&amp;lang=uk/);
  assert.match(html, /\/playwright-lab\/captures\/overlay-click\.zip/);
});

test("unknown scenario and action fall back to the ready button and click", async () => {
  const html = renderToStaticMarkup(await PlaygroundPage(searchParams({ scene: "unknown", action: "unknown" })));
  assert.match(html, /\/playwright-lab\/actionability\.html\?scene=ready&amp;lang=en/);
  assert.match(html, /\/playwright-lab\/captures\/ready-click\.zip/);
});

test("the actionability chapter is a Test automation track page with stable bilingual sections", async () => {
  const query = { topic: "playwright-actionability", track: "playwright" };
  const path = "/learn/automation";
  const metadata = await generateMetadata(searchParams(query));
  assert.equal(metadata.alternates.canonical, "/learn/automation?topic=playwright-actionability&track=playwright");
  for (const lang of ["en", "uk"]) {
    const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: { replace() {}, push() {} } },
      createElement(PathnameContext.Provider, { value: path },
        createElement(SearchParamsContext.Provider, { value: new URLSearchParams({ ...query, lang }) },
          createElement(AutomationLearningPage, { mode: "public" })))));
    for (const section of ["action-matrix", "pointer-events", "forcing-an-action", "enabled", "visibility", "stability", "implementation", "trace-and-reproduction"]) {
      assert.match(html, new RegExp(`id="${section}"`), `${lang} renders section ${section}`);
    }
    assert.ok(html.includes(`/playgrounds/playwright?scene=overlay&amp;action=click&amp;lang=${lang}`));
    assert.match(html, /Playwright \(Python\)/, `${lang} shows the track switcher entry`);
  }
});

test("old /learn/playwright links redirect permanently to the same chapter, section and language", async () => {
  const redirectTarget = async (params) => {
    try {
      await OldTutorialPage(searchParams(params));
    } catch (error) {
      const [kind, , location, status] = String(error.digest).split(";");
      assert.equal(kind, "NEXT_REDIRECT");
      assert.equal(status, "308");
      return location;
    }
    assert.fail("the old page must redirect");
  };
  assert.equal(await redirectTarget({}), "/learn/automation?track=playwright");
  assert.equal(await redirectTarget({ topic: "actionability", section: "pointer-events", lang: "uk" }),
    "/learn/automation?topic=playwright-actionability&track=playwright&section=pointer-events&lang=uk");
  assert.equal(await redirectTarget({ topic: "locators", lang: "en" }), "/learn/automation?topic=playwright-locators&track=playwright&lang=en");
  assert.equal(await redirectTarget({ topic: "javascript:alert(1)", section: "<x>", lang: "fr" }), "/learn/automation?track=playwright");
});

test("reference links to the old experiments open the matching topics", async () => {
  const waiting = renderToStaticMarkup(await PlaygroundPage(searchParams({ demo: "assertions", lang: "uk" })));
  assert.ok(waiting.includes("/playwright-lab/mechanisms.html?demo=assertions&amp;lang=uk"));
  assert.ok(waiting.includes("/learn/automation?topic=playwright-ref-assertions-clock&amp;track=playwright-reference&amp;section=a-read-versus-a-retrying-assertion&amp;lang=uk"));
  const locators = renderToStaticMarkup(await PlaygroundPage(searchParams({ demo: "locators", lang: "uk" })));
  assert.match(locators, /Strict mode violation/);
  assert.match(locators, /srcDoc=|srcdoc=/i, "the locator topic renders the practice page inline");
  assert.ok(locators.includes("Додати в кошик"));
});

test("the default topic renders the three panes with a working example", async () => {
  const html = renderToStaticMarkup(await PlaygroundPage(searchParams({})));
  for (const label of ["Topic", "Code", "Practice page"]) assert.match(html, new RegExp(`aria-label="${label}"`));
  assert.match(html, /get_by_role\(&quot;button&quot;\)/);
  assert.match(html, /aria-label="Playwright code"/);
  assert.doesNotMatch(html, /Lesson \d+ of|\d+\/\d+ ✓/, "no course progress");
});

test("a topic link with an example number opens that example in the editor", async () => {
  const html = renderToStaticMarkup(await PlaygroundPage(searchParams({ topic: "role", example: "2", syntax: "ts" })));
  assert.match(html, /<textarea[^>]*>page\.getByRole\(&#x27;button&#x27;, \{ name: &#x27;Sign in&#x27; \}\);<\/textarea>/);
});

test("every playground topic links to a published section in both tracks and each section links back in both languages", async () => {
  const { TOPICS } = await import("../app/playgrounds/playwright/lab/topics.ts");
  const { markdownSlug } = await import("../app/qa-markdown.tsx");
  const { default: learning } = await import("../content/playwright-learning/catalog.ts");
  const { default: reference } = await import("../content/playwright-learning/reference/catalog.ts");
  const rendered = new Map();
  for (const language of ["en", "uk"]) {
    for (const topic of TOPICS) {
      const playground = renderToStaticMarkup(await PlaygroundPage(searchParams({ topic: topic.id, lang: language })));
      const destinations = [[topic.learningPath, learning], [topic.technicalReference, reference]];
      for (const [href, catalog] of destinations) {
        const url = new URL(href, "https://gimme-job.com");
        const id = url.searchParams.get("topic");
        const section = url.searchParams.get("section");
        const chapter = catalog.topics.find((entry) => entry.id === id);
        assert.ok(chapter && chapter.status === "published", `${topic.id}: published destination ${id}`);
        assert.ok(playground.includes(`${href}&lang=${language}`.replaceAll("&", "&amp;")), `${topic.id}: ${language} rendered destination ${href}`);
        const sections = (markdown) => markdown.split(/^## /m).slice(1);
        const index = sections(chapter.markdown).findIndex((value) => markdownSlug(value.split("\n")[0]) === section);
        assert.ok(index >= 0, `${topic.id}: canonical section ${section}`);
        const markdown = language === "uk" ? chapter.markdownUk : chapter.markdown;
        const localizedSection = sections(markdown)[index];
        assert.ok(localizedSection?.includes(`/playgrounds/playwright?topic=${topic.id}&lang=${language}`), `${topic.id}: ${language} section ${section} links back`);
        const key = `${id}:${language}`;
        if (!rendered.has(key)) {
          const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: { replace() {}, push() {} } },
            createElement(PathnameContext.Provider, { value: "/learn/automation" },
              createElement(SearchParamsContext.Provider, { value: new URLSearchParams({ topic: id, track: url.searchParams.get("track"), lang: language }) },
                createElement(AutomationLearningPage, { mode: "public" })))));
          rendered.set(key, html);
        }
        assert.ok(rendered.get(key).includes(`id="${section}"`), `${topic.id}: ${language} section anchor ${section} renders`);
        assert.ok(rendered.get(key).includes(`/playgrounds/playwright?topic=${topic.id}&amp;lang=${language}`), `${topic.id}: ${language} rendered reverse link`);
      }
    }
  }
});

test("the Playwright reference is a Test automation track whose index lists every topic", async () => {
  const { default: catalog, PLAYWRIGHT_REFERENCE_TRACK_ID } = await import("../content/playwright-learning/reference/catalog.ts");
  const { automationTrackOptions } = await import("../content/automation-learning/tracks.ts");
  const track = automationTrackOptions.find((option) => option.id === PLAYWRIGHT_REFERENCE_TRACK_ID);
  assert.deepEqual(track?.moduleIds, catalog.topics.map((topic) => topic.id));
  const index = catalog.topics.find((topic) => topic.id === "playwright-ref-index");
  const availableSources = new Set(catalog.sources.map((source) => source.id));
  assert.ok(index);
  assertAtLeast(catalog.topics.length, 15, "reference topics are additive");
  for (const topic of catalog.topics) {
    const h2s = (markdown) => [...markdown.matchAll(/^## .+$/gm)];
    assert.equal(h2s(topic.markdown).length, h2s(topic.markdownUk).length, topic.id);
    assert.ok(h2s(topic.markdown).length >= 3, topic.id);
    assert.ok(topic.sourceIds.length > 0 && topic.sourceIds.every((id) => availableSources.has(id)), topic.id);
    assert.doesNotMatch(topic.markdown + topic.markdownUk, /\/learn\/playwright\?/, topic.id);
    if (topic !== index) {
      assert.ok(index.markdown.includes(`topic=${topic.id}&track=playwright-reference)`), topic.id);
      assert.ok(index.markdownUk.includes(`topic=${topic.id}&track=playwright-reference&lang=uk)`), topic.id);
    }
  }

  const query = { topic: "playwright-ref-index", track: PLAYWRIGHT_REFERENCE_TRACK_ID, lang: "uk" };
  const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: { replace() {}, push() {} } },
    createElement(PathnameContext.Provider, { value: "/learn/automation" },
      createElement(SearchParamsContext.Provider, { value: new URLSearchParams(query) },
        createElement(AutomationLearningPage, { mode: "public" })))));
  assert.match(html, /Покажчик за API та симптомами/);
  assert.match(html, /Довідник Playwright/);
  assert.match(html, /Playwright \(Python\)/);
});
