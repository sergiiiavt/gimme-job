"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { channelStateLabels, channelStates, dayLabel, type ChannelState } from "./planner-model";
import {
  blankPost,
  dayMarks,
  feedDays,
  feedSummary,
  HISTORY_DAYS,
  kyivDay,
  latestFetch,
  mediaLayout,
  metricParts,
  postFormats,
  postStatusLabels,
  settingKeys,
  settingLabels,
  socialChannelLabels,
  socialChannels,
  withPublished,
  type SettingKey,
  type SocialChannel,
  type SocialComment,
  type SocialMedia,
  type SocialMetrics,
  type SocialPost,
} from "./social-model";
import { packsFromFiles, postFromPack } from "./social-import";

const endpoint = "/api/admin/social/";
const MAX_UPLOAD = 600000;
type Settings = {
  keys: Record<SettingKey, { set: boolean; updatedAt: string }>;
  status: Record<SocialChannel, { ok: boolean; at: string; posts?: number; error?: string } | null>;
};
type FeedData = { posts: SocialPost[]; media: SocialMedia[]; metrics: SocialMetrics[]; comments: SocialComment[]; settings: Settings };
type Draft = Omit<SocialPost, "id" | "version" | "updatedAt"> & { id?: string; version?: number };

async function api(path: string, method = "GET", body?: unknown) {
  const raw = body instanceof Blob;
  const response = await fetch(endpoint + path, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    ...(body === undefined
      ? {}
      : { headers: { "content-type": raw ? body.type : "application/json" }, body: raw ? body : JSON.stringify(body) }),
  });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // Not JSON: a proxy or platform error page.
  }
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : `Сервер відповів ${response.status}.`);
  return data;
}
async function shrink(file: File): Promise<Blob> {
  if (file.size <= MAX_UPLOAD && /^image\/(png|jpeg|webp)$/.test(file.type)) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.86, 0.72, 0.58]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (blob && blob.size <= MAX_UPLOAD) return blob;
  }
  throw new Error("Не вдалося стиснути зображення до 600 КБ.");
}
function timeLabel(iso: string): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("uk-UA", { timeZone: "Europe/Kyiv", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
function short(day: string) {
  return `${day.slice(8, 10)}.${day.slice(5, 7)}`;
}
function collectOutcome(outcome: { ok?: boolean; posts?: number; error?: string; skipped?: boolean } | undefined): string {
  if (!outcome) return "—";
  if (outcome.skipped) return "нема ключа";
  return outcome.ok ? `${outcome.posts ?? 0} постів` : outcome.error ?? "помилка";
}
const weekday = new Intl.DateTimeFormat("uk-UA", { weekday: "short", timeZone: "UTC" });

async function loadFeed(): Promise<FeedData> {
  const data = (await api("")) as unknown as FeedData;
  return { ...data, posts: withPublished(data.posts, data.metrics) };
}

/**
 * Creates a post for each new pack in the chosen folder and uploads its images. Posts that already exist
 * keep their texts and only get missing images, so an interrupted import can simply be repeated.
 */
async function importPacks(files: File[], data: FeedData, today: string): Promise<string> {
  const packs = packsFromFiles(files.map((file) => ({ path: file.webkitRelativePath, file })));
  if (!packs.length) throw new Error("У папці нема пакетів виду 2026-12-16_d1.");
  let added = 0;
  let images = 0;
  for (const pack of packs) {
    const existing = data.posts.find((p) => p.day === pack.day && p.slug === pack.slug);
    let id = existing?.id;
    if (!id) {
      const read = async (item?: { file: File }) => (item ? item.file.text() : "");
      const [instagram, threads, youtubeTitle, youtube] = await Promise.all([
        read(pack.texts.instagram),
        read(pack.texts.threads),
        read(pack.texts.youtubeTitle),
        read(pack.texts.youtube),
      ]);
      const created = await api("posts", "POST", postFromPack(pack, { instagram, threads, youtubeTitle, youtube }, today));
      id = String(created.id);
      added += 1;
    }
    const uploaded = existing ? data.media.filter((m) => m.postId === id).length : 0;
    for (const [position, image] of pack.images.slice(0, 12).entries()) {
      if (position < uploaded) continue;
      await api(`posts/${id}/media?position=${position}`, "POST", await shrink(image.file));
      images += 1;
    }
  }
  return `Імпорт: нових постів ${added}, зображень ${images}, уже були ${packs.length - added}.`;
}

function ImportButton({ feed, today }: Readonly<{ feed: Feed; today: string }>) {
  const ref = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <input
        ref={(node) => {
          ref.current = node;
          node?.setAttribute("webkitdirectory", "");
        }}
        type="file"
        multiple
        hidden
        aria-label="Папка з пакетами постів"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (!files.length) return;
          void feed.run(async () => {
            try {
              return await importPacks(files, feed.data as FeedData, today);
            } finally {
              await feed.reload();
            }
          });
        }}
      />
      <button type="button" disabled={feed.busy} title="Вибери папку schedule з пакетами постів" onClick={() => ref.current?.click()}>
        {feed.busy ? "Зачекай…" : "Імпорт з папки"}
      </button>
    </>
  );
}

function useFeed() {
  const [data, setData] = useState<FeedData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  async function reload() {
    setData(await loadFeed());
  }
  useEffect(() => {
    let active = true;
    loadFeed()
      .then((d) => active && setData(d))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);
  async function run(action: () => Promise<string | void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const message = await action();
      if (message) setNotice(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Помилка.");
    } finally {
      setBusy(false);
    }
  }
  async function savePost(post: SocialPost | Draft, patch: Partial<SocialPost> = {}) {
    const next = { ...post, ...patch };
    await api(next.id ? `posts/${next.id}` : "posts", next.id ? "PUT" : "POST", next);
    await reload();
  }
  return { data, error, notice, busy, draft, setDraft, showSettings, setShowSettings, reload, run, savePost, setError };
}
type Feed = ReturnType<typeof useFeed>;

function Gallery({ items, label }: Readonly<{ items: SocialMedia[]; label: string }>) {
  if (!items.length) return null;
  return (
    <div className="sf-gallery" aria-label={label}>
      {items.map((m, i) => (
        <a key={m.id} href={endpoint + "media/" + m.id} target="_blank" rel="noopener">
          <img src={endpoint + "media/" + m.id} alt={i === 0 ? `${label}: обкладинка` : `${label}: слайд ${i}`} loading="lazy" />
        </a>
      ))}
    </div>
  );
}

function PostText({ text }: Readonly<{ text: string }>) {
  if (!text) return null;
  if (text.length <= 160) return <p className="sf-text">{text}</p>;
  return (
    <details className="sf-text">
      <summary>{text.slice(0, 140).trimEnd()}… <span>ще</span></summary>
      <p>{text}</p>
    </details>
  );
}

function NetworkCell({ feed, post, channel, own, isPast, hideText }: Readonly<{ feed: Feed; post: SocialPost; channel: SocialChannel; own: SocialMedia[]; isPast: boolean; hideText: boolean }>) {
  const data = feed.data as FeedData;
  const content = post.channels[channel];
  const metrics = data.metrics.find((m) => m.postId === post.id && m.channel === channel);
  const comments = data.comments.filter((c) => c.postId === post.id && c.channel === channel);
  const link = metrics?.permalink || content?.url || "";
  const parts = metricParts(metrics);
  if (!content) return null;
  return (
    <section className={`sf-net sf-${channel}`} aria-label={socialChannelLabels[channel]}>
      <header>
        <b>{socialChannelLabels[channel]}</b>
        <span className={`sf-state sf-state-${content.state}`}>{channelStateLabels[content.state]}</span>
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer">
            відкрити
          </a>
        )}
      </header>
      <Gallery items={own} label={socialChannelLabels[channel]} />
      {parts.length > 0 && (
        <p className="sf-metrics" title={metrics ? `Оновлено ${timeLabel(metrics.fetchedAt)}` : ""}>
          {parts.join(" · ")}
        </p>
      )}
      {parts.length === 0 && isPast && <p className="sf-metrics sf-muted">Цифр ще нема</p>}
      {content.title && <p className="sf-title">{content.title}</p>}
      {!hideText && <PostText text={content.text} />}
      {comments.length > 0 && (
        <ul className="sf-comments" aria-label="Коментарі">
          {comments.slice(0, 3).map((c) => (
            <li key={c.id}>
              <span className="sf-muted">
                {c.author || "анонім"} · {timeLabel(c.postedAt)}
              </span>
              {c.text}
            </li>
          ))}
          {comments.length > 3 && <li className="sf-muted">ще {comments.length - 3}</li>}
        </ul>
      )}
    </section>
  );
}

function Decision({ feed, post }: Readonly<{ feed: Feed; post: SocialPost }>) {
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  if (post.status === "approved") return null;
  return (
    <div className="sf-decision">
      {!open && (
        <>
          <button type="button" className="sf-primary" disabled={feed.busy} onClick={() => void feed.run(async () => {
            await feed.savePost(post, { status: "approved", note: "" });
            return `${short(post.day)}: погоджено.`;
          })}>
            OK
          </button>
          <button type="button" disabled={feed.busy} onClick={() => setOpen(true)}>
            Переробити
          </button>
        </>
      )}
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) {
              feed.setError("Напиши, що переробити.");
              return;
            }
            void feed.run(async () => {
              await feed.savePost(post, { status: "changes", note: note.trim() });
              setOpen(false);
              return `${short(post.day)}: правки збережено.`;
            });
          }}
        >
          <label>
            <span>Що переробити</span>
            <textarea value={note} rows={3} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button type="submit" className="sf-primary" disabled={feed.busy}>
            Надіслати
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Скасувати
          </button>
        </form>
      )}
    </div>
  );
}

function ownMedia(layout: ReturnType<typeof mediaLayout>, channel: SocialChannel): SocialMedia[] {
  if (layout.merged) return [];
  return layout.byChannel[channel].length ? layout.byChannel[channel] : layout.shared;
}

/** The text, when every network carries the same one; it is then shown once beside the media. */
function sameText(texts: string[]): string {
  const norm = (t: string) => t.replace(/\s+/g, " ").trim();
  return texts.length > 1 && texts[0] && texts.every((t) => norm(t) === norm(texts[0])) ? texts[0] : "";
}

function PostCard({ feed, post, today }: Readonly<{ feed: Feed; post: SocialPost; today: string }>) {
  const data = feed.data as FeedData;
  const layout = mediaLayout(post.id, data.media);
  const channels = socialChannels.filter((c) => post.channels[c]);
  const sharedText = sameText(channels.map((c) => post.channels[c]?.text ?? ""));
  return (
    <article className="sf-post">
      <header className="sf-post-head">
        <h3>
          {post.slug && <span className="sf-slug">{post.slug}</span>}
          {post.title}
        </h3>
        <span className={`sf-status sf-status-${post.status}`}>{postStatusLabels[post.status]}</span>
        <span className="sf-muted">{post.time}</span>
        <button type="button" className="sf-link" onClick={() => feed.setDraft({ ...post })}>
          Редагувати
        </button>
      </header>
      <div className={layout.merged || sharedText ? "sf-body sf-merged" : "sf-body"}>
        {(layout.merged || sharedText) && (
          <div className="sf-shared">
            {layout.merged && <Gallery items={layout.shared} label="Медіа поста" />}
            {sharedText && <PostText text={sharedText} />}
          </div>
        )}
        <div className="sf-nets" style={{ "--sf-cols": channels.length } as React.CSSProperties}>
          {channels.map((channel) => (
            <NetworkCell
              key={channel}
              feed={feed}
              post={post}
              channel={channel}
              own={ownMedia(layout, channel)}
              isPast={post.day <= today}
              hideText={Boolean(sharedText)}
            />
          ))}
        </div>
      </div>
      {post.note && <p className="sf-note">Правки: {post.note}</p>}
      <Decision feed={feed} post={post} />
    </article>
  );
}

function ChannelFields({ draft, setDraft, channel }: Readonly<{ draft: Draft; setDraft: (d: Draft) => void; channel: SocialChannel }>) {
  const content = draft.channels[channel];
  const set = (patch: Partial<NonNullable<typeof content>>) =>
    setDraft({ ...draft, channels: { ...draft.channels, [channel]: { state: "todo", text: "", url: "", ...content, ...patch } } });
  if (!content)
    return (
      <button type="button" onClick={() => set({})}>
        + {socialChannelLabels[channel]}
      </button>
    );
  return (
    <fieldset className="sf-fieldset">
      <legend>{socialChannelLabels[channel]}</legend>
      <label>
        <span>Стан</span>
        <select value={content.state} onChange={(e) => set({ state: e.target.value as ChannelState })}>
          {channelStates.map((s) => (
            <option key={s} value={s}>
              {channelStateLabels[s]}
            </option>
          ))}
        </select>
      </label>
      {channel === "youtube" && (
        <label>
          <span>Назва</span>
          <input value={content.title ?? ""} onChange={(e) => set({ title: e.target.value })} />
        </label>
      )}
      <label>
        <span>Текст</span>
        <textarea rows={5} value={content.text} onChange={(e) => set({ text: e.target.value })} />
      </label>
      <label>
        <span>Посилання на пост</span>
        <input type="url" value={content.url} onChange={(e) => set({ url: e.target.value })} />
      </label>
      <button
        type="button"
        className="sf-link"
        onClick={() => {
          const channels = { ...draft.channels };
          delete channels[channel];
          setDraft({ ...draft, channels });
        }}
      >
        Прибрати {socialChannelLabels[channel]}
      </button>
    </fieldset>
  );
}

function Editor({ feed }: Readonly<{ feed: Feed }>) {
  const draft = feed.draft as Draft;
  const data = feed.data as FeedData;
  const [channel, setChannel] = useState<SocialChannel | "">("");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const media = draft.id ? mediaLayout(draft.id, data.media) : null;
  const all = media ? [...media.shared, ...socialChannels.flatMap((c) => media.byChannel[c])] : [];
  const set = (patch: Partial<Draft>) => feed.setDraft({ ...draft, ...patch });
  return (
    <section className="sf-editor" aria-label="Редагування поста">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void feed.run(async () => {
            await feed.savePost(draft);
            feed.setDraft(null);
            return "Збережено.";
          });
        }}
      >
        <h2>{draft.id ? "Пост" : "Новий пост"}</h2>
        <div className="sf-row">
          <label>
            <span>День</span>
            <input type="date" required value={draft.day} onChange={(e) => set({ day: e.target.value })} />
          </label>
          <label>
            <span>Час</span>
            <input type="time" required value={draft.time} onChange={(e) => set({ time: e.target.value })} />
          </label>
          <label>
            <span>ID</span>
            <input value={draft.slug} placeholder="q3" onChange={(e) => set({ slug: e.target.value })} />
          </label>
          <label>
            <span>Формат</span>
            <select value={draft.format} onChange={(e) => set({ format: e.target.value as Draft["format"] })}>
              {postFormats.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          <span>Назва</span>
          <input required value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        {socialChannels.map((c) => (
          <ChannelFields key={c} draft={draft} setDraft={feed.setDraft} channel={c} />
        ))}
        {draft.id && (
          <fieldset className="sf-fieldset">
            <legend>Зображення ({all.length}/12)</legend>
            <div className="sf-thumbs">
              {all.map((m) => (
                <figure key={m.id}>
                  <img src={endpoint + "media/" + m.id} alt="" />
                  <figcaption>
                    {m.channel ? socialChannelLabels[m.channel] : "усі мережі"}
                    <button
                      type="button"
                      aria-label="Видалити зображення"
                      onClick={() =>
                        void feed.run(async () => {
                          await api("media/" + m.id, "DELETE");
                          await feed.reload();
                        })
                      }
                    >
                      ×
                    </button>
                  </figcaption>
                </figure>
              ))}
            </div>
            <div className="sf-row">
              <label>
                <span>Для</span>
                <select value={channel} onChange={(e) => setChannel(e.target.value as SocialChannel | "")}>
                  <option value="">усіх мереж</option>
                  {socialChannels.map((c) => (
                    <option key={c} value={c}>
                      лише {socialChannelLabels[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Додати</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  onChange={(e) => {
                    const files = [...(e.target.files ?? [])];
                    void feed.run(async () => {
                      let position = all.length;
                      for (const file of files) {
                        const target = channel ? "&channel=" + channel : "";
                        await api(`posts/${draft.id}/media?position=${position++}${target}`, "POST", await shrink(file));
                      }
                      if (fileRef.current) fileRef.current.value = "";
                      await feed.reload();
                      return `Додано: ${files.length}.`;
                    });
                  }}
                />
              </label>
            </div>
          </fieldset>
        )}
        {!draft.id && <p className="sf-muted">Зображення можна додати після першого збереження.</p>}
        <div className="sf-row">
          <button type="submit" className="sf-primary" disabled={feed.busy}>
            Зберегти
          </button>
          <button type="button" onClick={() => feed.setDraft(null)}>
            Закрити
          </button>
          {draft.id && (
            <button
              type="button"
              className="sf-danger"
              onClick={() => {
                if (!window.confirm("Видалити пост разом із зображеннями й цифрами?")) return;
                void feed.run(async () => {
                  await api("posts/" + draft.id, "DELETE");
                  feed.setDraft(null);
                  await feed.reload();
                  return "Пост видалено.";
                });
              }}
            >
              Видалити
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function SettingsPanel({ feed }: Readonly<{ feed: Feed }>) {
  const settings = (feed.data as FeedData).settings;
  const [values, setValues] = useState<Record<string, string>>({});
  const channelOf: Record<SettingKey, SocialChannel> = { youtube_api_key: "youtube", threads_token: "threads", instagram_token: "instagram" };
  return (
    <section className="sf-settings" aria-label="Підключення мереж">
      <h2>Звідки беруться цифри</h2>
      <p className="sf-muted">
        Ключі зберігаються тільки на сервері, сторінка бачить лише, чи вони є. Збирач оновлює опубліковані пости щогодини. Токени Meta
        продовжуються самі раз на тиждень.
      </p>
      {settingKeys.map((key) => {
        const status = settings.status[channelOf[key]];
        return (
          <form
            key={key}
            className="sf-row"
            onSubmit={(e) => {
              e.preventDefault();
              const value = (values[key] ?? "").trim();
              if (!value) {
                feed.setError("Встав ключ, щоб зберегти.");
                return;
              }
              void feed.run(async () => {
                await api("settings", "PUT", { key, value });
                setValues({ ...values, [key]: "" });
                await feed.reload();
                return "Збережено.";
              });
            }}
          >
            <label>
              <span>{settingLabels[key]} · {settings.keys[key].set ? `є, з ${timeLabel(settings.keys[key].updatedAt)}` : "нема"}</span>
              <input
                type="password"
                autoComplete="off"
                value={values[key] ?? ""}
                placeholder={settings.keys[key].set ? "новий, щоб замінити" : ""}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })}
              />
            </label>
            <button type="submit" disabled={feed.busy}>
              Зберегти
            </button>
            {settings.keys[key].set && (
              <button
                type="button"
                className="sf-danger"
                disabled={feed.busy}
                onClick={() => {
                  if (!window.confirm(`Видалити ${settingLabels[key]}?`)) return;
                  void feed.run(async () => {
                    await api("settings", "PUT", { key, value: "" });
                    await feed.reload();
                    return "Ключ видалено.";
                  });
                }}
              >
                Видалити
              </button>
            )}
            {status && (
              <span className={status.ok ? "sf-ok" : "sf-bad"}>
                {status.ok ? `ок, ${status.posts ?? 0} постів` : status.error} · {timeLabel(status.at)}
              </span>
            )}
          </form>
        );
      })}
    </section>
  );
}

function DayNav({ days, today, active }: Readonly<{ days: ReturnType<typeof feedDays>; today: string; active: string }>) {
  const listRef = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [active]);
  return (
    <nav className="sf-days" aria-label="Дні">
      <ol ref={listRef}>
        {days.map(({ day, posts }) => {
          const marks = dayMarks(posts);
          return (
            <li key={day} className={day === today ? "sf-today" : undefined}>
              <a href={`#sf-${day}`} aria-current={day === active ? "true" : undefined}>
                <span className="sf-date">
                  {weekday.format(new Date(`${day}T12:00:00Z`))} {short(day)}
                </span>
                <span className="sf-day-title">{posts[0] ? posts[0].slug || posts[0].title : "порожньо"}</span>
                <span className="sf-marks" aria-label={socialChannels.map((c) => `${socialChannelLabels[c]}: ${marks[c] === "none" ? "нема" : channelStateLabels[marks[c] as ChannelState]}`).join(", ")}>
                  {socialChannels.map((c) => (
                    <i key={c} className={`sf-mark sf-mark-${marks[c]}`} />
                  ))}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function SocialFeed() {
  const feed = useFeed();
  const { data } = feed;
  const today = kyivDay(new Date().toISOString());
  const [history, setHistory] = useState(HISTORY_DAYS);
  const days = useMemo(() => (data ? feedDays(data.posts, today, 14, history) : []), [data, today, history]);
  const hasEarlier = Boolean(data && days[0] && data.posts.some((p) => p.day < days[0].day));
  const [active, setActive] = useState(today);
  const scrolled = useRef(false);
  useEffect(() => {
    if (!data || scrolled.current) return;
    scrolled.current = true;
    document.getElementById(`sf-${window.location.hash.slice(4) || today}`)?.scrollIntoView?.({ block: "start" });
  }, [data, today]);
  useEffect(() => {
    if (!data || typeof IntersectionObserver === "undefined") return;
    // The active day is the first one under the sticky header line; the observer only reports changes, so keep a set.
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const day = entry.target.id.slice(3);
          if (entry.isIntersecting) visible.add(day);
          else visible.delete(day);
        }
        const [first] = [...visible].sort((x, y) => x.localeCompare(y));
        if (first) setActive(first);
      },
      { rootMargin: "-80px 0px -70% 0px" },
    );
    document.querySelectorAll(".sf-day").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [data, days]);
  if (!data)
    return (
      <main className="sf">
        <h1>Соцмережі</h1>
        <output>{feed.error || "Завантаження…"}</output>
      </main>
    );
  const summary = feedSummary(data.posts, today);
  const fetched = latestFetch(data.metrics);
  return (
    <main className="sf" lang="uk">
      <header className="sf-header">
        <div>
          <Link href="/">GimmeJob</Link>
          <h1>Соцмережі</h1>
          <p className="sf-muted">
            {summary.review ? `Чекає OK: ${summary.review}. ` : ""}
            {summary.changes ? `На переробці: ${summary.changes}. ` : ""}
            {summary.emptyDays.length ? `Без поста цього тижня: ${summary.emptyDays.map(short).join(", ")}. ` : "Тиждень заповнений. "}
            {fetched ? `Цифри від ${timeLabel(fetched)}.` : "Цифр ще нема."}
          </p>
        </div>
        <div className="sf-row">
          <button
            type="button"
            disabled={feed.busy}
            onClick={() =>
              void feed.run(async () => {
                const result = (await api("collect", "POST", {})) as Record<string, { ok?: boolean; posts?: number; error?: string; skipped?: boolean }>;
                await feed.reload();
                return socialChannels.map((c) => `${socialChannelLabels[c]}: ${collectOutcome(result[c])}`).join(" · ");
              })
            }
          >
            Оновити цифри
          </button>
          <ImportButton feed={feed} today={today} />
          <button type="button" aria-pressed={feed.showSettings} onClick={() => feed.setShowSettings(!feed.showSettings)}>
            Підключення
          </button>
          <button type="button" className="sf-primary" onClick={() => feed.setDraft(blankPost(active >= today ? active : today))}>
            Новий пост
          </button>
        </div>
      </header>
      {feed.error && (
        <p role="alert" className="sf-error">
          {feed.error}
        </p>
      )}
      <output className="sf-notice">{feed.notice}</output>
      {feed.showSettings && <SettingsPanel feed={feed} />}
      {feed.draft && <Editor key={feed.draft.id ?? "new"} feed={feed} />}
      <div className="sf-layout">
        <DayNav days={days} today={today} active={active} />
        <div className="sf-feed">
          {hasEarlier && (
            <button type="button" onClick={() => setHistory(history + HISTORY_DAYS)}>
              Показати раніші дні
            </button>
          )}
          {days.map(({ day, posts }) => (
            <section key={day} id={`sf-${day}`} className={day === today ? "sf-day sf-day-today" : "sf-day"} aria-labelledby={`sf-h-${day}`}>
              <h2 id={`sf-h-${day}`}>{dayLabel(day, today)}</h2>
              {posts.map((post) => (
                <PostCard key={post.id} feed={feed} post={post} today={today} />
              ))}
              {posts.length === 0 && (
                <div className="sf-empty">
                  <span>{day < today ? "Нічого не виходило" : "Нічого не заплановано"}</span>
                  {day >= today && (
                    <button type="button" onClick={() => feed.setDraft(blankPost(day))}>
                      Додати пост
                    </button>
                  )}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
