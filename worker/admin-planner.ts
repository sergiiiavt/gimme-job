import {
  channelKeys,
  channelStates,
  describeChanges,
  entryAuthors,
  taskKinds,
  taskStatuses,
  type PlannerChannels,
  type PlannerTask,
} from "../app/admin/planner-model.ts";
const privateHeaders = {
  "cache-control": "private, no-store",
  "cdn-cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow, noarchive",
  vary: "Cookie",
  "x-content-type-options": "nosniff",
};
export function isAdminPath(path: string): boolean {
  try { path = decodeURIComponent(path); } catch { return false; }
  return (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/api/admin" ||
    path.startsWith("/api/admin/")
  );
}
export function adminResponse(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: privateHeaders });
}
class InvalidInput extends Error {}
const MAX_ASSETS = 12;
const TOO_MANY_ASSETS = "Максимум 12 скрінів на завдання.";
async function boundedBody(
  request: Request,
  limit: number,
): Promise<Uint8Array> {
  const reader = request.body?.getReader();
  if (!reader) throw new InvalidInput("Порожній запит.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new InvalidInput("Завеликий запит.");
    }
    chunks.push(value);
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}
function text(value: unknown, max: number, required = false): string {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  )
    throw new InvalidInput("Перевір поля завдання.");
  return value.trim();
}
export function validateTask(input: Record<string, unknown>) {
  if (
    !taskKinds.includes(input.kind as (typeof taskKinds)[number]) ||
    !taskStatuses.includes(input.status as (typeof taskStatuses)[number])
  )
    throw new InvalidInput("Невідомий тип або статус.");
  const scheduledAt = text(input.scheduledAt, 40);
  if (
    scheduledAt &&
    (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(
      scheduledAt,
    ) ||
      !Number.isFinite(Date.parse(scheduledAt)))
  )
    throw new InvalidInput("Некоректна дата.");
  const url = text(input.url, 2000);
  if (url && !isHttpUrl(url))
    throw new InvalidInput("Дозволені лише HTTP(S) посилання.");
  return {
    title: text(input.title, 200, true),
    kind: input.kind as PlannerTask["kind"],
    status: input.status as PlannerTask["status"],
    platform: text(input.platform, 80, true),
    scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : "",
    instructions: text(input.instructions, 20000),
    draft: text(input.draft, 20000),
    url,
    channels: validateChannels(input.channels),
  };
}
function isHttpUrl(value: string): boolean {
  try {
    return /^https?:$/.test(new URL(value).protocol);
  } catch {
    return false;
  }
}
function validateChannels(value: unknown): PlannerChannels {
  if (value === undefined || value === null) return {};
  if (typeof value !== "object" || Array.isArray(value))
    throw new InvalidInput("Некоректні канали.");
  const channels: PlannerChannels = {};
  for (const [key, state] of Object.entries(value)) {
    if (
      !channelKeys.includes(key as (typeof channelKeys)[number]) ||
      (state !== "" && !channelStates.includes(state as (typeof channelStates)[number]))
    )
      throw new InvalidInput("Некоректні канали.");
    if (state) channels[key as (typeof channelKeys)[number]] = state as (typeof channelStates)[number];
  }
  return channels;
}
export function imageMime(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v))
    return "image/png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return "image/jpeg";
  if (
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}
async function listPlanner(db: D1Database, userId: string) {
  const [tasks, entries, assets, events] = await Promise.all([
    db
      .prepare(
        "SELECT id,data,version,updated_at FROM admin_planner_tasks WHERE user_id = ? ORDER BY updated_at DESC",
      )
      .bind(userId)
      .all<{
        id: string;
        data: string;
        version: number;
        updated_at: string;
      }>(),
    db
      .prepare(
        "SELECT id,task_id AS taskId,kind,author,text,created_at AS createdAt FROM admin_planner_entries WHERE user_id = ? ORDER BY created_at",
      )
      .bind(userId)
      .all(),
    db
      .prepare(
        "SELECT id,task_id AS taskId,name,created_at AS createdAt FROM admin_planner_assets WHERE user_id = ? ORDER BY created_at",
      )
      .bind(userId)
      .all(),
    db
      .prepare(
        "SELECT id,task_id AS taskId,text,created_at AS createdAt FROM admin_planner_events WHERE user_id = ? ORDER BY created_at",
      )
      .bind(userId)
      .all(),
  ]);
  return adminResponse({
    tasks: tasks.results.map((t) => ({
      ...JSON.parse(t.data),
      id: t.id,
      version: t.version,
      updatedAt: t.updated_at,
    })),
    entries: entries.results,
    assets: assets.results,
    events: events.results,
  });
}
function insertEvent(db: D1Database, userId: string, taskId: string, text: string) {
  return db
    .prepare(
      "INSERT INTO admin_planner_events (id,task_id,user_id,text,created_at) VALUES (?,?,?,?,?)",
    )
    .bind(crypto.randomUUID(), taskId, userId, text, new Date().toISOString());
}
async function readAsset(db: D1Database, userId: string, id: string) {
  const asset = await db
    .prepare(
      "SELECT mime,data FROM admin_planner_assets WHERE id = ? AND user_id = ?",
    )
    .bind(id, userId)
    .first<{
      mime: string;
      data: string;
    }>();
  if (!asset) return adminResponse({ error: "Не знайдено." }, 404);
  return new Response(
    Uint8Array.from(atob(asset.data), (c) => c.charCodeAt(0)),
    {
      headers: {
        ...privateHeaders,
        "content-type": asset.mime,
        "content-security-policy": "default-src 'none'; sandbox",
        "content-disposition": "inline",
      },
    },
  );
}
async function deleteTask(db: D1Database, userId: string, id: string) {
  await db.batch([
    db
      .prepare(
        "DELETE FROM admin_planner_events WHERE task_id = ? AND user_id = ?",
      )
      .bind(id, userId),
    db
      .prepare(
        "DELETE FROM admin_planner_assets WHERE task_id = ? AND user_id = ?",
      )
      .bind(id, userId),
    db
      .prepare(
        "DELETE FROM admin_planner_entries WHERE task_id = ? AND user_id = ?",
      )
      .bind(id, userId),
    db
      .prepare("DELETE FROM admin_planner_tasks WHERE id = ? AND user_id = ?")
      .bind(id, userId),
  ]);
  return adminResponse({ ok: true });
}
async function uploadAsset(
  request: Request,
  db: D1Database,
  userId: string,
  id: string,
) {
  const count = await db
    .prepare(
      "SELECT COUNT(*) AS total FROM admin_planner_assets WHERE task_id = ? AND user_id = ?",
    )
    .bind(id, userId)
    .first<{
      total: number;
    }>();
  if ((count?.total ?? 0) >= MAX_ASSETS) throw new InvalidInput(TOO_MANY_ASSETS);
  const bytes = await boundedBody(request, 500000);
  const mime = imageMime(bytes);
  if (!mime) throw new InvalidInput("Потрібен PNG, JPEG або WebP до 500 КБ.");
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  // The limit is re-checked inside the INSERT so parallel uploads cannot exceed it.
  const inserted = await db
    .prepare(
      `INSERT INTO admin_planner_assets (id,task_id,user_id,name,mime,data,created_at)
       SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM admin_planner_assets WHERE task_id = ? AND user_id = ?) < ?`,
    )
    .bind(
      crypto.randomUUID(),
      id,
      userId,
      "Скрін",
      mime,
      btoa(binary),
      new Date().toISOString(),
      id,
      userId,
      MAX_ASSETS,
    )
    .run();
  if (!inserted.meta.changes) throw new InvalidInput(TOO_MANY_ASSETS);
  return adminResponse({ ok: true }, 201);
}
async function readJson(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new InvalidInput("Потрібен JSON.");
  const input = JSON.parse(
    new TextDecoder().decode(await boundedBody(request, 180000)),
  ) as Record<string, unknown>;
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new InvalidInput("Потрібен об’єкт.");
  return input;
}
async function addEntry(
  db: D1Database,
  userId: string,
  id: string,
  input: Record<string, unknown>,
) {
  if (input.kind !== "report" && input.kind !== "change")
    throw new InvalidInput("Невідомий тип запису.");
  const author = input.author ?? "";
  if (author !== "" && !entryAuthors.includes(author as (typeof entryAuthors)[number]))
    throw new InvalidInput("Невідомий автор запису.");
  await db
    .prepare(
      "INSERT INTO admin_planner_entries (id,task_id,user_id,kind,text,created_at,author) VALUES (?,?,?,?,?,?,?)",
    )
    .bind(
      crypto.randomUUID(),
      id,
      userId,
      input.kind,
      text(input.text, 20000, true),
      new Date().toISOString(),
      author,
    )
    .run();
  return adminResponse({ ok: true }, 201);
}
async function writeTask(
  request: Request,
  db: D1Database,
  userId: string,
  id: string | undefined,
  input: Record<string, unknown>,
) {
  const task = validateTask(input);
  const data = JSON.stringify(task);
  const now = new Date().toISOString();
  if (!id && request.method === "POST") {
    const taskId = crypto.randomUUID();
    await db.batch([
      db
        .prepare(
          "INSERT INTO admin_planner_tasks (id,user_id,data,version,updated_at) VALUES (?,?,?,1,?)",
        )
        .bind(taskId, userId, data, now),
      insertEvent(db, userId, taskId, "Створено"),
    ]);
    return adminResponse({ id: taskId }, 201);
  }
  if (id && request.method === "PUT" && Number.isInteger(input.version)) {
    const before = await db
      .prepare("SELECT data FROM admin_planner_tasks WHERE id = ? AND user_id = ?")
      .bind(id, userId)
      .first<{ data: string }>();
    const result = await db
      .prepare(
        "UPDATE admin_planner_tasks SET data = ?,version = version + 1,updated_at = ? WHERE id = ? AND user_id = ? AND version = ?",
      )
      .bind(data, now, id, userId, input.version)
      .run();
    if (result.meta.changes) {
      const changes = describeChanges(JSON.parse(before?.data ?? "{}"), task);
      if (changes.length) await insertEvent(db, userId, id, changes.join(" · ")).run();
    }
    return result.meta.changes
      ? adminResponse({ ok: true })
      : adminResponse(
          {
            error:
              "Завдання змінено в іншій вкладці. Онови дані перед збереженням.",
          },
          409,
        );
  }
  throw new InvalidInput("Некоректна версія або метод.");
}
async function routeTask(
  request: Request,
  db: D1Database,
  userId: string,
  id: string | undefined,
  url: URL,
) {
  if (id) {
    const task = await db
      .prepare(
        "SELECT id FROM admin_planner_tasks WHERE id = ? AND user_id = ?",
      )
      .bind(id, userId)
      .first();
    if (!task) return adminResponse({ error: "Не знайдено." }, 404);
    if (request.method === "DELETE") return deleteTask(db, userId, id);
    if (request.method === "POST" && url.searchParams.get("attachment") === "1")
      return uploadAsset(request, db, userId, id);
  }
  if (!["POST", "PUT"].includes(request.method))
    return adminResponse({ error: "Метод не підтримується." }, 405);
  const input = await readJson(request);
  if (id && request.method === "POST") return addEntry(db, userId, id, input);
  return writeTask(request, db, userId, id, input);
}
async function routePlanner(
  request: Request,
  db: D1Database,
  userId: string,
  resource: string,
  id: string | undefined,
  url: URL,
) {
  if (resource === "planner" && !id && request.method === "GET")
    return listPlanner(db, userId);
  if (resource === "assets" && id) {
    if (request.method === "GET") return readAsset(db, userId, id);
    if (request.method === "DELETE") {
      await db
        .prepare(
          "DELETE FROM admin_planner_assets WHERE id = ? AND user_id = ?",
        )
        .bind(id, userId)
        .run();
      return adminResponse({ ok: true });
    }
  }
  if (resource === "tasks") return routeTask(request, db, userId, id, url);
  return adminResponse({ error: "Не знайдено." }, 404);
}
export async function handleAdminPlanner(
  request: Request,
  db: D1Database,
  userId: string,
): Promise<Response> {
  const url = new URL(request.url);
  if (
    !["GET", "HEAD"].includes(request.method) &&
    (request.headers.get("origin") !== url.origin ||
      request.headers.get("sec-fetch-site") === "cross-site")
  )
    return adminResponse({ error: "Заборонений origin." }, 403);
  const parts = url.pathname.split("/").filter(Boolean).slice(2);
  const [resource, id] = parts;
  if (parts.length > 2 || (id && !/^[a-f0-9-]{36}$/.test(id)))
    return adminResponse({ error: "Не знайдено." }, 404);
  try {
    return await routePlanner(request, db, userId, resource, id, url);
  } catch (error) {
    if (error instanceof InvalidInput || error instanceof SyntaxError)
      return adminResponse(
        {
          error:
            error instanceof InvalidInput
              ? error.message
              : "Некоректний запит.",
        },
        400,
      );
    console.error("Private planner storage failure");
    return adminResponse(
      { error: "Не вдалося зберегти дані. Спробуй ще раз." },
      503,
    );
  }
}
