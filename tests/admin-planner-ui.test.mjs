import assert from "node:assert/strict";
import test from "node:test";
import { register } from "tsx/esm/api";
import { Window } from "happy-dom";
import React, { act } from "react";
register();
globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: Planner } = await import("../app/admin/planner.tsx");

test("planner edits tasks, moves calendar cards, copies instructions and appends reports safely", async () => {
  const window = new Window({ url: "https://gimme-job.com/admin" });
  const previous = new Map();
  for (const name of [
    "window",
    "self",
    "document",
    "HTMLElement",
    "Event",
    "MouseEvent",
    "InputEvent",
  ]) {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value:
        name === "window" || name === "self"
          ? window
          : name === "document"
            ? window.document
            : window[name],
    });
  }
  const { createRoot } = await import("react-dom/client");
  const host = window.document.createElement("div");
  window.document.body.append(host);
  const root = createRoot(host);
  const originalFetch = globalThis.fetch;
  const id = "00000000-0000-0000-0000-000000000001";
  const tasks = [
    {
      id,
      title: "Thread <script>safe</script>",
      kind: "post",
      platform: "Threads",
      status: "planned",
      scheduledAt: "2026-11-29T08:00:00Z",
      instructions: "Write carefully",
      draft: "Draft",
      url: "",
      version: 1,
      updatedAt: "",
    },
  ];
  const entries = [];
  let copied = "";
  Object.defineProperty(window.navigator, "clipboard", {
    value: {
      async writeText(text) {
        copied = text;
      },
    },
    configurable: true,
  });
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    value: window.navigator,
    configurable: true,
  });
  window.confirm = () => true;
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url);
    if (path.endsWith("/planner"))
      return Response.json({ tasks, entries, assets: [] });
    const body = init.body ? JSON.parse(init.body) : null;
    if (init.method === "PUT") {
      Object.assign(tasks[0], body, { version: tasks[0].version + 1 });
      return Response.json({ ok: true });
    }
    if (init.method === "POST") {
      entries.push({
        id: "entry",
        taskId: id,
        ...body,
        createdAt: "2026-11-29T12:00:00Z",
      });
      return Response.json({ ok: true });
    }
    throw Error(path);
  };
  const click = async (text) => {
    const button = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === text,
    );
    assert.ok(button, text);
    await act(async () => button.click());
  };
  const input = async (element, value) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        element.tagName === "TEXTAREA"
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype,
        "value",
      ).set.call(element, value);
      element.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
  };
  try {
    await act(async () => root.render(React.createElement(Planner)));
    await input(host.querySelector('input[type="month"]'), "2026-11");
    assert.equal(host.querySelectorAll(".ap-day").length, 42);
    assert.equal(host.querySelector("script"), null);
    await act(async () => host.querySelector(".ap-card").click());
    assert.equal(
      host.querySelector('[aria-label="Редактор завдання"]') !== null,
      true,
    );
    await click("Копіювати для AI");
    assert.match(copied, /Write carefully/);
    await input(host.querySelector(".ap-editor input"), "Edited");
    await click("Зберегти");
    assert.equal(tasks[0].title, "Edited");
    await input(
      host.querySelector(".ap-editor textarea[placeholder]"),
      "AI completed draft <img src=x>",
    );
    await click("Додати запис");
    assert.equal(entries.length, 1);
    assert.match(host.querySelector(".ap-history").textContent, /AI completed/);
    assert.equal(host.querySelector(".ap-history img"), null);
    await click("Закрити");
    const target = host.querySelector('[aria-label="2026-11-30"]');
    const event = new window.Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", {
      value: {
        getData() {
          return id;
        },
      },
    });
    await act(async () => target.dispatchEvent(event));
    assert.equal(tasks[0].scheduledAt, "2026-11-30T08:00:00.000Z");
    await click("Список");
    assert.equal(host.querySelectorAll(".ap-list .ap-card").length, 1);
    await click("Нове завдання");
    assert.equal(host.querySelector(".ap-editor input").value, "");
    assert.equal(host.querySelector(".ap-history"), null);
  } finally {
    await act(async () => root.unmount());
    globalThis.fetch = originalFetch;
    if (oldNavigator)
      Object.defineProperty(globalThis, "navigator", oldNavigator);
    await window.happyDOM.close();
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
