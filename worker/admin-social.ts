import {
  settingKeys,
  SocialInputError,
  validatePost,
  type SettingKey,
  type SocialChannel,
} from "../app/admin/social-model.ts";
import { collectSocial, type FetchLike } from "./social-collector.ts";
import { storeMetrics } from "./social-store.ts";

const privateHeaders = {
  "cache-control": "private, no-store",
  "cdn-cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow, noarchive",
  vary: "Cookie",
  "x-content-type-options": "nosniff",
};
const MAX_MEDIA = 12;
const MAX_IMAGE = 600000;
const ID = /^[a-f0-9-]{36}$/;

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: privateHeaders });
}
async function body(request: Request, limit: number): Promise<Uint8Array> {
  const reader = request.body?.getReader();
  if (!reader) throw new SocialInputError("Порожній запит.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new SocialInputError("Завеликий запит.");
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
async function readJson(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new SocialInputError("Потрібен JSON.");
  const input = JSON.parse(new TextDecoder().decode(await body(request, 200000)));
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new SocialInputError("Потрібен об’єкт.");
  return input as Record<string, unknown>;
}
export function socialImageMime(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return "image/png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

async function listSocial(db: D1Database, userId: string) {
  const query = (sql: string) => db.prepare(sql).bind(userId).all<Record<string, unknown>>();
  const [posts, media, metrics, comments, settings] = await Promise.all([
    query("SELECT id,day,data,version,updated_at FROM admin_social_posts WHERE user_id = ? ORDER BY day"),
    query("SELECT id,post_id AS postId,channel,position FROM admin_social_media WHERE user_id = ? ORDER BY position"),
    query("SELECT post_id AS postId,channel,data,source,fetched_at AS fetchedAt FROM admin_social_metrics WHERE user_id = ?"),
    query(
      "SELECT id,post_id AS postId,channel,author,text,posted_at AS postedAt FROM admin_social_comments WHERE user_id = ? ORDER BY posted_at DESC",
    ),
    query("SELECT key,value,updated_at AS updatedAt FROM admin_social_settings WHERE user_id = ?"),
  ]);
  return json({
    posts: posts.results.map((p) => ({
      ...JSON.parse(String(p.data)),
      id: p.id,
      day: p.day,
      version: p.version,
      updatedAt: p.updated_at,
    })),
    media: media.results,
    metrics: metrics.results.map(({ data, ...m }) => ({ ...JSON.parse(String(data)), ...m })),
    comments: comments.results,
    settings: settingsStatus(settings.results),
  });
}
/** Secrets never leave the Worker: the page learns only whether each one is set and how collection went. */
export function settingsStatus(rows: Record<string, unknown>[]) {
  const byKey = new Map(rows.map((r) => [String(r.key), r]));
  const parsed = (key: string) => {
    try {
      return JSON.parse(String(byKey.get(key)?.value ?? "null"));
    } catch {
      return null;
    }
  };
  const keys = Object.fromEntries(
    settingKeys.map((key) => [key, { set: Boolean(byKey.get(key)?.value), updatedAt: String(byKey.get(key)?.updatedAt ?? "") }]),
  ) as Record<SettingKey, { set: boolean; updatedAt: string }>;
  const channels: SocialChannel[] = ["instagram", "threads", "youtube"];
  const status = Object.fromEntries(channels.map((c) => [c, parsed(`status_${c}`)])) as Record<
    SocialChannel,
    { ok: boolean; at: string; error?: string } | null
  >;
  return { keys, status };
}

async function ownedPost(db: D1Database, userId: string, id: string) {
  return db
    .prepare("SELECT id,data,day FROM admin_social_posts WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .first<{ id: string; data: string; day: string }>();
}
async function writePost(request: Request, db: D1Database, userId: string, id?: string) {
  const input = await readJson(request);
  const { day, ...rest } = validatePost(input);
  const data = JSON.stringify(rest);
  const now = new Date().toISOString();
  if (!id) {
    const postId = crypto.randomUUID();
    await db
      .prepare("INSERT INTO admin_social_posts (id,user_id,day,data,version,updated_at) VALUES (?,?,?,?,1,?)")
      .bind(postId, userId, day, data, now)
      .run();
    return json({ id: postId }, 201);
  }
  if (!Number.isInteger(input.version)) throw new SocialInputError("Потрібна версія поста.");
  const result = await db
    .prepare(
      "UPDATE admin_social_posts SET day = ?,data = ?,version = version + 1,updated_at = ? WHERE id = ? AND user_id = ? AND version = ?",
    )
    .bind(day, data, now, id, userId, input.version)
    .run();
  return result.meta.changes
    ? json({ ok: true })
    : json({ error: "Пост змінено в іншій вкладці. Онови сторінку." }, 409);
}
async function uploadMedia(request: Request, db: D1Database, userId: string, postId: string, url: URL) {
  const channel = url.searchParams.get("channel") ?? "";
  if (channel && !["instagram", "threads", "youtube"].includes(channel))
    throw new SocialInputError("Невідома мережа.");
  const position = Number(url.searchParams.get("position") ?? "0");
  if (!Number.isInteger(position) || position < 0 || position > 99)
    throw new SocialInputError("Некоректна позиція.");
  const bytes = await body(request, MAX_IMAGE);
  const mime = socialImageMime(bytes);
  if (!mime) throw new SocialInputError("Потрібен PNG, JPEG або WebP до 600 КБ.");
  const id = crypto.randomUUID();
  // The limit is re-checked inside the INSERT so parallel uploads cannot exceed it.
  const inserted = await db
    .prepare(
      `INSERT INTO admin_social_media (id,post_id,user_id,channel,position,mime,data,created_at)
       SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM admin_social_media WHERE post_id = ? AND user_id = ?) < ?`,
    )
    .bind(id, postId, userId, channel, position, mime, toBase64(bytes), new Date().toISOString(), postId, userId, MAX_MEDIA)
    .run();
  if (!inserted.meta.changes) throw new SocialInputError("Максимум 12 зображень на пост.");
  return json({ id }, 201);
}
async function readMedia(db: D1Database, userId: string, id: string) {
  const media = await db
    .prepare("SELECT mime,data FROM admin_social_media WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .first<{ mime: string; data: string }>();
  if (!media) return json({ error: "Не знайдено." }, 404);
  return new Response(Uint8Array.from(atob(media.data), (c) => c.charCodeAt(0)), {
    headers: {
      ...privateHeaders,
      "content-type": media.mime,
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
    },
  });
}
async function writeSetting(request: Request, db: D1Database, userId: string) {
  const input = await readJson(request);
  if (!settingKeys.includes(input.key as SettingKey)) throw new SocialInputError("Невідомий ключ.");
  if (typeof input.value !== "string" || input.value.length > 2000 || /\s/.test(input.value))
    throw new SocialInputError("Некоректне значення.");
  if (!input.value) {
    await db.prepare("DELETE FROM admin_social_settings WHERE user_id = ? AND key = ?").bind(userId, input.key).run();
    return json({ ok: true });
  }
  await db
    .prepare(
      `INSERT INTO admin_social_settings (user_id,key,value,updated_at) VALUES (?,?,?,?)
       ON CONFLICT(user_id,key) DO UPDATE SET value = excluded.value,updated_at = excluded.updated_at`,
    )
    .bind(userId, input.key, input.value, new Date().toISOString())
    .run();
  return json({ ok: true });
}

async function routePost(request: Request, db: D1Database, userId: string, parts: string[], url: URL) {
  const [, id, sub] = parts;
  if (!id) {
    if (request.method === "POST") return writePost(request, db, userId);
    return json({ error: "Метод не підтримується." }, 405);
  }
  if (!(await ownedPost(db, userId, id))) return json({ error: "Не знайдено." }, 404);
  if (!sub && request.method === "PUT") return writePost(request, db, userId, id);
  if (!sub && request.method === "DELETE") {
    await db.prepare("DELETE FROM admin_social_posts WHERE id = ? AND user_id = ?").bind(id, userId).run();
    return json({ ok: true });
  }
  if (sub === "media" && request.method === "POST") return uploadMedia(request, db, userId, id, url);
  if (sub === "metrics" && request.method === "PUT") {
    await storeMetrics(db, userId, id, await readJson(request), "manual");
    return json({ ok: true });
  }
  return json({ error: "Метод не підтримується." }, 405);
}
async function route(
  request: Request,
  db: D1Database,
  userId: string,
  parts: string[],
  url: URL,
  fetcher: FetchLike,
) {
  const [resource, id] = parts;
  if (!resource && request.method === "GET") return listSocial(db, userId);
  if (resource === "posts") return routePost(request, db, userId, parts, url);
  if (resource === "media" && id) {
    if (request.method === "GET") return readMedia(db, userId, id);
    if (request.method === "DELETE") {
      await db.prepare("DELETE FROM admin_social_media WHERE id = ? AND user_id = ?").bind(id, userId).run();
      return json({ ok: true });
    }
  }
  if (resource === "settings" && request.method === "PUT") return writeSetting(request, db, userId);
  if (resource === "collect" && request.method === "POST")
    return json(await collectSocial(db, userId, { fetch: fetcher, now: new Date() }));
  return json({ error: "Не знайдено." }, 404);
}

export function isAdminSocialPath(path: string): boolean {
  return path === "/api/admin/social" || path.startsWith("/api/admin/social/");
}

/** Owner-only social feed API under /api/admin/social; the caller has already checked ownership. */
export async function handleAdminSocial(
  request: Request,
  db: D1Database,
  userId: string,
  fetcher: FetchLike = (input, init) => fetch(input, init),
): Promise<Response> {
  const url = new URL(request.url);
  if (
    !["GET", "HEAD"].includes(request.method) &&
    (request.headers.get("origin") !== url.origin || request.headers.get("sec-fetch-site") === "cross-site")
  )
    return json({ error: "Заборонений origin." }, 403);
  const parts = url.pathname.split("/").filter(Boolean).slice(3);
  if (parts.length > 3 || parts.slice(1, 2).some((id) => id && !ID.test(id)))
    return json({ error: "Не знайдено." }, 404);
  try {
    return await route(request, db, userId, parts, url, fetcher);
  } catch (error) {
    if (error instanceof SocialInputError || error instanceof SyntaxError)
      return json({ error: error instanceof SocialInputError ? error.message : "Некоректний запит." }, 400);
    console.error("Private social feed storage failure");
    return json({ error: "Не вдалося зберегти дані. Спробуй ще раз." }, 503);
  }
}
