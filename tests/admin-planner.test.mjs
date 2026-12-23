import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  handleAdminPlanner,
  imageMime,
  isAdminPath,
  validateTask,
} from "../worker/admin-planner.ts";
import { createMultiUserBoundary } from "../worker/multi-user-boundary.ts";
import { sha256Base64Url } from "../app/auth/google-oauth.ts";
import {
  kyivDateTime,
  scheduledIso,
  moveTaskDate,
  taskInstructions,
} from "../app/admin/planner-model.ts";
function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(
    `PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY,google_sub TEXT,email TEXT,name TEXT,picture_url TEXT); INSERT INTO users(id) VALUES('owner'),('other'); CREATE TABLE user_sessions(token_hash TEXT,user_id TEXT,expires_at TEXT); CREATE TABLE legacy_workspace_claims(id INTEGER,user_id TEXT); INSERT INTO legacy_workspace_claims VALUES(1,'owner');`,
  );
  for (const migration of [
    "0022_private_social_planner.sql",
    "0023_planner_history.sql",
    "0024_social_feed.sql",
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
            meta: {
              changes: Number(sqlite.prepare(sql).run(...params).changes),
            },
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
const task = {
  title: "Post <script>",
  kind: "post",
  platform: "Threads",
  status: "planned",
  scheduledAt: "2026-12-01T08:00:00Z",
  instructions: "Draft only",
  draft: "Hello",
  url: "https://example.com",
};
function request(path, method = "GET", body, headers = {}) {
  return new Request("https://gimme-job.com/api/admin/" + path, {
    method,
    headers: {
      origin: "https://gimme-job.com",
      "content-type": "application/json",
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
test("planner stores private tasks, append-only reports, screenshots, versions and deletion", async () => {
  const { db } = database();
  const call = (...args) => handleAdminPlanner(request(...args), db, "owner");
  const created = await call("tasks", "POST", task);
  assert.equal(created.status, 201);
  const { id } = await created.json();
  assert.equal(
    (await call("planner")).headers.get("cache-control"),
    "private, no-store",
  );
  let data = await (await call("planner")).json();
  assert.equal(data.tasks[0].title, task.title);
  assert.deepEqual(
    (await (await handleAdminPlanner(request("planner"), db, "other")).json())
      .tasks,
    [],
  );
  assert.equal(
    (
      await handleAdminPlanner(
        request("tasks/" + id, "PUT", { ...task, version: 1 }),
        db,
        "other",
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await call("tasks/" + id, "PUT", {
        ...task,
        title: "Changed",
        version: 1,
      })
    ).status,
    200,
  );
  assert.equal(
    (await call("tasks/" + id, "PUT", { ...task, version: 1 })).status,
    409,
  );
  assert.equal(
    (
      await call("tasks/" + id, "POST", {
        kind: "report",
        text: "Done with evidence",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await call("tasks/" + id, "POST", {
        kind: "change",
        text: "Revise headline",
      })
    ).status,
    201,
  );
  assert.equal(
    (await call("tasks/" + id, "POST", { kind: "bad", text: "x" })).status,
    400,
  );
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
  assert.equal(
    (
      await handleAdminPlanner(
        new Request(
          "https://gimme-job.com/api/admin/tasks/" + id + "?attachment=1",
          {
            method: "POST",
            headers: { origin: "https://gimme-job.com" },
            body: png,
          },
        ),
        db,
        "owner",
      )
    ).status,
    201,
  );
  data = await (await call("planner")).json();
  assert.equal(data.entries.length, 2);
  assert.equal(data.assets.length, 1);
  const asset = data.assets[0].id;
  const image = await call("assets/" + asset);
  assert.equal(image.headers.get("content-type"), "image/png");
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()), png);
  assert.equal(
    (await handleAdminPlanner(request("assets/" + asset), db, "other")).status,
    404,
  );
  assert.equal((await call("assets/" + asset, "DELETE")).status, 200);
  assert.equal((await call("assets/" + asset)).status, 404);
  assert.equal((await call("tasks/" + id, "DELETE")).status, 200);
  data = await (await call("planner")).json();
  assert.deepEqual(data, { tasks: [], entries: [], assets: [], events: [] });
});
test("planner rejects CSRF, invalid input, large bodies and unsafe uploads", async () => {
  const { db } = database();
  const call = (...args) => handleAdminPlanner(request(...args), db, "owner");
  for (const origin of ["https://evil.example", "null", ""])
    assert.equal((await call("tasks", "POST", task, { origin })).status, 403);
  assert.equal(
    (await call("tasks", "POST", task, { "sec-fetch-site": "cross-site" }))
      .status,
    403,
  );
  for (const patch of [
    { title: "" },
    { title: "a".repeat(201) },
    { kind: "execute" },
    { status: "invalid" },
    { scheduledAt: "bad" },
    { url: "javascript:alert(1)" },
    { instructions: 5 },
    { url: "invalid" },
  ])
    assert.equal(
      (await call("tasks", "POST", { ...task, ...patch })).status,
      400,
    );
  assert.equal(
    (await call("tasks", "POST", { ...task, draft: "a".repeat(190000) }))
      .status,
    400,
  );
  assert.equal((await call("tasks", "POST", [])).status, 400);
  assert.equal(
    (await call("tasks", "POST", task, { "content-type": "text/plain" }))
      .status,
    400,
  );
  assert.equal((await call("unknown")).status, 404);
  assert.equal((await call("tasks/nope")).status, 404);
  assert.equal((await call("tasks", "PATCH")).status, 405);
  const { id } = await (await call("tasks", "POST", task)).json();
  for (const body of ['<svg onload="alert(1)"/>', "x".repeat(500001)])
    assert.equal(
      (
        await handleAdminPlanner(
          new Request(
            "https://gimme-job.com/api/admin/tasks/" + id + "?attachment=1",
            {
              method: "POST",
              headers: { origin: "https://gimme-job.com" },
              body,
            },
          ),
          db,
          "owner",
        )
      ).status,
      400,
    );
  for (let i = 0; i < 12; i++)
    await db
      .prepare("INSERT INTO admin_planner_assets VALUES(?,?,?,?,?,?,?)")
      .bind(
        crypto.randomUUID(),
        id,
        "owner",
        "x",
        "image/png",
        "",
        new Date().toISOString(),
      )
      .run();
  assert.equal(
    (
      await handleAdminPlanner(
        new Request(
          "https://gimme-job.com/api/admin/tasks/" + id + "?attachment=1",
          {
            method: "POST",
            headers: { origin: "https://gimme-job.com" },
            body: "x",
          },
        ),
        db,
        "owner",
      )
    ).status,
    400,
  );
  assert.equal((await call("tasks/" + id, "PUT", task)).status, 400);
  assert.equal(
    (await call("tasks/" + id, "POST", { kind: "report", text: "" })).status,
    400,
  );
  assert.equal((await call("tasks/" + id + "/extra")).status, 404);
  assert.equal(
    (
      await handleAdminPlanner(
        request("planner"),
        {
          prepare() {
            throw new Error("database secret");
          },
        },
        "owner",
      )
    ).status,
    503,
  );
});
test("admin boundary uses only server session and immutable owner claim, including all nested paths", async () => {
  const { db, sqlite } = database();
  const calls = [];
  const boundary = createMultiUserBoundary({
    async fetch(req) {
      calls.push(req);
      return new Response("owner shell");
    },
  });
  for (const user of ["owner", "other"])
    await db
      .prepare("INSERT INTO user_sessions VALUES(?,?,?)")
      .bind(
        await sha256Base64Url(user),
        user,
        new Date(Date.now() + 60000).toISOString(),
      )
      .run();
  const env = { MULTI_USER_ENABLED: "true", DB: db };
  for (const path of [
    "/admin",
    "/admin/",
    "/admin/anything",
    "/%61dmin",
    "/admin%2Fanything",
    "/api/admin/planner",
    "/api/admin/assets/00000000-0000-0000-0000-000000000000",
  ]) {
    for (const cookie of ["", "gimmejob_user_session=other"]) {
      const denied = await boundary.fetch(
        new Request("https://gimme-job.com" + path, {
          headers: {
            cookie,
            "x-gimmejob-resume-owner": "1",
            "x-gimmejob-user-id": "owner",
            "x-gimmejob-authenticated": "1",
            authorization: "Basic abc",
          },
        }),
        env,
        {},
      );
      assert.equal(denied.status, 404);
      assert.match(denied.headers.get("cache-control"), /no-store/);
    }
    assert.equal(
      (
        await boundary.fetch(
          new Request("https://gimme-job.com" + path),
          { ...env, MULTI_USER_ENABLED: "false" },
          {},
        )
      ).status,
      404,
    );
  }
  assert.equal(calls.length, 0);
  const owner = new Request("https://gimme-job.com/admin", {
    headers: { cookie: "gimmejob_user_session=owner" },
  });
  const allowed = await boundary.fetch(owner, env, {});
  assert.equal(allowed.status, 200);
  assert.match(allowed.headers.get("x-robots-tag"), /noindex/);
  assert.equal(calls[0].headers.get("x-gimmejob-resume-owner"), "1");
  const list = await boundary.fetch(
    new Request("https://gimme-job.com/api/admin/planner", {
      headers: { cookie: "gimmejob_user_session=owner" },
    }),
    env,
    {},
  );
  assert.equal(list.status, 200);
  sqlite.exec("DELETE FROM legacy_workspace_claims");
  assert.equal((await boundary.fetch(owner, env, {})).status, 404);
  assert.equal(isAdminPath("/administrator"), false);
  assert.equal(isAdminPath("/%zz"), false);
  assert.equal(isAdminPath("/api/administer"), false);
});
test("Kyiv scheduling preserves wall time across daylight saving; export retains instructions and reports", () => {
  assert.equal(kyivDateTime("2026-12-01T08:00:00Z"), "2026-12-01T10:00");
  assert.equal(scheduledIso("2026-07-01T10:00"), "2026-07-01T07:00:00.000Z");
  assert.equal(scheduledIso(""), "");
  assert.equal(kyivDateTime(""), "");
  assert.equal(
    moveTaskDate("2026-12-01T08:00:00Z", "2026-07-01"),
    "2026-07-01T07:00:00.000Z",
  );
  assert.equal(moveTaskDate("", "2026-12-01"), "2026-12-01T08:00:00.000Z");
  assert.throws(() => scheduledIso("2026-03-29T03:30"));
  assert.match(
    taskInstructions({ ...task, id: "a" }, [
      { taskId: "a", kind: "report", text: "Evidence", createdAt: "now" },
    ]),
    /Evidence/,
  );
  assert.match(
    taskInstructions({ ...task, id: "a", scheduledAt: "", url: "" }, [
      { taskId: "a", kind: "change", text: "Fix", createdAt: "now" },
      { taskId: "b", text: "SECRET" },
    ]),
    /Fix/,
  );
  assert.equal(imageMime(new Uint8Array(2)), null);
  assert.equal(
    imageMime(Uint8Array.from([255, 216, 255, ...new Array(9).fill(0)])),
    "image/jpeg",
  );
  assert.equal(
    imageMime(new TextEncoder().encode("RIFF0000WEBP")),
    "image/webp",
  );
  assert.equal(imageMime(new Uint8Array(12)), null);
  assert.equal(validateTask({ ...task, scheduledAt: "" }).scheduledAt, "");
});
test("a dated task loaded from the planner can be saved back unchanged", async () => {
  const { db } = database();
  const call = (...args) => handleAdminPlanner(request(...args), db, "owner");
  await call("tasks", "POST", task);
  const [stored] = (await (await call("planner")).json()).tasks;
  assert.equal(stored.scheduledAt, "2026-12-01T08:00:00.000Z");
  const saved = await call("tasks/" + stored.id, "PUT", { ...stored, status: "done" });
  assert.equal(saved.status, 200, JSON.stringify(await saved.clone().json()));
  assert.throws(() => validateTask({ ...task, scheduledAt: "2026-12-01T08:00:00.0000Z" }), /дата/);
});
test("deployed Worker artifact preserves owner-only admin HTML and APIs", async () => {
  const { registerHooks } = await import("node:module");
  globalThis.__adminPlannerCloudflareEnv = {};
  const moduleUrl = `data:text/javascript,${encodeURIComponent("export const env = globalThis.__adminPlannerCloudflareEnv;")}`;
  registerHooks({
    resolve(specifier, context, next) {
      return specifier === "cloudflare:workers"
        ? { shortCircuit: true, url: moduleUrl }
        : next(specifier, context);
    },
  });
  const { default: worker } = await import("../dist/server/index.js");
  const { db } = database();
  await db
    .prepare("INSERT INTO user_sessions VALUES(?,?,?)")
    .bind(
      await sha256Base64Url("owner"),
      "owner",
      new Date(Date.now() + 60000).toISOString(),
    )
    .run();
  const env = {
    MULTI_USER_ENABLED: "true",
    DB: db,
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  };
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  for (const path of ["/admin", "/api/admin/planner", "/api/admin/social"])
    assert.equal(
      (
        await worker.fetch(
          new Request("https://gimmejob.example" + path, {
            headers: { "x-gimmejob-resume-owner": "1" },
          }),
          env,
          ctx,
        )
      ).status,
      404,
    );
  const response = await worker.fetch(
    new Request("https://gimmejob.example/admin", {
      headers: { cookie: "gimmejob_user_session=owner" },
    }),
    env,
    ctx,
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.match(await response.text(), /Соцмережі й задачі/);
  const tasksTab = await worker.fetch(
    new Request("https://gimmejob.example/admin?tab=tasks", {
      headers: { cookie: "gimmejob_user_session=owner" },
    }),
    env,
    ctx,
  );
  assert.equal(tasksTab.status, 200);
  assert.match(await tasksTab.text(), /aria-pressed="true"[^>]*>Задачі/);
  const social = await worker.fetch(
    new Request("https://gimmejob.example/api/admin/social", {
      headers: { cookie: "gimmejob_user_session=owner" },
    }),
    env,
    ctx,
  );
  assert.equal(social.status, 200);
  assert.deepEqual((await social.json()).posts, []);
  const list = await worker.fetch(
    new Request("https://gimmejob.example/api/admin/planner", {
      headers: { cookie: "gimmejob_user_session=owner" },
    }),
    env,
    ctx,
  );
  assert.equal(list.status, 200);
  assert.deepEqual(await list.json(), {
    tasks: [],
    entries: [],
    assets: [],
    events: [],
  });
});
