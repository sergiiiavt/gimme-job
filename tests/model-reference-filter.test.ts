import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createModelSelectionStore,
  defaultModelReferenceSelection,
  filterModelReferenceMarkdown,
  formatModelReferenceColumns,
  isDefaultModelSelection,
  modelReferenceModels,
  normalizeModelSelection,
  parseModelSelection,
  toggleModelSelection,
} from "../app/model-reference-filter.ts";

const chapter = (language: "en" | "uk") => readFileSync(
  new URL(`../content/llm-testing/19-ai-models-and-usage${language === "uk" ? ".uk" : ""}.md`, import.meta.url),
  "utf8",
);
const modelRows = (markdown: string) => markdown.split("\n").filter((line) => /^\| (GPT|Claude)/.test(line));
const note = (provider: string | null) => `No ${provider ?? "any"} model selected.`;

test("the picker lists every model once, per provider, in table order", () => {
  for (const language of ["en", "uk"] as const) {
    const models = modelReferenceModels(chapter(language));
    assert.deepEqual(models.map((model) => model.id), [
      "Claude Haiku 5.5", "Claude Sonnet 5.5", "Claude Opus 5.5", "Claude Fable 5.2",
      "GPT-6 Luna", "GPT-6.1 Terra", "GPT-6.1 Sol", "GPT-6.2 Sol", "GPT-6.2 Astra",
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
  assert.ok(rows.every((row) => defaultModelReferenceSelection.some((id) => row.startsWith(`| ${id} · `) || row.startsWith(`| ${id} |`))));
  assert.equal((filtered.match(/^\| ---/gm) ?? []).length, (chapter("en").match(/^\| ---/gm) ?? []).length, "every table and head-to-head pair stays");
});

test("unselected models disappear and an empty provider shows a note instead of a bare table", () => {
  const filtered = filterModelReferenceMarkdown(chapter("en"), new Set(["Claude Haiku 5.5"]), note);
  assert.deepEqual(modelRows(filtered).map((row) => row.split(" | ")[0]), ["| Claude Haiku 5.5 · Low", "| Claude Haiku 5.5"]);
  assert.match(filtered, /^\*No GPT model selected\.\*$/m);
  assert.equal((filtered.match(/^\| ---/gm) ?? []).length, 2, "the Claude and task-cost tables remain");
  assert.match(filterModelReferenceMarkdown(chapter("en"), new Set(), note), /^\*No any model selected\.\*$/m, "the mixed table has a provider-neutral note");
  assert.match(filtered, /^## GPT$/m, "section headings and navigation stay in place");

  const everything = modelReferenceModels(chapter("uk")).map((model) => model.id);
  assert.equal(filterModelReferenceMarkdown(chapter("uk"), new Set(everything), note), chapter("uk"));
});

test("a saved selection keeps known models only and falls back to the defaults", () => {
  const models = modelReferenceModels(chapter("en"));
  assert.deepEqual(normalizeModelSelection(["GPT-6 Luna", "Claude Fable 5.2", "GPT-9", 7], models), ["Claude Fable 5.2", "GPT-6 Luna"]);
  assert.deepEqual(normalizeModelSelection(["retired model"], models), [...defaultModelReferenceSelection]);
});

test("saved selections parse safely and toggling keeps table order", () => {
  const models = modelReferenceModels(chapter("en"));
  assert.deepEqual(parseModelSelection(null, models), defaultModelReferenceSelection);
  assert.deepEqual(parseModelSelection("not json", models), defaultModelReferenceSelection);
  assert.deepEqual(parseModelSelection("{\"a\":1}", models), defaultModelReferenceSelection);
  assert.deepEqual(parseModelSelection("[\"GPT-6 Luna\",\"Claude Fable 5.2\"]", models), ["Claude Fable 5.2", "GPT-6 Luna"]);

  const added = toggleModelSelection(defaultModelReferenceSelection, "GPT-6 Luna", models);
  assert.deepEqual(added, ["Claude Sonnet 5.5", "Claude Opus 5.5", "GPT-6 Luna", "GPT-6.2 Sol", "GPT-6.2 Astra"]);
  assert.equal(isDefaultModelSelection(added), false);
  assert.equal(isDefaultModelSelection(toggleModelSelection(added, "GPT-6 Luna", models)), true);
});

test("the selection store remembers the choice and survives unavailable storage", () => {
  const saved = new Map<string, string>();
  const store = createModelSelectionStore(() => ({
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, value),
  }), "models");
  let notified = 0;
  const unsubscribe = store.subscribe(() => { notified += 1; });
  assert.equal(store.read(), null);
  store.write(["GPT-6 Luna"]);
  assert.equal(saved.get("models"), "[\"GPT-6 Luna\"]");
  assert.equal(store.read(), "[\"GPT-6 Luna\"]");
  unsubscribe();
  store.write(["Claude Opus 5.5"]);
  assert.equal(notified, 1);

  const blocked = createModelSelectionStore(() => { throw new Error("storage disabled"); }, "models");
  assert.equal(blocked.read(), null);
  blocked.write(["Claude Haiku 5.5"]);
  assert.equal(blocked.read(), "[\"Claude Haiku 5.5\"]");
});

test("the first column puts each name word and the effort on its own line", () => {
  const en = formatModelReferenceColumns(chapter("en"), "en");
  const uk = formatModelReferenceColumns(chapter("uk"), "uk");
  assert.match(en, /^\| Claude<br>\*\*Sonnet\*\*<br>5\.5<br>Effort: High \| /m);
  assert.match(en, /^\| GPT<br>6\.1<br>\*\*Sol\*\*<br>Effort: Medium<br>\(older option\) \| /m);
  assert.match(en, /^\| GPT<br>6\.2<br>\*\*Astra\*\*<br>Effort: Extra High \/ Max \| /m);
  assert.match(uk, /^\| Claude<br>\*\*Fable\*\*<br>5\.2<br>Рівень: Medium \| /m);
  assert.match(en, /^\| GPT-6\.2 Sol \| \$0\.014 \|/m, "the task-cost table keeps one-line names");
  assert.match(en, /^\| Model \| Usage \| API price per 1M \|/m);
  assert.match(uk, /^\| Модель \| Витрата ліміту \| Ціна API за 1M \|/m);

  const cells = (markdown: string) => modelRows(markdown).map((row) => row.split(" | ").slice(1).join(" | "));
  assert.deepEqual(cells(en), cells(chapter("en")), "only the first column changes");
  assert.equal(modelRows(en).length, modelRows(chapter("en")).length);
});

test("a head-to-head pair is hidden when one of its models is unticked", () => {
  const withoutOpus = defaultModelReferenceSelection.filter((id) => id !== "Claude Opus 5.5");
  const filtered = filterModelReferenceMarkdown(chapter("en"), new Set(withoutOpus), note);
  const pairs = (markdown: string) => markdown.split("\n").filter((line) => line.startsWith("### "));
  assert.deepEqual(pairs(filtered), pairs(chapter("en")).filter((heading) => !heading.includes("Opus")));
  assert.ok(pairs(filtered).some((heading) => heading.includes("Astra")), "GPT pairs stay");
  assert.match(filtered, /^## Head-to-head picks$/m, "the section heading stays for navigation");
  assert.doesNotMatch(filtered, /Claude Opus 5\.5 · Medium \|/);
});
