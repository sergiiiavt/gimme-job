import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { handleAdminPlanner, validateTask } from "../worker/admin-planner.ts";
import {
  addDays,
  agendaGroups,
  channelBadges,
  dayLabel,
  describeChanges,
  isOverdue,
  kyivLabel,
  matchesQuick,
  plannerSummary,
  taskDay,
  taskInstructions,
} from "../app/admin/planner-model.ts";

function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users(id) VALUES('owner'),('other');",
  );
  for (const migration of [
    "0022_private_social_planner.sql",
    "0023_planner_history.sql",
  ])
    sqlite.exec(
      readFileSync(new URL("../drizzle/" + migration, import.meta.url), "utf8"),
    );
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
          return {
            meta: { changes: Number(sqlite.prepare(sql).run(...params).changes) },
          };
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
const base = {
  title: "py4 Лямбди в циклі",
  kind: "post",
  platform: "IG · Threads · YT",
  status: "review",
  scheduledAt: "2026-12-01T17:00:00Z",
  instructions: "",
  draft: "",
  url: "",
  channels: { instagram: "scheduled", threads: "todo" },
};
const call = (db, path, method = "GET", body, user = "owner") =>
  handleAdminPlanner(
    new Request("https://gimme-job.com/api/admin/" + path, {
      method,
      headers: { origin: "https://gimme-job.com", "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    db,
    user,
  );

test("planner keeps per-channel state, entry authors and an automatic change log", async () => {
  const { db } = database();
  const { id } = await (await call(db, "tasks", "POST", base)).json();
  let data = await (await call(db, "planner")).json();
  assert.deepEqual(data.tasks[0].channels, base.channels);
  assert.deepEqual(data.events.map((e) => e.text), ["Створено"]);

  const update = {
    ...base,
    status: "planned",
    scheduledAt: "2026-12-02T17:00:00Z",
    channels: { instagram: "published", threads: "scheduled", youtube: "todo" },
    draft: "Новий текст",
    version: 1,
  };
  assert.equal((await call(db, "tasks/" + id, "PUT", update)).status, 200);
  assert.equal((await call(db, "tasks/" + id, "PUT", { ...update, version: 2 })).status, 200);
  data = await (await call(db, "planner")).json();
  assert.equal(data.events.length, 2, "a save without changes adds no log line");
  const log = data.events[1].text;
  for (const part of [
    "Статус: Чекає OK → Погоджено",
    "Час: 01.12 19:00 → 02.12 19:00",
    "IG: у черзі → вийшов",
    "Threads: треба → у черзі",
    "YT: — → треба",
    "Оновлено текст",
  ])
    assert.match(log, new RegExp(part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.equal(data.events[1].taskId, id);
  assert.deepEqual(
    (await (await call(db, "planner", "GET", undefined, "other")).json()).events,
    [],
  );

  assert.equal(
    (await call(db, "tasks/" + id, "POST", { kind: "report", author: "claude", text: "Заплановано в Business Suite" })).status,
    201,
  );
  assert.equal(
    (await call(db, "tasks/" + id, "POST", { kind: "change", text: "Без автора" })).status,
    201,
  );
  assert.equal(
    (await call(db, "tasks/" + id, "POST", { kind: "report", author: "robot", text: "x" })).status,
    400,
  );
  data = await (await call(db, "planner")).json();
  assert.deepEqual(data.entries.map((e) => e.author), ["claude", ""]);

  for (const channels of [{ myspace: "todo" }, { instagram: "maybe" }, [], "IG"])
    assert.equal((await call(db, "tasks", "POST", { ...base, channels })).status, 400);
  assert.deepEqual(validateTask({ ...base, channels: { youtube: "" } }).channels, {});
  assert.deepEqual(validateTask({ ...base, channels: null }).channels, {});

  assert.equal((await call(db, "tasks/" + id, "DELETE")).status, 200);
  data = await (await call(db, "planner")).json();
  assert.deepEqual(data.events, []);
  assert.deepEqual(data.entries, []);
});

test("a task can be saved again exactly as the list returned it (stored dates carry milliseconds)", async () => {
  const { db } = database();
  const { id } = await (await call(db, "tasks", "POST", base)).json();
  const [stored] = (await (await call(db, "planner")).json()).tasks;
  assert.equal(stored.scheduledAt, "2026-12-01T17:00:00.000Z");
  assert.equal((await call(db, "tasks/" + id, "PUT", { ...stored, status: "done" })).status, 200);
  assert.equal(validateTask({ ...base, scheduledAt: "2026-12-01T19:00:00.5+02:00" }).scheduledAt, "2026-12-01T17:00:00.500Z");
  for (const scheduledAt of ["2026-12-01T17:00:00.1234Z", "2026-12-01T17:00:00.Z", "2026-12-01T17:00.000Z"])
    assert.throws(() => validateTask({ ...base, scheduledAt }), /дата/);
});

test("screenshot limit holds even when the pre-check is bypassed by parallel uploads", async () => {
  const { db, sqlite } = database();
  const { id } = await (await call(db, "tasks", "POST", base)).json();
  for (let i = 0; i < 12; i++)
    sqlite
      .prepare("INSERT INTO admin_planner_assets VALUES(?,?,?,?,?,?,?)")
      .run(crypto.randomUUID(), id, "owner", "x", "image/png", "", new Date().toISOString());
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
  // Simulate a race: the COUNT pre-check sees 11 rows, the INSERT sees 12.
  const racing = {
    ...db,
    prepare(sql) {
      const statement = db.prepare(sql);
      if (!sql.startsWith("SELECT COUNT(*)")) return statement;
      return { bind: () => ({ first: async () => ({ total: 11 }) }) };
    },
  };
  const response = await handleAdminPlanner(
    new Request("https://gimme-job.com/api/admin/tasks/" + id + "?attachment=1", {
      method: "POST",
      headers: { origin: "https://gimme-job.com" },
      body: png,
    }),
    racing,
    "owner",
  );
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /12/);
  assert.equal(
    sqlite.prepare("SELECT COUNT(*) AS n FROM admin_planner_assets").get().n,
    12,
  );
});

test("unexpected runtime errors are storage failures, not client mistakes", async () => {
  const broken = {
    prepare() {
      throw new TypeError("binding is undefined");
    },
  };
  assert.equal((await call(broken, "planner")).status, 503);
});

const task = (patch) => ({
  id: "t",
  title: "T",
  kind: "post",
  platform: "Threads",
  status: "planned",
  scheduledAt: "",
  instructions: "",
  draft: "",
  url: "",
  version: 1,
  updatedAt: "",
  ...patch,
});

test("agenda, summary and quick filters follow Kyiv days", () => {
  const now = new Date("2026-11-30T10:00:00Z"); // 12:00 in Kyiv, Monday
  const tasks = [
    task({ id: "late", scheduledAt: "2026-11-28T17:00:00Z" }),
    task({ id: "old-done", status: "done", scheduledAt: "2026-11-27T17:00:00Z" }),
    task({ id: "today-late", scheduledAt: "2026-11-30T07:00:00Z" }),
    task({ id: "today", status: "review", scheduledAt: "2026-11-30T17:00:00Z" }),
    task({ id: "tomorrow", status: "changes", scheduledAt: "2026-11-30T22:30:00Z" }),
    task({ id: "next-week", scheduledAt: "2026-12-08T17:00:00Z" }),
    task({ id: "idea", status: "idea" }),
  ];
  assert.equal(taskDay(tasks[4]), "2026-12-01", "00:30 in Kyiv belongs to the next day");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  const groups = agendaGroups(tasks, now);
  assert.deepEqual(
    groups.map((g) => [g.key, g.tasks.map((t) => t.id)]),
    [
      ["overdue", ["late"]],
      ["2026-11-30", ["today-late", "today"]],
      ["2026-12-01", ["tomorrow"]],
      ["2026-12-08", ["next-week"]],
      ["undated", ["idea"]],
    ],
  );
  assert.match(groups[1].label, /^Сьогодні · пн 30\.11$/);
  assert.match(groups[2].label, /^Завтра · вт 01\.12$/);
  assert.equal(dayLabel("2026-12-08", "2026-11-30"), "вт 08.12");
  assert.deepEqual(plannerSummary(tasks, now), {
    review: 1,
    changes: 1,
    overdue: 2,
    today: 2,
    week: 3,
  });
  assert.equal(isOverdue(tasks[1], now), false, "done is never overdue");
  assert.equal(matchesQuick(tasks[6], "today", now), false);
  assert.equal(matchesQuick(tasks[6], "", now), true);
  assert.deepEqual(agendaGroups([], now), []);
});

test("change descriptions, channel badges and AI export use Kyiv wall time", () => {
  assert.deepEqual(describeChanges({ status: "idea" }, { status: "idea" }), []);
  assert.deepEqual(
    describeChanges(
      { title: "A", kind: "post", platform: "IG", url: "", instructions: "" },
      { title: "B", kind: "dev", platform: "Сайт", url: "https://x.example", instructions: "do" },
    ),
    ["Назва: «B»", "Тип: Сайт / код", "Де: Сайт", "Оновлено інструкції", "Оновлено посилання"],
  );
  assert.deepEqual(
    describeChanges({ scheduledAt: "2026-12-01T08:00:00Z" }, { scheduledAt: "" }),
    ["Час: 01.12 10:00 → без дати"],
  );
  assert.equal(kyivLabel("not a date"), "not a date");
  assert.equal(kyivLabel(""), "");
  assert.equal(
    channelBadges({ youtube: "todo", instagram: "published", threads: "skipped" }),
    "IG ✓  Threads –  YT ○",
  );
  assert.equal(channelBadges(undefined), "");
  const text = taskInstructions(
    task({ scheduledAt: "2026-12-01T17:00:00Z", channels: { instagram: "scheduled" } }),
    [
      { taskId: "t", kind: "report", author: "claude", text: "Є в черзі", createdAt: "2026-11-30T10:05:00Z" },
      { taskId: "t", kind: "change", author: "", text: "Коротше", createdAt: "2026-11-30T11:00:00Z" },
    ],
  );
  assert.match(text, /Час \(Київ\): 2026-12-01 19:00/);
  assert.doesNotMatch(text, /17:00/);
  assert.match(text, /Канали: IG: у черзі/);
  assert.match(text, /30\.11 12:05 · Звіт · Claude\nЄ в черзі/);
  assert.match(text, /30\.11 13:00 · Правки\nКоротше/);
  assert.match(taskInstructions(task({}), []), /без дати[\s\S]*Посилання: немає/);
});
