import assert from "node:assert/strict";
import test from "node:test";
import { register } from "tsx/esm/api";
import React, { act } from "react";
import { Window } from "happy-dom";
import { renderToStaticMarkup } from "react-dom/server";

register();
globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { allowanceStorageKey, readAllowanceSamples, sameAllowanceScope, sampleError, summarizeAllowance } = await import("../app/ai-allowance-estimator.ts");
const { models } = await import("../content/llm-testing/ai-model-reference.ts");
const { default: AiModelReference } = await import("../app/ai-model-reference.tsx");

const sample = (overrides = {}) => ({
  id: "example", provider: "gpt", plan: "Plus", surface: "Work", speed: "Standard", window: "five-hour",
  task: "bug-fix", model: "gpt-6.2-sol", effort: "Medium", before: 10, after: 40,
  attempts: 12, completed: 10, recordedAt: "2026-11-29T10:00:00.000Z", ...overrides,
});

test("server-rendered forms cannot submit meter readings before hydration", () => {
  const html = renderToStaticMarkup(React.createElement(AiModelReference, { language: "en" }));
  assert.match(html, /<button type="submit" disabled="">Add observation<\/button>/);
  assert.match(html, /<noscript>JavaScript is required/);
});

test("completed-task rates retain failed attempts and separate rounding uncertainty from future capacity", () => {
  const one = summarizeAllowance([sample()], 60);
  assert.equal(one.estimate.typical, 3);
  assert.equal(one.estimate.tasks, 20);
  assert.equal(one.estimate.fewerTasks, 19);
  assert.equal(one.estimate.moreTasks, 20);
  assert.equal(one.completed, 10);
  assert.equal(one.attempts, 12);
  const withFailure = summarizeAllowance([sample(), sample({ before: 40, after: 50, completed: 0, attempts: 1 })], 60);
  assert.equal(withFailure.estimate.typical, 4, "unsuccessful work still used allowance");
  assert.equal(withFailure.estimate.tasks, 15);
  const repeated = summarizeAllowance([sample({ after: 30 }), sample({ after: 50 })], 60);
  assert.equal(repeated.estimate.observedLow, 2);
  assert.equal(repeated.estimate.observedHigh, 4);
  assert.equal(repeated.estimate.median, 3);
  assert.equal(summarizeAllowance([sample()], Number.NaN).estimate.tasks, 0);
  assert.equal(summarizeAllowance([sample()], 0).estimate.tasks, 0);
});

test("zero or unresolved readings never imply free work or unlimited capacity", () => {
  for (const rows of [[], [sample({ before: 0, after: 0 })], [sample({ completed: 0 })], [sample({ after: 5 })]]) {
    assert.equal(summarizeAllowance(rows, 60).estimate, null);
  }
  const small = summarizeAllowance([sample({ before: 10, after: 11, completed: 1 })], 60);
  assert.equal(small.estimate.lower, 0);
  assert.equal(small.estimate.moreTasks, null);
  assert.equal(sampleError(sample({ before: -1 })), "meter");
  assert.equal(sampleError(sample({ after: Number.NaN })), "meter");
  assert.equal(sampleError(sample({ after: 101 })), "meter");
  assert.equal(sampleError(sample({ after: 9 })), "reset");
  for (const overrides of [{ attempts: 0 }, { attempts: 1001 }, { attempts: 1.5 }, { completed: -1 }, { completed: 13 }, { completed: .5 }]) {
    assert.equal(sampleError(sample(overrides)), "tasks");
  }
});

test("stored data and comparison scopes cannot mix models, plans, speeds or windows", () => {
  assert.equal(sampleError(sample()), null);
  for (const overrides of [{ provider: "unknown" }, { model: "claude-opus-5.5" }, { effort: "invalid" }, { plan: "Free" }, { surface: "invalid" }, { speed: "invalid" }, { window: "daily" }, { task: "invalid" }]) {
    assert.equal(sampleError(sample(overrides)), "selection");
  }
  for (const raw of [null, "invalid json", "{}", "null", '[null,{},42,"test"]']) assert.deepEqual(readAllowanceSamples(raw), []);
  assert.deepEqual(readAllowanceSamples(JSON.stringify([sample({ recordedAt: "invalid" }), sample({ id: 42 }), sample({ id: "x".repeat(101) })])), []);
  assert.equal(readAllowanceSamples(JSON.stringify(Array.from({ length: 105 }, (_, i) => sample({ id: String(i) })))).length, 100);
  assert.equal(readAllowanceSamples(JSON.stringify([sample()]))[0].id, "example");
  assert.equal(sameAllowanceScope(sample(), sample()), true);
  for (const overrides of [{ provider: "claude" }, { plan: "Pro 200" }, { surface: "Codex" }, { speed: "Fast" }, { window: "weekly" }, { task: "writing" }]) {
    assert.equal(sameAllowanceScope(sample(), sample(overrides)), false);
  }
  for (const model of models) assert.ok(model.efforts.includes("Medium"));
});

test("the comparison records, groups, restores, rejects reset intervals and deletes real observations", async () => {
  const window = new Window({ url: "https://gimme-job.test/learn/llm?topic=ai-models-and-usage" });
  const previous = new Map();
  for (const name of ["window", "document", "HTMLElement", "HTMLInputElement", "Event", "FormData"]) {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: name === "window" ? window : name === "document" ? window.document : window[name] });
  }
  const { createRoot } = await import("react-dom/client");
  const host = window.document.createElement("div");
  window.document.body.append(host);
  let root = createRoot(host);
  const render = async (language = "en") => act(async () => root.render(React.createElement(AiModelReference, { language })));
  const label = (text) => [...host.querySelectorAll("label")].find((node) => node.firstChild.textContent === text)?.querySelector("input,select");
  const change = async (element, value) => act(async () => {
    assert.ok(element, `missing input for ${value}`);
    if (element.tagName === "INPUT") Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(element, value);
    else element.value = value;
    element.dispatchEvent(new window.Event(element.tagName === "INPUT" ? "input" : "change", { bubbles: true }));
  });
  const submit = async () => act(async () => host.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })));
  try {
    await render();
    assert.match(host.textContent, /No personal measurements/);
    await change(label("Used before (%)"), "10");
    await change(label("Used after (%)"), "40");
    await change(label("Tasks attempted"), "12");
    await change(label("Tasks completed"), "10");
    await submit();
    assert.match(host.textContent, /~3 pp/);
    assert.match(host.textContent, /~20/);
    assert.match(host.textContent, /10\/12 completed/);
    assert.equal(readAllowanceSamples(window.localStorage.getItem(allowanceStorageKey)).length, 1);
    await change(label("Remaining allowance (%)"), "30");
    assert.match(host.textContent, /~10/);
    await change(label("Used after (%)"), "9");
    await submit();
    assert.match([...host.querySelectorAll('[role="status"]')].at(-1).textContent, /meter decreased/);
    await change(label("Tasks completed"), "99");
    await change(label("Used after (%)"), "40");
    await submit();
    assert.match([...host.querySelectorAll('[role="status"]')].at(-1).textContent, /whole task counts/);
    await change(label("Used after (%)"), "101");
    await submit();
    assert.match([...host.querySelectorAll('[role="status"]')].at(-1).textContent, /between 0 and 100/);
    await change(label("Plan"), "Pro 200");
    assert.match(host.textContent, /No personal measurements/);
    await change(label("Product"), "Codex");
    await change(label("Speed"), "Fast");
    await change(label("Allowance window"), "weekly");
    await change(label("Task type"), "writing");
    await act(async () => [...host.querySelectorAll("button")].find((button) => button.textContent === "Claude").click());
    assert.equal(label("Plan").value, "Pro");
    await change(label("Model"), "claude-opus-5.5");
    await change(label("Effort"), "High");
    await change(label("Used before (%)"), "10");
    await change(label("Used after (%)"), "10");
    await change(label("Tasks attempted"), "1");
    await change(label("Tasks completed"), "1");
    await submit();
    assert.match(host.textContent, /Not enough measurable movement/);
    await render("uk");
    assert.match(host.textContent, /Моделі, міркування та ліміти/);
    await act(async () => root.unmount());
    root = createRoot(host);
    await render();
    assert.match(host.textContent, /~3 pp/, "observations restore after a new mount");
    await act(async () => host.querySelector('button[aria-label^="Delete observation"]').click());
    assert.match(host.textContent, /No personal measurements/);
    await act(async () => [...host.querySelectorAll("button")].find((button) => button.textContent === "Clear all observations").click());
    assert.equal(window.localStorage.getItem(allowanceStorageKey), null);
    const originalStorage = window.localStorage;
    Object.defineProperty(window, "localStorage", { configurable: true, value: {
      getItem: () => null,
      setItem: () => { throw new Error("blocked"); },
    } });
    await change(label("Used before (%)"), "0");
    await change(label("Used after (%)"), "1");
    await submit();
    assert.match(host.textContent, /Browser storage is unavailable/);
    assert.match(host.textContent, /Upper bound unresolved/);
    Object.defineProperty(window, "localStorage", { configurable: true, value: originalStorage });
  } finally {
    await act(async () => root.unmount());
    await window.happyDOM.close();
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
