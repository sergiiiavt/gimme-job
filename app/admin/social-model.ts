import { addDays, channelStates, kyivDateTime, scheduledIso, type ChannelState } from "./planner-model.ts";

export const socialChannels = ["instagram", "threads", "youtube"] as const;
export type SocialChannel = (typeof socialChannels)[number];
export const postStatuses = ["review", "changes", "approved"] as const;
export type PostStatus = (typeof postStatuses)[number];
export const postFormats = ["tech", "quiz", "ai", "joke", "other"] as const;
export const settingKeys = ["youtube_api_key", "threads_token", "instagram_token"] as const;
export type SettingKey = (typeof settingKeys)[number];
export const YOUTUBE_CHANNEL_ID = "UCvFMrOE5fpNdb3yMeIvE1Aw";
export const OWN_HANDLE = "gimmejob_qa";

export type SocialChannelPost = { state: ChannelState; title?: string; text: string; url: string };
export type SocialPost = {
  id: string;
  day: string;
  time: string;
  slug: string;
  title: string;
  format: (typeof postFormats)[number];
  status: PostStatus;
  note: string;
  channels: Partial<Record<SocialChannel, SocialChannelPost>>;
  version: number;
  updatedAt: string;
};
export type SocialMedia = { id: string; postId: string; channel: SocialChannel | ""; position: number };
export const metricKeys = ["views", "likes", "comments", "shares", "reposts", "saves"] as const;
export type MetricKey = (typeof metricKeys)[number];
export type SocialMetrics = Partial<Record<MetricKey, number>> & {
  postId: string;
  channel: SocialChannel;
  permalink?: string;
  source: string;
  fetchedAt: string;
};
export type SocialComment = {
  id: string;
  postId: string;
  channel: SocialChannel;
  author: string;
  text: string;
  postedAt: string;
};

export const socialChannelLabels: Record<SocialChannel, string> = {
  instagram: "Instagram",
  threads: "Threads",
  youtube: "YouTube",
};
export const postStatusLabels: Record<PostStatus, string> = {
  review: "Чекає OK",
  changes: "Переробити",
  approved: "Погоджено",
};
export const metricLabels: Record<MetricKey, string> = {
  views: "перегл.",
  likes: "♡",
  comments: "комент.",
  shares: "поширень",
  reposts: "репостів",
  saves: "збережень",
};
export const settingLabels: Record<SettingKey, string> = {
  youtube_api_key: "YouTube Data API key",
  threads_token: "Threads access token",
  instagram_token: "Instagram access token",
};

export class SocialInputError extends Error {}

function field(value: unknown, max: number, required = false): string {
  value ??= "";
  if (typeof value !== "string" || value.length > max || (required && !value.trim()))
    throw new SocialInputError("Перевір поля поста.");
  return value.trim();
}
function isDay(value: string): boolean {
  return /^\d{4}-\d\d-\d\d$/.test(value) && new Date(`${value}T12:00:00Z`).toISOString().startsWith(value);
}
function isHttpUrl(value: string): boolean {
  try {
    return /^https?:$/.test(new URL(value).protocol);
  } catch {
    return false;
  }
}
function oneOf<T extends string>(list: readonly T[], value: unknown, message: string): T {
  if (!list.includes(value as T)) throw new SocialInputError(message);
  return value as T;
}
function validateChannel(value: unknown): SocialChannelPost {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new SocialInputError("Некоректна мережа.");
  const input = value as Record<string, unknown>;
  const url = field(input.url, 2000);
  if (url && !isHttpUrl(url)) throw new SocialInputError("Дозволені лише HTTP(S) посилання.");
  const title = field(input.title, 300);
  return {
    state: oneOf(channelStates, input.state ?? "todo", "Невідомий стан мережі."),
    ...(title ? { title } : {}),
    text: field(input.text, 5000),
    url,
  };
}

/** Normalises an owner-supplied post; throws SocialInputError with a user-facing message. */
export function validatePost(input: Record<string, unknown>) {
  const day = field(input.day, 10, true);
  if (!isDay(day)) throw new SocialInputError("Некоректна дата.");
  const time = field(input.time ?? "19:00", 5, true);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new SocialInputError("Некоректний час.");
  const rawChannels = input.channels ?? {};
  if (typeof rawChannels !== "object" || Array.isArray(rawChannels) || rawChannels === null)
    throw new SocialInputError("Некоректні мережі.");
  const channels: SocialPost["channels"] = {};
  for (const [key, value] of Object.entries(rawChannels)) {
    channels[oneOf(socialChannels, key, "Невідома мережа.")] = validateChannel(value);
  }
  return {
    day,
    time,
    slug: field(input.slug, 60),
    title: field(input.title, 200, true),
    format: oneOf(postFormats, input.format ?? "tech", "Невідомий формат."),
    status: oneOf(postStatuses, input.status ?? "review", "Невідомий статус."),
    note: field(input.note, 5000),
    channels,
  };
}

/** Validates numbers and comments that an agent or collector reports for one network. */
export function validateMetrics(input: Record<string, unknown>) {
  const channel = oneOf(socialChannels, input.channel, "Невідома мережа.");
  const values: Partial<Record<MetricKey, number>> = {};
  for (const key of metricKeys) {
    const value = input[key];
    if (value === undefined || value === null) continue;
    if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 1e12)
      throw new SocialInputError("Цифри мають бути цілими й невід’ємними.");
    values[key] = value as number;
  }
  const permalink = field(input.permalink, 2000);
  if (permalink && !isHttpUrl(permalink)) throw new SocialInputError("Дозволені лише HTTP(S) посилання.");
  const rawComments = input.commentList ?? [];
  if (!Array.isArray(rawComments) || rawComments.length > 100)
    throw new SocialInputError("Некоректні коментарі.");
  const comments = rawComments.map((raw) => {
    const c = (raw ?? {}) as Record<string, unknown>;
    const postedAt = field(c.postedAt, 40);
    return {
      externalId: field(c.id, 200, true),
      author: field(c.author, 200),
      text: field(c.text, 3000, true),
      postedAt: postedAt && Number.isFinite(Date.parse(postedAt)) ? new Date(postedAt).toISOString() : "",
    };
  });
  return { channel, values, permalink, comments };
}

export function publishedAt(post: Pick<SocialPost, "day" | "time">): string {
  return scheduledIso(`${post.day}T${post.time}`);
}
export function kyivDay(iso: string): string {
  return kyivDateTime(iso).slice(0, 10);
}

export type FeedDay = { day: string; posts: SocialPost[] };
export const HISTORY_DAYS = 30;
/**
 * Every Kyiv day from two weeks back (or the first post, at most `history` days back) to two weeks
 * ahead (or the last post). The history limit keeps the feed from growing with every month of posts.
 */
export function feedDays(posts: SocialPost[], today: string, padding = 14, history = HISTORY_DAYS): FeedDay[] {
  const oldest = addDays(today, -history);
  const days = posts.map((p) => p.day).sort((a, b) => a.localeCompare(b));
  let day = days[0] && days[0] < addDays(today, -padding) ? days[0] : addDays(today, -padding);
  if (day < oldest) day = oldest;
  const lastPost = days.at(-1);
  const last = lastPost && lastPost > addDays(today, padding) ? lastPost : addDays(today, padding);
  const result: FeedDay[] = [];
  while (day <= last) {
    const current = day;
    const dayPosts = posts.filter((p) => p.day === current);
    dayPosts.sort((a, b) => a.time.localeCompare(b.time));
    result.push({ day: current, posts: dayPosts });
    day = addDays(day, 1);
  }
  return result;
}

export type MediaLayout = { merged: boolean; shared: SocialMedia[]; byChannel: Record<SocialChannel, SocialMedia[]> };
/** Media is shown once per post unless some network has images of its own. */
export function mediaLayout(postId: string, media: SocialMedia[]): MediaLayout {
  const own = media.filter((m) => m.postId === postId);
  own.sort((a, b) => a.position - b.position);
  const byChannel = { instagram: [], threads: [], youtube: [] } as Record<SocialChannel, SocialMedia[]>;
  for (const item of own) if (item.channel) byChannel[item.channel].push(item);
  const shared = own.filter((m) => !m.channel);
  return { merged: socialChannels.every((c) => byChannel[c].length === 0), shared, byChannel };
}

export function compactCount(value: number): string {
  if (value < 1000) return String(value);
  const thousands = Math.round(value / 100) / 10;
  if (thousands < 1000) return `${String(thousands).replace(".", ",")} тис`;
  return `${String(Math.round(value / 100000) / 10).replace(".", ",")} млн`;
}
export function metricParts(metrics: SocialMetrics | undefined): string[] {
  if (!metrics) return [];
  return metricKeys
    .filter((key) => typeof metrics[key] === "number")
    .map((key) => `${compactCount(metrics[key] as number)} ${metricLabels[key]}`);
}

/** A post with numbers from a network is out there, whatever state was saved when it was planned. */
export function withPublished(posts: SocialPost[], metrics: SocialMetrics[]): SocialPost[] {
  const seen = new Set(metrics.map((m) => `${m.postId} ${m.channel}`));
  return posts.map((post) => {
    const channels = { ...post.channels };
    for (const channel of socialChannels) {
      const content = channels[channel];
      if (content && seen.has(`${post.id} ${channel}`)) channels[channel] = { ...content, state: "published" };
    }
    return { ...post, channels };
  });
}

export type DayMark = "published" | "scheduled" | "todo" | "skipped" | "none";
/** One mark per network for the day navigation; "none" means nothing is planned there. */
export function dayMarks(posts: SocialPost[]): Record<SocialChannel, DayMark> {
  const rank: Record<DayMark, number> = { none: 0, skipped: 1, todo: 2, scheduled: 3, published: 4 };
  const marks = { instagram: "none", threads: "none", youtube: "none" } as Record<SocialChannel, DayMark>;
  for (const post of posts)
    for (const channel of socialChannels) {
      const state = post.channels[channel]?.state;
      if (state && rank[state] > rank[marks[channel]]) marks[channel] = state;
    }
  return marks;
}

/** Shares of the day's attention: how many posts still need the owner's decision. */
export function feedSummary(posts: SocialPost[], today: string) {
  const upcoming = posts.filter((p) => p.day >= today);
  const planned = new Set(upcoming.map((p) => p.day));
  const emptyDays: string[] = [];
  for (let i = 0; i < 7; i++) if (!planned.has(addDays(today, i))) emptyDays.push(addDays(today, i));
  return {
    review: upcoming.filter((p) => p.status === "review").length,
    changes: upcoming.filter((p) => p.status === "changes").length,
    emptyDays,
  };
}

export function latestFetch(metrics: SocialMetrics[]): string {
  return metrics.reduce((latest, m) => (m.fetchedAt > latest ? m.fetchedAt : latest), "");
}

export function youtubeVideoId(url: string): string {
  const match = /(?:youtu\.be\/|youtube\.com\/(?:shorts\/|watch\?v=|embed\/))([\w-]{11})/.exec(url);
  return match ? match[1] : "";
}

export function blankPost(day: string): Omit<SocialPost, "id" | "version" | "updatedAt"> {
  const channel = (): SocialChannelPost => ({ state: "todo", text: "", url: "" });
  return {
    day,
    time: "19:00",
    slug: "",
    title: "",
    format: "tech",
    status: "review",
    note: "",
    channels: { instagram: channel(), threads: channel(), youtube: { ...channel(), title: "" } },
  };
}
