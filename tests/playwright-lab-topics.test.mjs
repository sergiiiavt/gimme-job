import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { register } from "tsx/esm/api";

register();

const { runProgram } = await import("../app/playgrounds/playwright/lab/engine.ts");
const { storeFixtureHtml, installStoreBehaviour, storeStrings } = await import("../app/playgrounds/playwright/lab/store-fixture.ts");
const { convertProgram } = await import("../app/playgrounds/playwright/lab/syntax.ts");
const { TOPICS, TOPIC_GROUPS, DEFAULT_TOPIC, findTopic, topicFromQuery, matchesTopic } = await import("../app/playgrounds/playwright/lab/topics.ts");

function freshPage(language) {
  const window = new Window({ url: "https://playwright-lab.test" });
  window.document.write(storeFixtureHtml(language));
  installStoreBehaviour(window, language);
  return window.document;
}

// happy-dom has no document.evaluate, so XPath examples only run in a real browser.
const usesXPath = (source) => /locator\(["']\/\/|xpath=/.test(source);

test("topics have unique ids, an answer and a place to read more", () => {
  const ids = TOPICS.map((topic) => topic.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const group of Object.keys(TOPIC_GROUPS)) {
    assert.ok(TOPICS.some((topic) => topic.group === group), `group ${group} has topics`);
  }
  for (const topic of TOPICS) {
    assert.ok(topic.title.en && topic.title.uk, topic.id);
    assert.ok(topic.answer.length > 0, `${topic.id} answers the question`);
    for (const paragraph of topic.answer) assert.ok(paragraph.en && paragraph.uk, topic.id);
    assert.match(topic.learningPath, /^\/learn\/automation\?topic=playwright-.*&track=playwright&section=.+$/, topic.id);
    assert.match(topic.technicalReference, /^\/learn\/automation\?topic=playwright-ref-.*&track=playwright-reference&section=.+$/, topic.id);
    if (topic.kind === "locator") assert.ok(topic.examples.length > 0, `${topic.id} has examples`);
  }
});

for (const language of ["en", "uk"]) {
  test(`every locator example does what its note says (${language}, Python and TypeScript)`, () => {
    const strings = storeStrings(language);
    for (const topic of TOPICS.filter((item) => item.kind === "locator")) {
      topic.examples.forEach((example, index) => {
        const python = example.code(strings);
        const label = `${topic.id} #${index + 1} (${language})`;
        const typescript = convertProgram(python, "ts");
        assert.ok(typescript, `${label} converts to TypeScript`);
        if (usesXPath(python)) return;
        for (const [syntax, source] of [["python", python], ["ts", typescript]]) {
          const results = runProgram(freshPage(language), source, syntax);
          assert.ok(results.length > 0, `${label} ${syntax} runs`);
          const errors = results.filter((result) => result.outcome.kind === "error");
          if (example.error) {
            assert.ok(errors.some((result) => result.outcome.errorKind === example.error), `${label} ${syntax} shows a ${example.error} error, got ${JSON.stringify(results.map((r) => r.outcome))}`);
          } else {
            assert.deepEqual(errors.map((result) => result.outcome), [], `${label} ${syntax} has no errors`);
          }
          if (example.matches !== undefined) {
            assert.equal(results.at(-1).elements.length, example.matches, `${label} ${syntax} matches`);
          }
        }
      });
    }
  });
}

test("old playground links open the matching topic", () => {
  assert.equal(topicFromQuery({}).id, DEFAULT_TOPIC.id);
  assert.equal(topicFromQuery({ topic: "filter" }).id, "filter");
  assert.equal(topicFromQuery({ topic: "missing" }).id, DEFAULT_TOPIC.id);
  assert.equal(topicFromQuery({ demo: "assertions" }).id, "waiting");
  assert.equal(topicFromQuery({ demo: "locators" }).id, "strictness");
  assert.equal(topicFromQuery({ scene: "overlay", action: "click" }).id, "actionability");
  assert.equal(topicFromQuery({ demo: "actionability" }).id, "actionability");
  assert.equal(findTopic("actionability").kind, "actionability");
  assert.equal(findTopic("waiting").kind, "waiting");
});

test("topic search accepts Python, TypeScript and natural API spellings", () => {
  const role = findTopic("role");
  for (const term of ["getByRole", "get_by_role", "get by role", "доступне ім'я"]) assert.ok(matchesTopic(role, term));
  assert.equal(matchesTopic(role, "unrelated nonsense"), false);
});
