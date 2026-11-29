import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { register } from "tsx/esm/api";

register();
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith(".css")) return { format: "module", shortCircuit: true, source: "export default {};" };
    return nextLoad(url, context);
  },
});

const { default: MarkdownDocument } = await import("../app/qa-markdown.tsx");
const render = (markdown) => renderToStaticMarkup(createElement(MarkdownDocument, { markdown }));

test("Markdown table cells render category prefixes on separate lines", () => {
  const html = render("| Strengths | Weaknesses |\n| --- | --- |\n| **Coding:** Small fixes.<br>**Testing:** Basic cases.<br/>**Docs:** Clear drafts.<br />**Diagnosis:** Known errors. | **Architecture:** Needs a clear brief. |");
  assert.match(html, /<strong>Coding:<\/strong> Small fixes\.<br\/><strong>Testing:<\/strong>/);
  assert.equal((html.match(/<br\/>/g) ?? []).length, 3);
  assert.match(html, /<strong>Diagnosis:<\/strong> Known errors\./);
  assert.equal((html.match(/<td>/g) ?? []).length, 2);
});

test("inline breaks leave code literals and other HTML escaped", () => {
  const html = render("| Text |\n| --- |\n| `<br>` <br> <img src=x onerror=alert(1)> <br onclick=alert(1)> |");
  assert.match(html, /<code>&lt;br&gt;<\/code>/);
  assert.equal((html.match(/<br\/>/g) ?? []).length, 1);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;br onclick=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img|<br onclick/);
});

test("ordinary Markdown tables retain links, emphasis and cell boundaries", () => {
  const html = render("| Model | Usage |\n| --- | --- |\n| [Sol](https://example.com) | **Medium** |");
  assert.match(html, /<td><a href="https:\/\/example.com"[^>]*>Sol<\/a><\/td>/);
  assert.match(html, /<td><strong>Medium<\/strong><\/td>/);
  assert.doesNotMatch(html, /<br\/>/);
});
