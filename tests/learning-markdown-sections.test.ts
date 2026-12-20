import assert from "node:assert/strict";
import test from "node:test";
import {
  bilingualLearningMarkdownSections,
  learningMarkdownSections,
} from "../content/learning-markdown-sections.ts";

test("learning Markdown sections preserve exact bodies and zero-based source offsets", () => {
  const markdown = [
    "# Guide",
    "",
    "## **First** section",
    "",
    "First paragraph.",
    "",
    "```markdown",
    "## This is code, not a section",
    "```",
    "",
    "## Second section",
    "",
    "Second paragraph.",
  ].join("\n");

  const sections = learningMarkdownSections(markdown);

  assert.equal(sections.length, 2);
  assert.deepEqual(
    {
      id: sections[0].id,
      rawTitle: sections[0].rawTitle,
      title: sections[0].title,
      headingLine: sections[0].headingLine,
      startLine: sections[0].startLine,
      endLine: sections[0].endLine,
    },
    {
      id: "first-section",
      rawTitle: "**First** section",
      title: "First section",
      headingLine: 2,
      startLine: 3,
      endLine: 10,
    },
  );
  assert.equal(sections[0].markdown, "\nFirst paragraph.\n\n```markdown\n## This is code, not a section\n```\n");
  assert.equal(sections[0].text, "First paragraph.\n\n```markdown\n## This is code, not a section\n```");
});

test("bilingual Markdown sections keep English ids and expose translated source locations", () => {
  const english = "# Statistics\n\n## Where uncertainty comes from\n\nSamples vary.\n\n## Summary\n\nMeasure it.";
  const ukrainian = "# Статистика\n\n## Звідки береться невизначеність\n\nВибірки різняться.\n\n## Підсумок\n\nВимірюйте її.";

  const sections = bilingualLearningMarkdownSections(english, ukrainian);

  assert.equal(sections.length, 2);
  assert.equal(sections[0].id, "where-uncertainty-comes-from");
  assert.equal(sections[0].titleUk, "Звідки береться невизначеність");
  assert.equal(sections[0].markdownUk, "\nВибірки різняться.\n");
  assert.equal(sections[0].headingLineUk, 2);
  assert.equal(sections[0].startLineUk, 3);
  assert.equal(sections[0].endLineUk, 6);
});

test("section ids retain Unicode-only headings, stay unique, and exclude nested headings", () => {
  const markdown = [
    "## Підсумок",
    "",
    "Перша версія.",
    "",
    "## Підсумок",
    "",
    "Друга версія.",
    "",
    "## A B",
    "",
    "## A-B",
    "",
    ":::details Hidden example",
    "## Hidden inside details",
    ":::",
    "",
    "<!--",
    "## Hidden inside a comment",
    "-->",
    "",
    "## Visible",
  ].join("\n");

  const sections = learningMarkdownSections(markdown);

  assert.deepEqual(
    sections.map(({ id, title }) => ({ id, title })),
    [
      { id: "підсумок", title: "Підсумок" },
      { id: "підсумок-2", title: "Підсумок" },
      { id: "a-b", title: "A B" },
      { id: "a-b-2", title: "A-B" },
      { id: "visible", title: "Visible" },
    ],
  );
});

test("bilingual Markdown pairing fails closed when section structure diverges", () => {
  const english = "## One\n\nText.\n\n## Two\n\n```python\nprint('two')\n```";
  const missingSection = "## Один\n\nТекст.";
  const movedCode = "## Один\n\n```python\nprint('two')\n```\n\n## Два\n\nТекст.";

  assert.deepEqual(bilingualLearningMarkdownSections(english, missingSection), []);
  assert.deepEqual(bilingualLearningMarkdownSections(english, movedCode), []);
});
