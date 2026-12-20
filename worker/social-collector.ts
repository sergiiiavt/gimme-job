import {
  kyivDay,
  OWN_HANDLE,
  YOUTUBE_CHANNEL_ID,
  youtubeVideoId,
  type SocialChannel,
} from "../app/admin/social-model.ts";
import { addDays } from "../app/admin/planner-model.ts";
import { storeMetrics } from "./social-store.ts";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
type Options = { fetch: FetchLike; now: Date };
type PostRow = { id: string; day: string; data: string; fetchedAt: string };
type Found = { externalId: string; permalink: string; timestamp: string };
type Report = Record<string, unknown>;
type Collected = Report & { commentList: Report[] };

const THREADS = "https://graph.threads.net/v1.0";
const INSTAGRAM = "https://graph.instagram.com/v23.0";
const YOUTUBE = "https://www.googleapis.com/youtube/v3";
/** Posts refreshed per run: keeps one invocation well under the Workers subrequest limit. */
const BATCH = 6;
const WINDOW_DAYS = 30;
const REFRESH_AFTER_MS = 7 * 86400000;

async function getJson(fetcher: FetchLike, url: string): Promise<Record<string, unknown>> {
  const response = await fetcher(url, { headers: { accept: "application/json" } });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const error = data.error as { message?: string } | undefined;
    throw new Error(`HTTP ${response.status}${error?.message ? `: ${error.message}` : ""}`);
  }
  return data;
}
function list(data: Record<string, unknown>, key = "data"): Record<string, unknown>[] {
  return Array.isArray(data[key]) ? (data[key] as Record<string, unknown>[]) : [];
}
function count(value: unknown): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined;
}
/** Graph insights come as [{name, values:[{value}]}] or [{name, total_value:{value}}]. */
export function insightValues(data: Record<string, unknown>): Record<string, number> {
  const values: Record<string, number> = {};
  for (const item of list(data)) {
    const raw = (item.total_value as { value?: unknown } | undefined)?.value ?? (item.values as { value?: unknown }[] | undefined)?.[0]?.value;
    const n = count(raw);
    if (typeof item.name === "string" && n !== undefined) values[item.name] = n;
  }
  return values;
}
/** Picks the network item for a post: its saved link first, otherwise the item published that Kyiv day. */
export function matchItem(items: Found[], day: string, permalink: string): Found | undefined {
  const clean = (url: string) => url.replace(/[?#].*$/, "").replace(/\/$/, "");
  if (permalink) {
    const exact = items.find((i) => clean(i.permalink) === clean(permalink));
    if (exact) return exact;
  }
  return items.find((i) => i.timestamp && kyivDay(i.timestamp) === day);
}
function savedLink(post: PostRow, channel: SocialChannel): string {
  const data = JSON.parse(post.data) as { channels?: Record<string, { url?: string }> };
  return data.channels?.[channel]?.url ?? "";
}

async function threadsReports(fetcher: FetchLike, token: string, posts: PostRow[]) {
  const auth = `access_token=${encodeURIComponent(token)}`;
  const feed = await getJson(fetcher, `${THREADS}/me/threads?fields=id,permalink,timestamp&limit=100&${auth}`);
  const items = list(feed).map((i) => ({ externalId: String(i.id), permalink: String(i.permalink ?? ""), timestamp: String(i.timestamp ?? "") }));
  const reports = new Map<string, Collected>();
  for (const post of posts) {
    const item = matchItem(items, post.day, savedLink(post, "threads"));
    if (!item) continue;
    const insights = insightValues(
      await getJson(fetcher, `${THREADS}/${item.externalId}/insights?metric=views,likes,replies,reposts,quotes,shares&${auth}`),
    );
    const replies = await getJson(fetcher, `${THREADS}/${item.externalId}/replies?fields=id,text,username,timestamp&${auth}`);
    reports.set(post.id, {
      channel: "threads",
      permalink: item.permalink,
      views: insights.views,
      likes: insights.likes,
      comments: insights.replies,
      reposts: (insights.reposts ?? 0) + (insights.quotes ?? 0),
      shares: insights.shares,
      commentList: list(replies)
        .filter((r) => r.username !== OWN_HANDLE && typeof r.text === "string" && r.text)
        .map((r) => ({ id: String(r.id), author: String(r.username ?? ""), text: String(r.text), postedAt: String(r.timestamp ?? "") })),
    });
  }
  return reports;
}
async function instagramReports(fetcher: FetchLike, token: string, posts: PostRow[]) {
  const auth = `access_token=${encodeURIComponent(token)}`;
  const feed = await getJson(fetcher, `${INSTAGRAM}/me/media?fields=id,permalink,timestamp,like_count,comments_count&limit=100&${auth}`);
  const raw = list(feed);
  const items = raw.map((i) => ({ externalId: String(i.id), permalink: String(i.permalink ?? ""), timestamp: String(i.timestamp ?? "") }));
  const reports = new Map<string, Collected>();
  for (const post of posts) {
    const item = matchItem(items, post.day, savedLink(post, "instagram"));
    if (!item) continue;
    const media = raw.find((i) => String(i.id) === item.externalId) ?? {};
    let insights: Record<string, number> = {};
    try {
      insights = insightValues(await getJson(fetcher, `${INSTAGRAM}/${item.externalId}/insights?metric=views,likes,comments,shares,saved&${auth}`));
    } catch {
      // Insights can be unavailable for fresh or album media; the public counts below still apply.
    }
    const comments = await getJson(fetcher, `${INSTAGRAM}/${item.externalId}/comments?fields=id,text,username,timestamp&${auth}`);
    reports.set(post.id, {
      channel: "instagram",
      permalink: item.permalink,
      views: insights.views,
      likes: insights.likes ?? count(media.like_count),
      comments: insights.comments ?? count(media.comments_count),
      shares: insights.shares,
      saves: insights.saved,
      commentList: list(comments)
        .filter((c) => c.username !== OWN_HANDLE && typeof c.text === "string" && c.text)
        .map((c) => ({ id: String(c.id), author: String(c.username ?? ""), text: String(c.text), postedAt: String(c.timestamp ?? "") })),
    });
  }
  return reports;
}
async function youtubeReports(fetcher: FetchLike, key: string, posts: PostRow[]) {
  const auth = `key=${encodeURIComponent(key)}`;
  const uploads = `UU${YOUTUBE_CHANNEL_ID.slice(2)}`;
  const feed = await getJson(fetcher, `${YOUTUBE}/playlistItems?part=contentDetails&maxResults=50&playlistId=${uploads}&${auth}`);
  const items = list(feed, "items").map((i) => {
    const details = (i.contentDetails ?? {}) as Record<string, unknown>;
    const id = String(details.videoId ?? "");
    return { externalId: id, permalink: `https://www.youtube.com/shorts/${id}`, timestamp: String(details.videoPublishedAt ?? "") };
  });
  const matched = new Map<string, Found>();
  for (const post of posts) {
    const link = savedLink(post, "youtube");
    const byLink = youtubeVideoId(link);
    const item = byLink ? { externalId: byLink, permalink: link, timestamp: "" } : matchItem(items, post.day, "");
    if (item) matched.set(post.id, item);
  }
  const reports = new Map<string, Collected>();
  if (!matched.size) return reports;
  const ids = [...new Set([...matched.values()].map((m) => m.externalId))].join(",");
  const stats = list(await getJson(fetcher, `${YOUTUBE}/videos?part=statistics&id=${ids}&${auth}`), "items");
  for (const [postId, item] of matched) {
    const s = (stats.find((v) => v.id === item.externalId)?.statistics ?? {}) as Record<string, unknown>;
    let threads: Record<string, unknown>[] = [];
    if (count(s.commentCount)) {
      threads = list(
        await getJson(fetcher, `${YOUTUBE}/commentThreads?part=snippet&maxResults=20&order=time&videoId=${item.externalId}&${auth}`),
        "items",
      );
    }
    reports.set(postId, {
      channel: "youtube",
      permalink: item.permalink,
      views: count(s.viewCount),
      likes: count(s.likeCount),
      comments: count(s.commentCount),
      commentList: threads.map((t) => {
        const top = ((t.snippet as Record<string, unknown>)?.topLevelComment ?? {}) as Record<string, unknown>;
        const snippet = (top.snippet ?? {}) as Record<string, unknown>;
        return {
          id: String(t.id),
          author: String(snippet.authorDisplayName ?? ""),
          text: String(snippet.textOriginal ?? snippet.textDisplay ?? ""),
          postedAt: String(snippet.publishedAt ?? ""),
        };
      }),
    });
  }
  return reports;
}

/** Drops metrics a network did not return, so validation sees only real numbers. */
export function metricsInput(report: Collected): Record<string, unknown> {
  return Object.fromEntries(Object.entries(report).filter(([, v]) => v !== undefined));
}

async function setting(db: D1Database, userId: string, key: string) {
  return db
    .prepare("SELECT value,updated_at AS updatedAt FROM admin_social_settings WHERE user_id = ? AND key = ?")
    .bind(userId, key)
    .first<{ value: string; updatedAt: string }>();
}
async function putSetting(db: D1Database, userId: string, key: string, value: string) {
  await db
    .prepare(
      `INSERT INTO admin_social_settings (user_id,key,value,updated_at) VALUES (?,?,?,?)
       ON CONFLICT(user_id,key) DO UPDATE SET value = excluded.value,updated_at = excluded.updated_at`,
    )
    .bind(userId, key, value, new Date().toISOString())
    .run();
}
/** Long-lived Meta tokens last 60 days; refreshing weekly keeps them alive without the owner. */
async function freshToken(db: D1Database, userId: string, key: string, refreshUrl: string, options: Options) {
  const stored = await setting(db, userId, key);
  if (!stored?.value) return "";
  if (options.now.getTime() - Date.parse(stored.updatedAt) < REFRESH_AFTER_MS) return stored.value;
  try {
    const data = await getJson(options.fetch, `${refreshUrl}&access_token=${encodeURIComponent(stored.value)}`);
    if (typeof data.access_token === "string" && data.access_token) {
      await putSetting(db, userId, key, data.access_token);
      return data.access_token;
    }
  } catch {
    // A failed refresh leaves the current token in place; the run itself reports real failures.
  }
  return stored.value;
}

export type CollectResult = Record<SocialChannel, { ok: boolean; posts: number; error?: string } | { skipped: true }>;

/**
 * Refreshes numbers and comments for the published posts that were updated longest ago.
 * Networks without a configured token are skipped.
 */
export async function collectSocial(
  db: D1Database,
  userId: string,
  options: Options,
  store?: (postId: string, input: Record<string, unknown>) => Promise<void>,
): Promise<CollectResult> {
  const today = kyivDay(options.now.toISOString());
  const rows = await db
    .prepare(
      `SELECT p.id,p.day,p.data,COALESCE(MIN(m.fetched_at),'') AS fetchedAt FROM admin_social_posts p
       LEFT JOIN admin_social_metrics m ON m.post_id = p.id AND m.source = 'api'
       WHERE p.user_id = ? AND p.day >= ? AND p.day <= ? GROUP BY p.id ORDER BY fetchedAt, p.day DESC LIMIT ?`,
    )
    .bind(userId, addDays(today, -WINDOW_DAYS), today, BATCH)
    .all<PostRow>();
  const posts = rows.results;
  const save = store ?? ((postId: string, input: Record<string, unknown>) => storeMetrics(db, userId, postId, input, "api"));
  const sources: Record<SocialChannel, () => Promise<Map<string, Collected> | null>> = {
    threads: async () => {
      const token = await freshToken(db, userId, "threads_token", `${THREADS.replace("/v1.0", "")}/refresh_access_token?grant_type=th_refresh_token`, options);
      return token ? threadsReports(options.fetch, token, posts) : null;
    },
    instagram: async () => {
      const token = await freshToken(db, userId, "instagram_token", "https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token", options);
      return token ? instagramReports(options.fetch, token, posts) : null;
    },
    youtube: async () => {
      const key = (await setting(db, userId, "youtube_api_key"))?.value ?? "";
      return key ? youtubeReports(options.fetch, key, posts) : null;
    },
  };
  const result = {} as CollectResult;
  for (const channel of Object.keys(sources) as SocialChannel[]) {
    try {
      const reports = posts.length ? await sources[channel]() : null;
      if (!reports) {
        result[channel] = { skipped: true };
        continue;
      }
      for (const [postId, report] of reports) await save(postId, metricsInput(report));
      result[channel] = { ok: true, posts: reports.size };
    } catch (error) {
      result[channel] = { ok: false, posts: 0, error: error instanceof Error ? error.message.slice(0, 300) : "Помилка." };
    }
    const outcome = result[channel];
    if (!("skipped" in outcome))
      await putSetting(db, userId, `status_${channel}`, JSON.stringify({ ok: outcome.ok, at: options.now.toISOString(), posts: outcome.posts, ...(outcome.error ? { error: outcome.error } : {}) }));
  }
  return result;
}

/** Cron entry point: the site owner is the only account with a social feed. */
export async function runSocialCollection(db: D1Database | undefined, fetcher: FetchLike) {
  if (!db) return null;
  const owner = await db
    .prepare("SELECT user_id AS userId FROM legacy_workspace_claims WHERE id = 1")
    .first<{ userId: string }>();
  if (!owner?.userId) return null;
  return collectSocial(db, owner.userId, { fetch: fetcher, now: new Date() });
}
