import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { handleAdminSocial, isAdminSocialPath, socialImageMime, settingsStatus } from "../worker/admin-social.ts";
import { collectSocial, insightValues, matchItem, runSocialCollection } from "../worker/social-collector.ts";
import {
  compactCount,
  dayMarks,
  feedDays,
  feedSummary,
  mediaLayout,
  metricParts,
  publishedAt,
  validateMetrics,
  validatePost,
  withPublished,
  youtubeVideoId,
} from "../app/admin/social-model.ts";

function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(
    `PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users(id) VALUES('owner'),('other');
     CREATE TABLE legacy_workspace_claims(id INTEGER,user_id TEXT); INSERT INTO legacy_workspace_claims VALUES(1,'owner');`,
  );
  for (const migration of ["0022_private_social_planner.sql", "0023_planner_history.sql", "0024_social_feed.sql"])
    sqlite.exec(readFileSync(new URL("../drizzle/" + migration, import.meta.url), "utf8"));
  const db = {
    prepare(sql) {
      let params = [];
      const statement = {
        bind(...values) {
          params = values;
          return statement;
        },
        async first() {
          return sqlite.prepare(sql).get(...params) || null;
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...params) };
        },
        async run() {
          return { meta: { changes: Number(sqlite.prepare(sql).run(...params).changes) } };
        },
      };
      return statement;
    },
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const s of statements) results.push(await s.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
  return { db, sqlite };
}
function request(path, method = "GET", body, headers = {}) {
  const raw = body instanceof Uint8Array;
  return new Request("https://gimme-job.com/api/admin/social/" + path, {
    method,
    headers: { origin: "https://gimme-job.com", "content-type": raw ? "image/png" : "application/json", ...headers },
    ...(body === undefined ? {} : { body: raw ? body : JSON.stringify(body) }),
  });
}
const post = {
  day: "2026-12-16",
  time: "19:00",
  slug: "d1",
  title: "Номерний знак NULL",
  format: "tech",
  status: "review",
  channels: {
    instagram: { state: "scheduled", text: "IG text", url: "" },
    threads: { state: "scheduled", text: "Threads text", url: "https://www.threads.com/@gimmejob_qa/post/AAA" },
    youtube: { state: "published", title: "NULL", text: "desc", url: "https://youtube.com/shorts/abcdefghijk" },
  },
};
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 1]);

test("social feed stores private posts, images, versions, metrics and secrets per owner", async () => {
  const { db } = database();
  const call = (path, method, body, user = "owner") => handleAdminSocial(request(path, method, body), db, user);
  const created = await call("posts", "POST", post);
  assert.equal(created.status, 201);
  const { id } = await created.json();
  assert.equal((await call("posts/" + id + "/media?position=1", "POST", png)).status, 201);
  assert.equal((await call("posts/" + id + "/media?channel=threads", "POST", png)).status, 201);
  assert.equal((await call("posts/" + id + "/media?channel=tiktok", "POST", png)).status, 400);
  assert.equal((await call("posts/" + id + "/media", "POST", new Uint8Array([1, 2, 3]))).status, 400);
  assert.equal((await call("posts/" + id, "PUT", { ...post, status: "approved", version: 1 })).status, 200);
  assert.equal((await call("posts/" + id, "PUT", { ...post, version: 1 })).status, 409);
  assert.equal((await call("posts/" + id, "PUT", { ...post, version: 2 }, "other")).status, 404);
  const metrics = {
    channel: "threads",
    views: 540,
    likes: 14,
    permalink: "https://www.threads.com/@gimmejob_qa/post/AAA",
    commentList: [{ id: "c1", author: "someone", text: "ще живий?", postedAt: "2026-12-16T18:00:00Z" }],
  };
  assert.equal((await call("posts/" + id + "/metrics", "PUT", metrics)).status, 200);
  assert.equal((await call("posts/" + id + "/metrics", "PUT", { ...metrics, likes: 15 })).status, 200);
  assert.equal((await call("posts/" + id + "/metrics", "PUT", { ...metrics, views: -1 })).status, 400);
  assert.equal((await call("settings", "PUT", { key: "threads_token", value: "secret-token" })).status, 200);
  assert.equal((await call("settings", "PUT", { key: "other", value: "x" })).status, 400);

  const listed = await call("", "GET");
  assert.equal(listed.headers.get("cache-control"), "private, no-store");
  const data = await listed.json();
  assert.equal(data.posts[0].status, "approved");
  assert.equal(data.posts[0].day, "2026-12-16");
  assert.equal(data.media.length, 2);
  assert.equal(data.metrics[0].likes, 15);
  assert.equal(data.metrics[0].source, "manual");
  assert.equal(data.comments.length, 1, "re-reported comments are updated, not duplicated");
  assert.equal(data.settings.keys.threads_token.set, true);
  assert.ok(!JSON.stringify(data).includes("secret-token"), "secrets never reach the page");
  const other = await (await call("", "GET", undefined, "other")).json();
  assert.deepEqual(other.posts, []);

  const image = await call("media/" + data.media[0].id, "GET");
  assert.equal(image.headers.get("content-type"), "image/png");
  assert.equal((await call("media/" + data.media[0].id, "GET", undefined, "other")).status, 404);
  assert.equal((await call("media/" + data.media[0].id, "DELETE")).status, 200);
  assert.equal((await call("posts/" + id, "DELETE")).status, 200);
  assert.deepEqual((await (await call("", "GET")).json()).comments, []);
});

test("social feed rejects cross-site writes, bad ids and malformed posts", async () => {
  const { db } = database();
  const call = (...args) => handleAdminSocial(request(...args), db, "owner");
  assert.equal((await handleAdminSocial(request("posts", "POST", post, { origin: "https://evil.test" }), db, "owner")).status, 403);
  assert.equal((await call("posts/not-a-uuid", "PUT", post)).status, 404);
  assert.equal((await call("posts", "POST", { ...post, day: "2026-02-30" })).status, 400);
  assert.equal((await call("posts", "POST", { ...post, time: "25:00" })).status, 400);
  assert.equal((await call("posts", "POST", { ...post, channels: { tiktok: {} } })).status, 400);
  assert.equal((await call("posts", "POST", { ...post, channels: { threads: { url: "javascript:alert(1)" } } })).status, 400);
  assert.equal((await call("posts", "POST", [1])).status, 400);
  assert.equal((await handleAdminSocial(request("posts", "POST", "{", { "content-type": "text/plain" }), db, "owner")).status, 400);
  assert.equal((await call("collect", "GET")).status, 404);
});

test("feed model lays out days, merges shared media and summarises what needs attention", () => {
  const posts = [
    { ...validatePost(post), id: "a", version: 1, updatedAt: "" },
    { ...validatePost({ ...post, day: "2026-12-21", status: "changes" }), id: "b", version: 1, updatedAt: "" },
  ];
  const days = feedDays(posts, "2026-12-20", 2);
  assert.equal(days[0].day, "2026-12-16", "an older post extends the feed backwards");
  assert.equal(days.at(-1).day, "2026-12-22");
  assert.equal(days.find((d) => d.day === "2026-12-21").posts[0].id, "b");
  assert.deepEqual(dayMarks(posts.slice(0, 1)), { instagram: "scheduled", threads: "scheduled", youtube: "published" });
  const older = feedDays([{ ...posts[0], day: "2026-09-01" }], "2026-12-20");
  assert.equal(older[0].day, "2026-11-20", "old posts do not stretch the feed without limit");
  assert.equal(feedDays([{ ...posts[0], day: "2026-09-01" }], "2026-12-20", 14, 200)[0].day, "2026-09-01");
  const live = withPublished(posts, [{ postId: "a", channel: "threads", source: "api", fetchedAt: "" }]);
  assert.equal(live[0].channels.threads.state, "published", "numbers from a network mean the post is out");
  assert.equal(live[0].channels.instagram.state, "scheduled");
  assert.deepEqual(dayMarks([]), { instagram: "none", threads: "none", youtube: "none" });
  const summary = feedSummary(posts, "2026-12-20");
  assert.equal(summary.changes, 1);
  assert.equal(summary.review, 0);
  assert.ok(summary.emptyDays.includes("2026-12-20") && !summary.emptyDays.includes("2026-12-21"));

  const shared = mediaLayout("a", [
    { id: "2", postId: "a", channel: "", position: 2 },
    { id: "1", postId: "a", channel: "", position: 1 },
    { id: "x", postId: "b", channel: "", position: 0 },
  ]);
  assert.equal(shared.merged, true);
  assert.deepEqual(shared.shared.map((m) => m.id), ["1", "2"]);
  const split = mediaLayout("a", [{ id: "3", postId: "a", channel: "threads", position: 0 }]);
  assert.equal(split.merged, false);
  assert.equal(split.byChannel.threads.length, 1);

  assert.equal(compactCount(999), "999");
  assert.equal(compactCount(1234), "1,2 тис");
  assert.equal(compactCount(2500000), "2,5 млн");
  assert.deepEqual(metricParts({ views: 1200, likes: 9, postId: "a", channel: "threads", source: "api", fetchedAt: "" }), ["1,2 тис перегл.", "9 ♡"]);
  assert.deepEqual(metricParts(undefined), []);
  assert.equal(publishedAt({ day: "2026-12-20", time: "19:00" }), "2026-12-20T17:00:00.000Z");
  assert.equal(youtubeVideoId("https://www.youtube.com/shorts/abcdefghijk?feature=share"), "abcdefghijk");
  assert.equal(youtubeVideoId("https://example.com"), "");
  assert.throws(() => validateMetrics({ channel: "threads", likes: 1.5 }));
  assert.throws(() => validateMetrics({ channel: "threads", commentList: [{ id: "x" }] }));
  assert.equal(validateMetrics({ channel: "youtube", commentList: [{ id: "x", text: "hi", postedAt: "nope" }] }).comments[0].postedAt, "");
});

test("upload and settings helpers recognise images and hide secret values", () => {
  assert.equal(isAdminSocialPath("/api/admin/social"), true);
  assert.equal(isAdminSocialPath("/api/admin/social/posts"), true);
  assert.equal(isAdminSocialPath("/api/admin/socialist"), false);
  assert.equal(socialImageMime(png), "image/png");
  assert.equal(socialImageMime(new Uint8Array([255, 216, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0])), "image/jpeg");
  assert.equal(socialImageMime(new TextEncoder().encode("RIFF0000WEBPVP8 ")), "image/webp");
  assert.equal(socialImageMime(new Uint8Array(4)), null);
  const status = settingsStatus([
    { key: "youtube_api_key", value: "k", updatedAt: "2026-12-20" },
    { key: "status_youtube", value: '{"ok":true,"at":"2026-12-20"}', updatedAt: "" },
    { key: "status_threads", value: "not json", updatedAt: "" },
  ]);
  assert.equal(status.keys.youtube_api_key.set, true);
  assert.equal(status.keys.instagram_token.set, false);
  assert.equal(status.status.youtube.ok, true);
  assert.equal(status.status.threads, null);
});

test("collector parses Graph insights and matches network items by link or Kyiv day", () => {
  assert.deepEqual(
    insightValues({ data: [{ name: "views", values: [{ value: 540 }] }, { name: "likes", total_value: { value: 9 } }, { name: "bad", values: [] }] }),
    { views: 540, likes: 9 },
  );
  const items = [
    { externalId: "1", permalink: "https://www.threads.com/@gimmejob_qa/post/AAA", timestamp: "2026-12-15T17:00:00+0000" },
    { externalId: "2", permalink: "https://www.threads.com/@gimmejob_qa/post/BBB", timestamp: "2026-12-16T17:00:00+0000" },
  ];
  assert.equal(matchItem(items, "2026-12-16", "19:00", "https://www.threads.com/@gimmejob_qa/post/AAA/?x=1").externalId, "1");
  assert.equal(matchItem(items, "2026-12-16", "19:00", "").externalId, "2");
  assert.equal(matchItem(items, "2026-12-20", "19:00", ""), undefined);
  const twoThatDay = [
    { externalId: "late", permalink: "https://y/1", timestamp: "2026-11-29T17:00:00Z" },
    { externalId: "early", permalink: "https://y/2", timestamp: "2026-11-29T11:00:00Z" },
  ];
  assert.equal(matchItem(twoThatDay, "2026-11-29", "13:00", "").externalId, "early");
  assert.equal(matchItem(twoThatDay, "2026-11-29", "19:00", "").externalId, "late");
});

function fakeNetworks(calls) {
  return async (url) => {
    calls.push(url);
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status });
    const u = new URL(url);
    if (u.pathname.endsWith("/refresh_access_token")) return reply({ access_token: "refreshed" });
    if (u.host === "graph.threads.net") {
      if (u.pathname.endsWith("/me/threads"))
        return reply({ data: [{ id: "t1", permalink: "https://www.threads.com/@gimmejob_qa/post/AAA", timestamp: "2026-12-16T17:00:00+0000" }] });
      if (u.pathname.endsWith("/insights"))
        return reply({ data: [{ name: "views", values: [{ value: 540 }] }, { name: "likes", values: [{ value: 14 }] }, { name: "replies", values: [{ value: 2 }] }, { name: "reposts", values: [{ value: 1 }] }, { name: "quotes", values: [{ value: 1 }] }] });
      if (u.pathname.endsWith("/replies"))
        return reply({ data: [{ id: "r1", text: "а 32-бітний time_t?", username: "someone", timestamp: "2026-12-16T18:00:00+0000" }, { id: "r2", text: "посилання", username: "gimmejob_qa" }] });
    }
    if (u.host === "graph.instagram.com") {
      if (u.pathname.endsWith("/me/media"))
        return reply({ data: [{ id: "i1", permalink: "https://www.instagram.com/reel/X/", timestamp: "2026-12-16T17:00:05+0000", like_count: 9, comments_count: 1 }] });
      if (u.pathname.endsWith("/insights")) return reply({ error: { message: "not ready" } }, 400);
      if (u.pathname.endsWith("/comments")) return reply({ data: [{ id: "k1", text: "круто", username: "anna", timestamp: "2026-12-16T19:00:00+0000" }] });
    }
    if (u.host === "www.googleapis.com") {
      if (u.pathname.endsWith("/videos")) return reply({ items: [{ id: "abcdefghijk", statistics: { viewCount: "1200", likeCount: "30", commentCount: "1" } }] });
      if (u.pathname.endsWith("/playlistItems")) return reply({ items: [] });
      if (u.pathname.endsWith("/commentThreads"))
        return reply({ items: [{ id: "y1", snippet: { topLevelComment: { snippet: { authorDisplayName: "@dev", textOriginal: "дякую", publishedAt: "2026-12-17T08:00:00Z" } } } }] });
    }
    return reply({ error: { message: "unexpected " + url } }, 500);
  };
}

test("collector refreshes tokens, stores numbers and comments from all three networks and skips the owner's replies", async () => {
  const { db, sqlite } = database();
  const call = (path, method, body) => handleAdminSocial(request(path, method, body), db, "owner");
  const { id } = await (await call("posts", "POST", post)).json();
  await call("posts", "POST", { ...post, day: "2027-01-10" });
  for (const [key, value] of [["threads_token", "t"], ["instagram_token", "i"], ["youtube_api_key", "y"]])
    await call("settings", "PUT", { key, value });
  sqlite.exec("UPDATE admin_social_settings SET updated_at = '2026-11-01T00:00:00Z' WHERE key = 'threads_token'");
  const calls = [];
  const result = await collectSocial(db, "owner", { fetch: fakeNetworks(calls), now: new Date("2026-12-20T10:00:00Z") });
  assert.deepEqual(result.threads, { ok: true, posts: 1 });
  assert.deepEqual(result.instagram, { ok: true, posts: 1 });
  assert.deepEqual(result.youtube, { ok: true, posts: 1 });
  assert.ok(calls.some((u) => u.includes("refresh_access_token")), "a week-old Meta token is refreshed");
  assert.ok(calls.every((u) => !u.includes("2027")), "future posts are not collected");
  const data = await (await call("", "GET")).json();
  const by = Object.fromEntries(data.metrics.map((m) => [m.channel, m]));
  assert.equal(by.threads.views, 540);
  assert.equal(by.threads.reposts, 2);
  assert.equal(by.threads.comments, 2);
  assert.equal(by.instagram.likes, 9, "public counts stand in when insights fail");
  assert.equal(by.youtube.views, 1200);
  assert.equal(by.youtube.source, "api");
  assert.deepEqual(data.comments.map((c) => c.author).sort(), ["@dev", "anna", "someone"]);
  assert.equal(data.posts.find((p) => p.id === id).channels.threads.state, "scheduled");
  assert.equal(data.settings.status.threads.ok, true);
  assert.equal(sqlite.prepare("SELECT value FROM admin_social_settings WHERE key='threads_token'").get().value, "refreshed");
});

test("collector reports a failing network without stopping the others, and skips networks without keys", async () => {
  const { db } = database();
  const call = (path, method, body) => handleAdminSocial(request(path, method, body), db, "owner");
  await call("posts", "POST", post);
  await call("settings", "PUT", { key: "youtube_api_key", value: "y" });
  const failing = async () => new Response(JSON.stringify({ error: { message: "quota" } }), { status: 403 });
  const result = await collectSocial(db, "owner", { fetch: failing, now: new Date("2026-12-20T10:00:00Z") });
  assert.deepEqual(result.threads, { skipped: true });
  assert.equal(result.youtube.ok, false);
  assert.match(result.youtube.error, /403: quota/);
  const data = await (await call("", "GET")).json();
  assert.equal(data.settings.status.youtube.ok, false);
  const realFetch = globalThis.fetch;
  globalThis.fetch = failing;
  try {
    assert.equal((await call("collect", "POST", {})).status, 200);
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(await runSocialCollection(undefined, failing), null);
  assert.ok(await runSocialCollection(db, failing));
});

test("collector rotates through posts, keeps old numbers on partial failures and survives oversized comments", async () => {
  const { db, sqlite } = database();
  const call = (path, method, body) => handleAdminSocial(request(path, method, body), db, "owner");
  const now = new Date("2026-12-20T10:00:00Z");
  const ids = {};
  for (const day of ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-20"]) {
    const channels = { threads: { state: "scheduled", text: "t", url: "" } };
    ids[day] = (await (await call("posts", "POST", { ...post, day, channels })).json()).id;
  }
  await call("settings", "PUT", { key: "threads_token", value: "t" });
  await call("posts/" + ids["2026-12-10"] + "/metrics", "PUT", { channel: "threads", views: 100, likes: 3 });
  const network = async (url) => {
    const u = new URL(url);
    if (u.pathname.endsWith("/me/threads"))
      return Response.json({ data: [{ id: "old", permalink: "https://www.threads.com/p/old", timestamp: "2026-12-10T17:00:00+0000" }] });
    if (u.pathname.endsWith("/insights")) return Response.json({ error: { message: "try later" } }, { status: 500 });
    return Response.json({ data: [{ id: "r", text: "я".repeat(9000), username: "u".repeat(400), timestamp: "2026-12-10T18:00:00+0000" }] });
  };
  const first = await collectSocial(db, "owner", { fetch: network, now });
  assert.deepEqual(first.threads, { ok: true, posts: 0 }, "the six newest posts are not on the network");
  const collected = () => sqlite.prepare("SELECT day FROM admin_social_posts WHERE collected_at != '' ORDER BY day").all().map((r) => r.day);
  assert.ok(!collected().includes("2026-12-20"), "a post due later today is not collected yet");
  const second = await collectSocial(db, "owner", { fetch: network, now: new Date(now.getTime() + 3600000) });
  assert.ok(collected().includes("2026-12-10"), "missing posts do not block older ones");
  assert.deepEqual(second.threads, { ok: false, posts: 1, error: "HTTP 500: try later" });
  const data = await (await call("", "GET")).json();
  assert.equal(data.metrics[0].views, 100, "a failed insights request keeps the last numbers");
  assert.equal(data.metrics[0].permalink, "https://www.threads.com/p/old");
  assert.equal(data.comments[0].text.length, 3000);
});
