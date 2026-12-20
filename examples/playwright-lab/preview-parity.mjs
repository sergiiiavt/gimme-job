// Differential contract: every shipped editor example is independently executed
// by the pinned Playwright against the same fixture as the instant preview.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { expect as playwrightExpect } from "@playwright/test";
import ts from "typescript";
import { register } from "tsx/esm/api";

register();
const lab = new URL("../../app/playgrounds/playwright/lab/", import.meta.url);
const { TOPICS } = await import(new URL("topics.ts", lab));
const { storeFixtureHtml, storeStrings } = await import(new URL("store-fixture.ts", lab));
const { parseProgram, printChain, printStatement } = await import(new URL("syntax.ts", lab));
const { TERMINALS } = await import(new URL("engine.ts", lab));

// Compile only the trusted repository modules into a small browser-side test
// harness. No user-supplied code is evaluated by the production playground.
const modules = {};
for (const name of ["dom", "syntax", "engine", "store-fixture"]) {
  const source = await readFile(new URL(name + ".ts", lab), "utf8");
  modules["./" + name] = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}
const moduleFactories = Object.entries(modules).map(([key, source]) => `${JSON.stringify(key)}: function(exports, require) { ${source} }`).join(",\n");
const harness = `
(() => {
  const factories = {${moduleFactories}}, cache = {};
  function require(name) {
    if (!cache[name]) {
      const exports = cache[name] = {};
      factories[name](exports, require);
    }
    return cache[name];
  }
  window.previewHarness = { ...require("./engine"), ...require("./store-fixture") };
})();
`;

function scriptFor(source) {
  return parseProgram(source).filter((unit) => unit.kind === "statement").map(({ statement }) => {
    const chain = statement.kind === "expect" ? statement.subject : statement.value;
    const locator = { ...chain, steps: chain.steps.filter((step) => !TERMINALS.has(step.name)) };
    return `observed.count = await (${printChain(locator, "ts")}).count();\n${printStatement(statement, "ts")}`;
  }).join("\n");
}

function errorKind(error) {
  if (!error) return null;
  const message = String(error.message);
  if (message.includes("strict mode violation")) return "strict";
  if (message.includes("expect(") || message.includes("expect.")) return "assertion";
  if (/Timeout|timed out/i.test(message)) return "timeout";
  return "unsupported";
}

const browser = await chromium.launch();
try {
  const actual = await browser.newPage({ viewport: { width: 900, height: 1000 } });
  const preview = await browser.newPage({ viewport: { width: 900, height: 1000 } });
  actual.setDefaultTimeout(500);
  const expect = playwrightExpect.configure({ timeout: 500 });
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  let checked = 0;
  for (const language of ["en", "uk"]) {
    const html = storeFixtureHtml(language);
    for (const topic of TOPICS.filter((entry) => entry.kind === "locator")) {
      for (const [index, example] of topic.examples.entries()) {
        const label = `${language}:${topic.id}:${index + 1}`;
        const source = example.code(storeStrings(language));
        for (const page of [actual, preview]) {
          await page.goto("about:blank");
          await page.setContent(html);
          await page.addScriptTag({ content: harness });
          await page.evaluate((lang) => window.previewHarness.installStoreBehaviour(window, lang), language);
        }
        const result = await preview.evaluate((code) => window.previewHarness.runProgram(document, code, "python").map(({ outcome, elements }) => ({ outcome, count: elements.length })), source);
        const simulatedError = result.find((entry) => entry.outcome.kind === "error")?.outcome.errorKind ?? null;
        const observed = {};
        let failure;
        try {
          // The generated code is restricted to checked-in topic examples.
          await new AsyncFunction("page", "expect", "observed", scriptFor(source))(actual, expect, observed);
        } catch (error) {
          failure = error;
        }
        assert.equal(errorKind(failure), example.error ?? null, `${label}: real Playwright: ${failure?.message ?? "passed"}`);
        assert.equal(simulatedError, errorKind(failure), `${label}: preview error differs`);
        assert.equal(observed.count, example.matches, `${label}: real Playwright match count`);
        assert.equal(result.at(-1).count, observed.count, `${label}: preview match count differs`);
        const state = (page) => page.evaluate(() => ({
          count: document.querySelector('[data-testid="cart-count"]')?.textContent,
          email: document.querySelector("#email")?.value,
          status: document.querySelector('[data-testid="signin-status"]')?.textContent,
          checked: document.querySelector('input[name="remember"]')?.checked,
          order: [...document.querySelectorAll(".card")].map((card) => [card.dataset.order, card.hidden]),
          sort: document.querySelector("#sort")?.value,
        }));
        assert.deepEqual(await state(preview), await state(actual), `${label}: fixture state differs`);
        checked += 1;
      }
    }
  }
  console.log(`Verified ${checked} bilingual examples against real Chromium and the preview engine.`);
} finally {
  await browser.close();
}
