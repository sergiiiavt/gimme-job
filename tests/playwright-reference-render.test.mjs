import assert from "node:assert/strict";
import { register as registerLoader, registerHooks } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { register as registerTsx } from "tsx/esm/api";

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
  const html = renderToStaticMarkup(await PlaygroundPage(searchParams({ scene: "overlay", action: "click", lang: "uk" })));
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
