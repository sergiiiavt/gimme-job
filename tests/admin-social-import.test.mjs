import assert from "node:assert/strict";
import test from "node:test";
import { packsFromFiles, postFromPack } from "../app/admin/social-import.ts";
import { validatePost } from "../app/admin/social-model.ts";

const files = (...paths) => paths.map((path) => ({ path }));
const texts = { instagram: "\uFEFFIG\r\nтекст\r\n", threads: "Threads", youtubeTitle: "Номерний знак NULL\n", youtube: "Опис" };

test("a schedule folder becomes one pack per post with ordered images", () => {
  const packs = packsFromFiles(
    files(
      "schedule/plan.json",
      "schedule/2026-12-16_d1/slide10.png",
      "schedule/2026-12-16_d1/slide2.png",
      "schedule/2026-12-16_d1/cover.png",
      "schedule/2026-12-16_d1/reel.mp4",
      "schedule/2026-12-16_d1/ig.txt",
      "schedule/2026-12-16_d1/yt_title.txt",
      "schedule/2026-12-07_joke_qa-odyn/cover.png",
      "schedule/_dropped/2026-12-11_ai1_passk/cover.png",
    ),
  );
  assert.deepEqual(packs.map((p) => p.slug), ["joke_qa-odyn", "d1"]);
  assert.deepEqual(packs[1].images.map((f) => f.path.split("/").at(-1)), ["cover.png", "slide2.png", "slide10.png"]);
  assert.equal(packs[1].texts.instagram.path, "schedule/2026-12-16_d1/ig.txt");
  assert.equal(packs[1].texts.threads, undefined);
  const single = packsFromFiles(files("2026-12-16_d1/cover.png"));
  assert.equal(single[0].day, "2026-12-16", "choosing one pack folder works too");
  assert.deepEqual(packsFromFiles(files("photos/a.png", "a.png")), []);
});

test("past packs are published, upcoming and preview packs wait for OK", () => {
  const pack = { day: "2026-12-16", slug: "d1", preview: false };
  const past = postFromPack(pack, texts, "2026-12-23");
  assert.equal(past.status, "approved");
  assert.equal(past.title, "Номерний знак NULL");
  assert.equal(past.channels.instagram.text, "IG\nтекст");
  assert.equal(past.channels.threads.state, "published");
  assert.doesNotThrow(() => validatePost(past));
  const upcoming = postFromPack({ ...pack, day: "2026-12-23" }, texts, "2026-12-23");
  assert.equal(upcoming.status, "review");
  assert.equal(upcoming.channels.youtube.state, "todo");
  const [preview] = packsFromFiles(files("schedule_preview/2026-12-13_py10/cover.png"));
  assert.equal(postFromPack(preview, texts, "2026-12-23").status, "review", "a preview pack was never published");
  const formats = ["py10", "q3", "ai2", "joke_demo", "h7"].map((slug) => postFromPack({ ...pack, slug }, { ...texts, youtubeTitle: "" }, "2026-12-23"));
  assert.deepEqual(formats.map((p) => p.format), ["quiz", "quiz", "ai", "joke", "tech"]);
  assert.equal(formats[0].title, "py10");
});
