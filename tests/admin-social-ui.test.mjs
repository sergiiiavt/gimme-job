import assert from "node:assert/strict";
import test from "node:test";
import { register } from "tsx/esm/api";
import { Window } from "happy-dom";
import React, { act } from "react";
register();
globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: AdminPageClient } = await import("../app/admin/admin-page-client.tsx");
const { kyivDay } = await import("../app/admin/social-model.ts");
const { addDays } = await import("../app/admin/planner-model.ts");

test("social feed shows each day, merges shared media, records OK and change requests, and switches to tasks", async () => {
  const window = new Window({ url: "https://gimme-job.com/admin" });
  const previous = new Map();
  for (const name of ["window", "self", "document", "HTMLElement", "Event", "MouseEvent", "InputEvent"]) {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value: name === "window" || name === "self" ? window : name === "document" ? window.document : window[name],
    });
  }
  const { createRoot } = await import("react-dom/client");
  const host = window.document.createElement("div");
  window.document.body.append(host);
  const root = createRoot(host);
  const originalFetch = globalThis.fetch;
  const today = kyivDay(new Date().toISOString());
  const id = "00000000-0000-0000-0000-000000000001";
  const posts = [
    {
      id,
      day: addDays(today, 1),
      time: "19:00",
      slug: "s4",
      title: "Пагінація <script>x</script>",
      format: "tech",
      status: "review",
      note: "",
      channels: {
        instagram: { state: "scheduled", text: "IG", url: "" },
        threads: { state: "scheduled", text: "Threads", url: "" },
        youtube: { state: "todo", title: "YT title", text: "desc", url: "" },
      },
      version: 1,
      updatedAt: "",
    },
    {
      id: "00000000-0000-0000-0000-000000000002",
      day: addDays(today, -1),
      time: "19:00",
      slug: "n8",
      title: "19.01.2038",
      format: "tech",
      status: "approved",
      note: "",
      channels: { threads: { state: "published", text: "x".repeat(300), url: "https://www.threads.com/@gimmejob_qa/post/A" } },
      version: 1,
      updatedAt: "",
    },
  ];
  const writes = [];
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url);
    if (path.endsWith("/api/admin/social/"))
      return Response.json({
        posts,
        media: [{ id: "m1", postId: id, channel: "", position: 0 }],
        metrics: [{ postId: posts[1].id, channel: "threads", views: 1500, likes: 4, source: "api", fetchedAt: new Date().toISOString() }],
        comments: [{ id: "c1", postId: posts[1].id, channel: "threads", author: "dev", text: "<b>ok</b>", postedAt: new Date().toISOString() }],
        settings: {
          keys: { youtube_api_key: { set: false, updatedAt: "" }, threads_token: { set: true, updatedAt: "" }, instagram_token: { set: false, updatedAt: "" } },
          status: { instagram: null, threads: { ok: true, at: new Date().toISOString(), posts: 1 }, youtube: null },
        },
      });
    if (path.endsWith("/planner")) return Response.json({ tasks: [], entries: [], assets: [] });
    if (init.method === "PUT" && path.includes("/posts/")) {
      const body = JSON.parse(init.body);
      writes.push(body);
      Object.assign(posts[0], body, { version: posts[0].version + 1 });
      return Response.json({ ok: true });
    }
    throw Error(path);
  };
  const buttons = (text) => [...host.querySelectorAll("button")].filter((b) => b.textContent === text);
  const click = async (text) => {
    const [button] = buttons(text);
    assert.ok(button, text);
    await act(async () => button.click());
  };
  try {
    await act(async () => root.render(React.createElement(AdminPageClient)));
    assert.ok(host.querySelectorAll(".sf-day").length >= 29, "two weeks either side of today");
    assert.equal(host.querySelector("script"), null);
    assert.equal(host.querySelector(".sf-comments b"), null, "comment text is not rendered as HTML");
    const tomorrow = host.querySelector(`#sf-${addDays(today, 1)}`);
    assert.equal(tomorrow.querySelectorAll(".sf-net").length, 3);
    assert.equal(tomorrow.querySelectorAll(".sf-shared .sf-gallery img").length, 1, "one shared media block for all networks");
    assert.match(host.querySelector(`#sf-${addDays(today, -1)} .sf-metrics`).textContent, /1,5 тис перегл/);
    assert.ok(host.querySelector(`#sf-${today} .sf-empty`), "an empty day says so");
    assert.equal(host.querySelectorAll(".sf-days li").length, host.querySelectorAll(".sf-day").length);

    await click("OK");
    assert.equal(writes.at(-1).status, "approved");
    posts[0].status = "review";
    await act(async () => buttons("Стрічка")[0].click());
    await click("Підключення");
    assert.ok(host.querySelector(".sf-settings"));
    assert.equal(host.querySelectorAll('.sf-settings input[type="password"]').length, 3);

    await act(async () => buttons("Задачі")[0].click());
    assert.equal(window.location.search, "?tab=tasks");
    assert.ok(host.querySelector(".ap"));
  } finally {
    await act(async () => root.unmount());
    globalThis.fetch = originalFetch;
    await window.happyDOM.close();
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
