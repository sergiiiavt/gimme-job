import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  AGENT_STATUSES,
  PLANNER_TOOL_NAMES,
  PLANNER_TOOLS,
  PlannerToolError,
  callPlannerTool,
} from "../worker/mcp-planner.ts";
import { handleAdminPlanner } from "../worker/admin-planner.ts";

function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users(id) VALUES('owner'),('other'); CREATE TABLE legacy_workspace_claims(id INTEGER,user_id TEXT); INSERT INTO legacy_workspace_claims VALUES(1,'owner');",
  );
  for (const migration of ["0022_private_social_planner.sql", "0023_planner_history.sql"])
    sqlite.exec(readFileSync(new URL("../drizzle/" + migration, import.meta.url), "utf8"));
  const db = {
    prepare(sql) {
      let params = [];
      const statement = {
        bind(...values) { params = values; return statement; },
        async first() { return sqlite.prepare(sql).get(...params) || null; },
        async all() { return { results: sqlite.prepare(sql).all(...params) }; },
        async run() { return { meta: { changes: Number(sqlite.prepare(sql).run(...params).changes) } }; },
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

const owner = { multiUser: true, userId: "owner" };
const post = { title: "Пост про NULL", kind: "post", platform: "Threads", scheduled_at: "2026-12-05T19:00:00+02:00", draft: "Текст" };

/** Simulates the owner pressing a status button in /admin. */
function ownerSets(sqlite, id, status) {
  const row = sqlite.prepare("SELECT data FROM admin_planner_tasks WHERE id = ?").get(id);
  sqlite.prepare("UPDATE admin_planner_tasks SET data = ?, version = version + 1 WHERE id = ?")
    .run(JSON.stringify({ ...JSON.parse(row.data), status }), id);
  return sqlite.prepare("SELECT version FROM admin_planner_tasks WHERE id = ?").get(id).version;
}

test("planner tools are listed with strict schemas and agents may set only idea or review", () => {
  assert.deepEqual(PLANNER_TOOLS.map((tool) => tool.name), [...PLANNER_TOOL_NAMES]);
  assert.ok(PLANNER_TOOLS.every((tool) => tool.inputSchema.additionalProperties === false));
  assert.deepEqual([...AGENT_STATUSES], ["idea", "review"]);
  const create = PLANNER_TOOLS.find((tool) => tool.name === "planner_create");
  assert.deepEqual(create.inputSchema.properties.status.enum, ["idea", "review"]);
  assert.ok(!PLANNER_TOOL_NAMES.some((name) => /delete|remove/.test(name)));
});

test("only the site owner reaches the planner", async () => {
  const { db } = database();
  for (const context of [
    { multiUser: false, userId: null },
    { multiUser: true, userId: null },
    { multiUser: true, userId: "other" },
  ]) {
    await assert.rejects(callPlannerTool(db, context, "planner_list", {}), PlannerToolError);
  }
  const unclaimed = database();
  unclaimed.sqlite.exec("DELETE FROM legacy_workspace_claims");
  await assert.rejects(callPlannerTool(unclaimed.db, owner, "planner_list", {}), /власнику/);
});

test("agent-created tasks start as idea or review, never approved", async () => {
  const { db } = database();
  const idea = await callPlannerTool(db, owner, "planner_create", post);
  assert.equal(idea.status, "idea");
  const proposal = await callPlannerTool(db, owner, "planner_create", { ...post, status: "review" });
  assert.equal(proposal.status, "review");
  for (const status of ["planned", "done", "changes"]) {
    await assert.rejects(callPlannerTool(db, owner, "planner_create", { ...post, status }), /Ідея/);
  }
  await assert.rejects(callPlannerTool(db, owner, "planner_create", { ...post, owner: "x" }), /unknown field owner/);
  await assert.rejects(callPlannerTool(db, owner, "planner_create", { ...post, url: "javascript:alert(1)" }), /HTTP/);
  const got = await callPlannerTool(db, owner, "planner_get", { id: idea.id });
  assert.equal(got.task.scheduledAt, "2026-12-05T17:00:00.000Z");
  assert.equal(got.task.scheduledKyiv, "2026-12-05 19:00");
  assert.equal(got.task.draft, "Текст");
  assert.deepEqual(got.events.map((event) => event.text), ["Claude: Створено"]);
});

test("updates are version-checked, logged with the agent's name and cannot approve or finish", async () => {
  const { db, sqlite } = database();
  const { id } = await callPlannerTool(db, owner, "planner_create", post);
  const updated = await callPlannerTool(db, owner, "planner_update", {
    id, version: 1, status: "review", channels: { threads: "todo", instagram: "todo" }, author: "chatgpt",
  });
  assert.equal(updated.version, 2);
  assert.equal(updated.status, "review");
  await assert.rejects(callPlannerTool(db, owner, "planner_update", { id, version: 1, draft: "Інший" }), /змінилось/);
  for (const status of ["planned", "done", "changes"]) {
    await assert.rejects(callPlannerTool(db, owner, "planner_update", { id, version: 2, status }), /власник/);
  }
  const same = await callPlannerTool(db, owner, "planner_update", { id, version: 2, scheduled_at: "2026-12-05T17:00:00Z" });
  assert.equal(same.changed, false);
  const events = sqlite.prepare("SELECT text FROM admin_planner_events WHERE task_id = ? ORDER BY rowid").all(id).map((row) => row.text);
  assert.equal(events.length, 2);
  assert.match(events[1], /^ChatGPT: Статус: Ідея → Чекає OK · IG: — → треба · Threads: — → треба$/);
});

test("editing approved content sends it back for OK; channel progress keeps the approval", async () => {
  const { db, sqlite } = database();
  const { id } = await callPlannerTool(db, owner, "planner_create", { ...post, status: "review" });
  let version = ownerSets(sqlite, id, "planned");
  const progress = await callPlannerTool(db, owner, "planner_update", { id, version, channels: { threads: "scheduled" } });
  assert.equal(progress.status, "planned");
  const edited = await callPlannerTool(db, owner, "planner_update", { id, version: progress.version, draft: "Новий текст" });
  assert.equal(edited.status, "review");
  assert.ok(edited.changes.includes("Статус: Погоджено → Чекає OK"));
  version = ownerSets(sqlite, id, "done");
  await assert.rejects(callPlannerTool(db, owner, "planner_update", { id, version, channels: { threads: "published" } }), /Готово/);
});

test("reports carry the agent author and list filters by status and Kyiv day", async () => {
  const { db } = database();
  const first = await callPlannerTool(db, owner, "planner_create", post);
  await callPlannerTool(db, owner, "planner_create", { ...post, title: "Пізніше", scheduled_at: "2026-12-07T00:30:00+02:00", status: "review" });
  await callPlannerTool(db, owner, "planner_create", { title: "Без дати", kind: "dev", platform: "Сайт" });
  await callPlannerTool(db, owner, "planner_report", { id: first.id, text: "  Зроблено: https://example.com  " });
  await assert.rejects(callPlannerTool(db, owner, "planner_report", { id: first.id, text: " " }), /text/);
  const got = await callPlannerTool(db, owner, "planner_get", { id: first.id });
  assert.deepEqual(got.entries.map(({ kind, author, text }) => ({ kind, author, text })),
    [{ kind: "report", author: "claude", text: "Зроблено: https://example.com" }]);

  const all = await callPlannerTool(db, owner, "planner_list", {});
  assert.deepEqual(all.tasks.map((task) => task.title), ["Пост про NULL", "Пізніше", "Без дати"]);
  assert.equal(all.summary.review, 1);
  assert.equal("draft" in all.tasks[0], false);
  const review = await callPlannerTool(db, owner, "planner_list", { status: ["review"] });
  assert.deepEqual(review.tasks.map((task) => task.title), ["Пізніше"]);
  const day = await callPlannerTool(db, owner, "planner_list", { from: "2026-12-07", to: "2026-12-07" });
  assert.deepEqual(day.tasks.map((task) => task.title), ["Пізніше"]);
  const limited = await callPlannerTool(db, owner, "planner_list", { limit: 1 });
  assert.equal(limited.total, 3);
  assert.equal(limited.tasks.length, 1);
  await assert.rejects(callPlannerTool(db, owner, "planner_list", { from: "07.12.2026" }), /YYYY-MM-DD/);
  await assert.rejects(callPlannerTool(db, owner, "planner_get", { id: "../x" }), /id/);
});

test("tasks written through MCP are visible to the owner's /admin planner", async () => {
  const { db } = database();
  const { id } = await callPlannerTool(db, owner, "planner_create", { ...post, status: "review" });
  const response = await handleAdminPlanner(new Request("https://gimme-job.com/api/admin/planner"), db, "owner");
  const body = await response.json();
  assert.deepEqual(body.tasks.map((task) => [task.id, task.status, task.version]), [[id, "review", 1]]);
  assert.deepEqual(body.events.map((event) => event.text), ["Claude: Створено"]);
});
