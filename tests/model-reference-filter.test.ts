import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  defaultModelReferenceSelection,
  filterModelReferenceMarkdown,
  modelReferenceModels,
  normalizeModelSelection,
} from "../app/model-reference-filter.ts";

const chapter = (language: "en" | "uk") => readFileSync(
  new URL(`../content/llm-testing/19-ai-models-and-usage${language === "uk" ? ".uk" : ""}.md`, import.meta.url),
  "utf8",
);
const modelRows = (markdown: string) => markdown.split("\n").filter((line) => /^\| (GPT|Claude)/.test(line));
const note = (provider: string) => `No ${provider} model selected.`;

test("the picker lists every model once, per provider, in table order", () => {
  for (const language of ["en", "uk"] as const) {
    const models = modelReferenceModels(chapter(language));
    assert.deepEqual(models.map((model) => model.id), [
      "GPT-6 Luna", "GPT-6.1 Terra", "GPT-6.1 Sol", "GPT-6.2 Sol", "GPT-6.2 Astra",
      "Claude Haiku 5.5", "Claude Sonnet 5.5", "Claude Opus 5.5", "Claude Fable 5.2",
    ]);
    assert.equal(models.find((model) => model.id === "GPT-6.2 Sol")?.label, "6.2 Sol");
    assert.equal(models.find((model) => model.id === "Claude Opus 5.5")?.label, "Opus 5.5");
  }
});

test("the default view keeps the most-used models of both providers", () => {
  const models = modelReferenceModels(chapter("en"));
  for (const id of defaultModelReferenceSelection) assert.ok(models.some((model) => model.id === id), `${id} exists`);
  assert.ok(defaultModelReferenceSelection.some((id) => id.startsWith("GPT")));
  assert.ok(defaultModelReferenceSelection.some((id) => id.startsWith("Claude")));

  const filtered = filterModelReferenceMarkdown(chapter("en"), new Set(defaultModelReferenceSelection), note);
  const rows = modelRows(filtered);
  assert.ok(rows.length > 0 && rows.length < modelRows(chapter("en")).length, "the default view is shorter");
  assert.ok(rows.every((row) => defaultModelReferenceSelection.some((id) => row.startsWith(`| ${id} · `))));
  assert.equal((filtered.match(/^\| ---/gm) ?? []).length, 2, "both tables keep their header");
});

test("unselected models disappear and an empty provider shows a note instead of a bare table", () => {
  const filtered = filterModelReferenceMarkdown(chapter("en"), new Set(["Claude Haiku 5.5"]), note);
  assert.deepEqual(modelRows(filtered).map((row) => row.split(" | ")[0]), ["| Claude Haiku 5.5 · Low"]);
  assert.match(filtered, /^\*No GPT model selected\.\*$/m);
  assert.equal((filtered.match(/^\| ---/gm) ?? []).length, 1);
  assert.match(filtered, /^## GPT$/m, "section headings and navigation stay in place");

  const everything = modelReferenceModels(chapter("uk")).map((model) => model.id);
  assert.equal(filterModelReferenceMarkdown(chapter("uk"), new Set(everything), note), chapter("uk"));
});

test("a saved selection keeps known models only and falls back to the defaults", () => {
  const models = modelReferenceModels(chapter("en"));
  assert.deepEqual(normalizeModelSelection(["Claude Fable 5.2", "GPT-6 Luna", "GPT-9", 7], models), ["GPT-6 Luna", "Claude Fable 5.2"]);
  assert.deepEqual(normalizeModelSelection(["retired model"], models), [...defaultModelReferenceSelection]);
});
