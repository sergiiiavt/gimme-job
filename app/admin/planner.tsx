"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  agendaGroups,
  authorLabels,
  channelKeys,
  channelLabels,
  channelList,
  channelStateLabels,
  channelStateMarks,
  channelStates,
  entryAuthors,
  isOverdue,
  kindLabels,
  kyivDateTime,
  kyivLabel,
  matchesQuick,
  moveTaskDate,
  plannerSummary,
  scheduledIso,
  statusLabels,
  taskDay,
  taskInstructions,
  taskKinds,
  taskStatuses,
  type ChannelState,
  type PlannerAsset,
  type PlannerChannels,
  type PlannerEntry,
  type PlannerEvent,
  type PlannerTask,
  type QuickFilter,
} from "./planner-model";

const endpoint = "/api/admin/";
const MAX_UPLOAD = 500000;
const VIEW_KEY = "gimmejob-planner-view";
const NARROW = "(max-width: 899px)";
const shortChannel = { instagram: "IG", threads: "TH", youtube: "YT", telegram: "TG", linkedin: "IN", dou: "DOU" };
const platforms = ["IG · Threads · YT", "Instagram", "Threads", "YouTube", "Telegram", "DOU", "LinkedIn", "Сайт", "GitHub"];

async function readError(response: Response): Promise<string> {
  const body = await response.text();
  try {
    const data = body ? JSON.parse(body) : {};
    if (data && typeof data.error === "string") return data.error;
  } catch {
    // Not JSON: a proxy or platform error page.
  }
  return `Сервер відповів ${response.status}. Спробуй ще раз.`;
}
async function api(path: string, method = "GET", body?: unknown) {
  const response = await fetch(endpoint + path, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    ...(body === undefined
      ? {}
      : {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}
function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}
/** Phone and desktop screenshots are often larger than the 500 KB limit, so shrink them in the browser. */
async function shrinkImage(file: File): Promise<Blob> {
  if (file.size <= MAX_UPLOAD) return file;
  const bitmap = await createImageBitmap(file);
  for (const side of [1600, 1280, 1024, 800]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.7, 0.55]) {
      let blob = await canvasBlob(canvas, "image/webp", quality);
      if (blob?.type !== "image/webp") blob = await canvasBlob(canvas, "image/jpeg", quality);
      if (blob && blob.size <= MAX_UPLOAD) return blob;
    }
  }
  throw new Error("Не вдалося стиснути скрін до 500 КБ.");
}
function narrowScreen(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(NARROW).matches);
}
function initialView(): "calendar" | "list" {
  try {
    const saved = window.localStorage.getItem(VIEW_KEY);
    if (saved === "calendar" || saved === "list") return saved;
  } catch {
    // Storage can be unavailable (private mode, server render).
  }
  return narrowScreen() ? "list" : "calendar";
}
function blank(): PlannerTask {
  return {
    id: "",
    title: "",
    kind: "post",
    platform: "IG · Threads · YT",
    status: "idea",
    scheduledAt: "",
    instructions: "",
    draft: "",
    url: "",
    channels: {},
    version: 0,
    updatedAt: "",
  };
}
function monthDays(month: string): string[] {
  const [year, number] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, number - 1, 1));
  const start = 1 - ((first.getUTCDay() + 6) % 7);
  return Array.from({ length: 42 }, (_, i) =>
    new Date(Date.UTC(year, number - 1, start + i)).toISOString().slice(0, 10),
  );
}
function shiftMonth(month: string, delta: number): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + delta, 1)).toISOString().slice(0, 7);
}
function snippet(text: string, max = 110): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > max ? line.slice(0, max - 1) + "…" : line;
}

function usePlanner() {
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [entries, setEntries] = useState<PlannerEntry[]>([]);
  const [events, setEvents] = useState<PlannerEvent[]>([]);
  const [assets, setAssets] = useState<PlannerAsset[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [month, setMonth] = useState(() => kyivDateTime(new Date().toISOString()).slice(0, 7));
  const [view, setView] = useState<"calendar" | "list">(initialView);
  const [selected, setSelected] = useState<PlannerTask | null>(null);
  const [dirty, setDirty] = useState(false);
  const [filter, setFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [quick, setQuick] = useState<QuickFilter | "">("");
  const [entry, setEntry] = useState("");
  const [entryKind, setEntryKind] = useState<"report" | "change">("report");
  const [entryAuthor, setEntryAuthor] = useState<string>("claude");
  const editorRef = useRef<HTMLElement | null>(null);

  function apply(data: { tasks: PlannerTask[]; entries: PlannerEntry[]; assets: PlannerAsset[]; events?: PlannerEvent[] }) {
    setTasks(data.tasks);
    setEntries(data.entries);
    setAssets(data.assets);
    setEvents(data.events ?? []);
    setReady(true);
  }
  async function reload() {
    const data = await api("planner");
    apply(data);
    setNow(new Date());
    return data.tasks as PlannerTask[];
  }
  useEffect(() => {
    let active = true;
    api("planner")
      .then((data) => {
        if (!active) return;
        setTasks(data.tasks);
        setEntries(data.entries);
        setAssets(data.assets);
        setEvents(data.events ?? []);
        setReady(true);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);
  function chooseView(next: "calendar" | "list") {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Remembering the view is a convenience only.
    }
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Помилка.");
    } finally {
      setBusy(false);
    }
  }
  function choose(task: PlannerTask | null) {
    if ((dirty || entry.trim()) && !window.confirm("Відкинути незбережені зміни?")) return;
    setSelected(task);
    setDirty(false);
    setEntry("");
    if (task && narrowScreen())
      window.setTimeout(() => editorRef.current?.scrollIntoView?.({ block: "start" }), 0);
  }
  function change(patch: Partial<PlannerTask>) {
    setSelected((current) => (current ? { ...current, ...patch } : current));
    setDirty(true);
  }
  async function save(patch: Partial<PlannerTask> = {}) {
    if (!selected) return;
    const next = { ...selected, ...patch };
    await run(async () => {
      const result = await api(`tasks${next.id ? "/" + next.id : ""}`, next.id ? "PUT" : "POST", next);
      const updated = await reload();
      setSelected(updated.find((t) => t.id === (next.id || result.id)) || null);
      setDirty(false);
      setNotice(patch.status ? `Статус: ${statusLabels[patch.status]}.` : "Збережено.");
    });
  }
  async function drop(id: string, day: string) {
    if (busy) return;
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    if (dirty) {
      setError("Спочатку збережи або закрий редактор.");
      return;
    }
    await run(async () => {
      await api("tasks/" + id, "PUT", {
        ...task,
        scheduledAt: day ? moveTaskDate(task.scheduledAt, day) : "",
      });
      const updated = await reload();
      if (selected?.id === id) setSelected(updated.find((t) => t.id === id) || null);
      setNotice(day ? "Дату змінено, час той самий." : "Дату прибрано.");
    });
  }
  function toggleQuick(next: QuickFilter) {
    const value = quick === next ? "" : next;
    setQuick(value);
    if (value) chooseView("list");
  }
  const visible = tasks.filter(
    (t) =>
      (filter === "all" || t.kind === filter) &&
      (statusFilter === "all" || (statusFilter === "active" ? t.status !== "done" : t.status === statusFilter)) &&
      matchesQuick(t, quick, now),
  );
  return {
    tasks, entries, events, assets, ready, error, notice, busy, now, month, setMonth, view, chooseView,
    selected, setSelected, dirty, setDirty, filter, setFilter, statusFilter, setStatusFilter, quick,
    toggleQuick, entry, setEntry, entryKind, setEntryKind, entryAuthor, setEntryAuthor, editorRef,
    reload, run, choose, change, save, drop, visible, setError, setNotice,
  };
}
type Controller = ReturnType<typeof usePlanner>;

function TaskCard({ controller, task, detailed = false }: Readonly<{ controller: Controller; task: PlannerTask; detailed?: boolean }>) {
  const { busy, dirty, choose, assets, entries, now, selected } = controller;
  const own = assets.filter((a) => a.taskId === task.id);
  const notes = entries.filter((e) => e.taskId === task.id);
  const last = notes.at(-1);
  const overdue = isOverdue(task, now);
  const channels = channelList(task.channels);
  return (
    <button
      type="button"
      disabled={busy}
      draggable={!busy && !dirty}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
      onClick={() => choose(task)}
      aria-current={selected?.id === task.id ? "true" : undefined}
      className={`ap-card ap-status-${task.status}${overdue ? " ap-overdue" : ""}${detailed ? " ap-card-wide" : ""}`}
    >
      <span className="ap-card-meta">
        {task.scheduledAt ? kyivDateTime(task.scheduledAt).slice(11) : "Без дати"}
        {detailed && task.platform && channels.length === 0 ? ` · ${task.platform}` : ""}
        {detailed && overdue ? " · прострочено" : ""}
      </span>
      <strong className="ap-card-title">{task.title}</strong>
      <span className="ap-card-tags">
        <span className={`ap-chip ap-chip-${task.status}`}>{statusLabels[task.status]}</span>
        {detailed && <span className="ap-chip">{kindLabels[task.kind]}</span>}
        {detailed
          ? channels.map((c) => (
              <span key={c.key} className={`ap-chip ap-ch-${c.state}`} title={`${c.label}: ${channelStateLabels[c.state]}`}>
                {c.label} {channelStateMarks[c.state]}
              </span>
            ))
          : channels.length > 0 && (
              <span className="ap-card-channels" title={channels.map((c) => `${c.label}: ${channelStateLabels[c.state]}`).join(", ")}>
                {channels.map((c) => `${shortChannel[c.key]}${channelStateMarks[c.state]}`).join(" ")}
              </span>
            )}
      </span>
      {detailed && (notes.length > 0 || own.length > 0) && (
        <span className="ap-card-meta">
          {notes.length > 0 && `Записів: ${notes.length}`}
          {notes.length > 0 && own.length > 0 && " · "}
          {own.length > 0 && `Скрінів: ${own.length}`}
        </span>
      )}
      {detailed && last && <span className="ap-card-last">{snippet(last.text)}</span>}
      {detailed && own[0] && (
        <img className="ap-card-image" src={endpoint + "assets/" + own[0].id} alt="Скрін" loading="lazy" />
      )}
    </button>
  );
}

function Summary({ controller }: Readonly<{ controller: Controller }>) {
  const { tasks, now, quick, toggleQuick } = controller;
  const summary = plannerSummary(tasks, now);
  const items: [QuickFilter, string, number][] = [
    ["review", "Чекає OK", summary.review],
    ["changes", "Правки", summary.changes],
    ["overdue", "Прострочено", summary.overdue],
    ["today", "Сьогодні", summary.today],
    ["week", "7 днів", summary.week],
  ];
  return (
    <div className="ap-summary" aria-label="Огляд">
      {items.map(([key, label, count]) => (
        <button
          key={key}
          type="button"
          aria-pressed={quick === key}
          className={`ap-stat ap-stat-${key}${count ? "" : " ap-stat-zero"}`}
          onClick={() => toggleQuick(key)}
        >
          <strong>{count}</strong>
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

function CalendarView({ controller }: Readonly<{ controller: Controller }>) {
  const { month, visible, drop, choose, now } = controller;
  const today = kyivDateTime(now.toISOString()).slice(0, 10);
  const undated = visible.filter((t) => !t.scheduledAt);
  return (
    <>
      <div className="ap-calendar-labels">
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="ap-calendar">
        {monthDays(month).map((day) => (
          <section
            key={day}
            className={`ap-day${day.startsWith(month) ? "" : " ap-outside"}${day === today ? " ap-today" : ""}`}
            aria-label={day}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void drop(e.dataTransfer.getData("text/plain"), day);
            }}
          >
            <button
              type="button"
              className="ap-day-number"
              aria-label={`Додати на ${day}`}
              onClick={() => choose({ ...blank(), scheduledAt: moveTaskDate("", day) })}
            >
              {Number(day.slice(8))}
            </button>
            {visible
              .filter((t) => taskDay(t) === day)
              .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
              .map((t) => (
                <TaskCard key={t.id} controller={controller} task={t} />
              ))}
          </section>
        ))}
      </div>
      {undated.length > 0 && (
        <>
          <h2>Без дати</h2>
          <div
            className="ap-unscheduled"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void drop(e.dataTransfer.getData("text/plain"), "");
            }}
          >
            {undated.map((t) => (
              <TaskCard key={t.id} controller={controller} task={t} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function AgendaView({ controller }: Readonly<{ controller: Controller }>) {
  const { visible, now, quick, statusFilter, filter } = controller;
  // An explicit filter (a type such as "Відповіді", or a status such as "Готово") shows
  // matching tasks from any day, including finished ones from previous days.
  const groups = quick || statusFilter !== "all" || filter !== "all"
    ? [{ key: "all", label: "Знайдено", tasks: visible.slice().sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)) }]
    : agendaGroups(visible, now);
  const shown = groups.filter((g) => g.tasks.length > 0);
  return (
    <div className="ap-list">
      {shown.length ? (
        shown.map((group) => (
          <section key={group.key} className={`ap-group ap-group-${group.key}`}>
            <h2>
              {group.label} <span>{group.tasks.length}</span>
            </h2>
            {group.tasks.map((t) => (
              <TaskCard key={t.id} controller={controller} task={t} detailed />
            ))}
          </section>
        ))
      ) : (
        <p className="ap-empty">Нічого не знайдено.</p>
      )}
    </div>
  );
}

function ChannelsEditor({ controller, selected }: Readonly<{ controller: Controller; selected: PlannerTask }>) {
  const { change } = controller;
  return (
    <fieldset className="ap-channels">
      <legend>Канали</legend>
      {channelKeys.map((key) => (
        <label key={key}>
          <span>{channelLabels[key]}</span>
          <select
            value={selected.channels?.[key] ?? ""}
            onChange={(e) => {
              const channels: PlannerChannels = { ...selected.channels };
              if (e.target.value) channels[key] = e.target.value as ChannelState;
              else delete channels[key];
              change({ channels });
            }}
          >
            <option value="">—</option>
            {channelStates.map((state) => (
              <option key={state} value={state}>
                {channelStateMarks[state]} {channelStateLabels[state]}
              </option>
            ))}
          </select>
        </label>
      ))}
    </fieldset>
  );
}

function History({ controller, selected }: Readonly<{ controller: Controller; selected: PlannerTask }>) {
  const { entries, events } = controller;
  const items = [
    ...entries.filter((e) => e.taskId === selected.id).map((e) => ({ type: "entry" as const, at: e.createdAt, entry: e })),
    ...events.filter((e) => e.taskId === selected.id).map((e) => ({ type: "event" as const, at: e.createdAt, event: e })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="ap-history">
      {items.map((item) =>
        item.type === "entry" ? (
          <article key={item.entry.id} className={`ap-entry ap-entry-${item.entry.kind}`}>
            <strong>
              {item.entry.kind === "report" ? "Звіт" : "Правки"}
              {authorLabels[item.entry.author as keyof typeof authorLabels]
                ? ` · ${authorLabels[item.entry.author as keyof typeof authorLabels]}`
                : ""}
            </strong>
            <time dateTime={item.entry.createdAt}>{kyivLabel(item.entry.createdAt)}</time>
            <p>{item.entry.text}</p>
          </article>
        ) : (
          <article key={item.event.id} className="ap-event">
            <time dateTime={item.event.createdAt}>{kyivLabel(item.event.createdAt)}</time> {item.event.text}
          </article>
        ),
      )}
    </div>
  );
}

function nextStatusAction(status: PlannerTask["status"]): [PlannerTask["status"], string] | null {
  if (status === "planned") return ["done", "Позначити готовим"];
  if (status === "done") return null;
  return ["planned", "Погодити"];
}

function TaskEditor({ controller, selected }: Readonly<{ controller: Controller; selected: PlannerTask }>) {
  const {
    dirty, busy, choose, change, setError, save, run, entries, setNotice, reload, setSelected, setDirty,
    assets, entry, setEntry, entryKind, setEntryKind, entryAuthor, setEntryAuthor, editorRef,
  } = controller;
  const showChannels = selected.kind === "post" || selected.kind === "reply" || channelList(selected.channels).length > 0;
  const nextStatus = nextStatusAction(selected.status);
  return (
    <section className="ap-editor" aria-label="Редактор завдання" ref={editorRef}>
      <div className="ap-tools">
        <h2>
          {selected.id ? "Завдання" : "Нове завдання"}
          {dirty ? " *" : ""}
        </h2>
        <button type="button" disabled={busy} onClick={() => choose(null)}>
          Закрити
        </button>
      </div>
      <fieldset disabled={busy}>
        <label>
          <span>Назва</span>
          <input value={selected.title} maxLength={200} onChange={(e) => change({ title: e.target.value })} />
        </label>
        <div className="ap-fields">
          <label>
            <span>Тип</span>
            <select value={selected.kind} onChange={(e) => change({ kind: e.target.value as PlannerTask["kind"] })}>
              {taskKinds.map((k) => (
                <option key={k} value={k}>
                  {kindLabels[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Де</span>
            <input
              list="ap-platforms"
              value={selected.platform}
              maxLength={80}
              onChange={(e) => change({ platform: e.target.value })}
            />
            <datalist id="ap-platforms">
              {platforms.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </datalist>
          </label>
          <label>
            <span>Статус</span>
            <select value={selected.status} onChange={(e) => change({ status: e.target.value as PlannerTask["status"] })}>
              {taskStatuses.map((s) => (
                <option key={s} value={s}>
                  {statusLabels[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Дата й час (Київ)</span>
            <input
              type="datetime-local"
              value={kyivDateTime(selected.scheduledAt)}
              onChange={(e) => {
                try {
                  change({ scheduledAt: scheduledIso(e.target.value) });
                  setError("");
                } catch (err) {
                  setError((err as Error).message);
                }
              }}
            />
          </label>
        </div>
        {showChannels && <ChannelsEditor controller={controller} selected={selected} />}
        <label>
          <span>
            Посилання
            {/^https?:\/\//.test(selected.url) && (
              <>
                {" · "}
                <a href={selected.url} target="_blank" rel="noreferrer noopener">
                  відкрити
                </a>
              </>
            )}
          </span>
          <input type="url" value={selected.url} maxLength={2000} onChange={(e) => change({ url: e.target.value })} />
        </label>
        <label>
          <span>Інструкції для AI</span>
          <textarea rows={5} value={selected.instructions} maxLength={20000} onChange={(e) => change({ instructions: e.target.value })} />
        </label>
        <label>
          <span>Текст поста / відповіді</span>
          <textarea rows={6} value={selected.draft} maxLength={20000} onChange={(e) => change({ draft: e.target.value })} />
        </label>
        <div className="ap-tools">
          <button
            type="button"
            className="ap-primary"
            onClick={() => save()}
            disabled={!selected.title.trim() || !selected.platform.trim()}
          >
            Зберегти
          </button>
          {selected.id && nextStatus && (
            <button type="button" onClick={() => save({ status: nextStatus[0] })}>
              {nextStatus[1]}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(taskInstructions(selected, entries));
                setNotice("Скопійовано. Скріни додай окремо.");
              })
            }
          >
            Копіювати для AI
          </button>
          {selected.id && (
            <button
              type="button"
              className="ap-delete"
              onClick={() => {
                if (window.confirm("Видалити завдання, записи та скріни?"))
                  void run(async () => {
                    await api("tasks/" + selected.id, "DELETE");
                    await reload();
                    setSelected(null);
                    setDirty(false);
                  });
              }}
            >
              Видалити
            </button>
          )}
        </div>
        {selected.id && (
          <>
            <h3>Скріни</h3>
            <label>
              <span>Додати PNG / JPEG / WebP (великі стискаються)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  void run(async () => {
                    const body = await shrinkImage(file);
                    const res = await fetch(endpoint + "tasks/" + selected.id + "?attachment=1", {
                      method: "POST",
                      body,
                      credentials: "same-origin",
                    });
                    if (!res.ok) throw new Error(await readError(res));
                    await reload();
                    setNotice("Скрін додано.");
                  });
                }}
              />
            </label>
            <div className="ap-assets">
              {assets
                .filter((a) => a.taskId === selected.id)
                .map((a) => (
                  <div key={a.id}>
                    <a href={endpoint + "assets/" + a.id} target="_blank" rel="noreferrer">
                      <img src={endpoint + "assets/" + a.id} alt="Скрін завдання" loading="lazy" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        run(async () => {
                          await api("assets/" + a.id, "DELETE");
                          await reload();
                        })
                      }
                    >
                      Прибрати скрін
                    </button>
                  </div>
                ))}
            </div>
            <h3>Історія</h3>
            <div className="ap-fields">
              <label>
                <span>Запис</span>
                <select value={entryKind} onChange={(e) => setEntryKind(e.target.value as "report" | "change")}>
                  <option value="report">Звіт</option>
                  <option value="change">Правки</option>
                </select>
              </label>
              <label>
                <span>Автор</span>
                <select value={entryAuthor} onChange={(e) => setEntryAuthor(e.target.value)}>
                  {entryAuthors.map((a) => (
                    <option key={a} value={a}>
                      {authorLabels[a]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              <span>Текст запису</span>
              <textarea
                rows={4}
                value={entry}
                maxLength={20000}
                onChange={(e) => setEntry(e.target.value)}
                placeholder="Що зроблено, докази, що далі або що змінити"
              />
            </label>
            <button
              type="button"
              disabled={!entry.trim()}
              onClick={() =>
                run(async () => {
                  await api("tasks/" + selected.id, "POST", { kind: entryKind, author: entryAuthor, text: entry });
                  setEntry("");
                  await reload();
                })
              }
            >
              Додати запис
            </button>
            <History controller={controller} selected={selected} />
          </>
        )}
      </fieldset>
    </section>
  );
}

export default function Planner() {
  const controller = usePlanner();
  const {
    ready, error, notice, busy, choose, month, setMonth, filter, setFilter, statusFilter, setStatusFilter,
    view, chooseView, dirty, run, reload, selected, setSelected,
  } = controller;
  if (!ready)
    return (
      <main className="ap">
        <Link href="/">GimmeJob</Link>
        <h1>AI-планувальник</h1>
        <output>{error || "Завантаження…"}</output>
      </main>
    );
  return (
    <main className="ap" lang="uk">
      <header className="ap-header">
        <div>
          <Link href="/">GimmeJob</Link>
          <h1>AI-планувальник</h1>
        </div>
        <button type="button" className="ap-primary" disabled={busy} onClick={() => choose(blank())}>
          Нове завдання
        </button>
      </header>
      <Summary controller={controller} />
      {error && (
        <p role="alert" className="ap-error">
          {error}
        </p>
      )}
      {notice && (
        <output className="ap-notice">{notice}</output>
      )}
      <div className="ap-tools ap-toolbar">
        <div className="ap-segment">
          <button type="button" aria-pressed={view === "list"} onClick={() => chooseView("list")}>
            Список
          </button>
          <button type="button" aria-pressed={view === "calendar"} onClick={() => chooseView("calendar")}>
            Календар
          </button>
        </div>
        {view === "calendar" && (
          <div className="ap-month">
            <button type="button" aria-label="Попередній місяць" onClick={() => setMonth(shiftMonth(month, -1))}>
              ‹
            </button>
            <input
              type="month"
              aria-label="Місяць"
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value);
              }}
            />
            <button type="button" aria-label="Наступний місяць" onClick={() => setMonth(shiftMonth(month, 1))}>
              ›
            </button>
          </div>
        )}
        <select aria-label="Тип" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">Усі типи</option>
          {taskKinds.map((k) => (
            <option key={k} value={k}>
              {kindLabels[k]}
            </option>
          ))}
        </select>
        <select aria-label="Статус" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Усі статуси</option>
          <option value="active">Не готові</option>
          {taskStatuses.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy || dirty}
          onClick={() =>
            run(async () => {
              const updated = await reload();
              if (selected?.id) setSelected(updated.find((t) => t.id === selected.id) || null);
            })
          }
        >
          Оновити
        </button>
      </div>
      <div className={`ap-workspace${selected ? " ap-editing" : ""}`}>
        <section aria-label="План" className="ap-plan">
          {view === "calendar" ? <CalendarView controller={controller} /> : <AgendaView controller={controller} />}
        </section>
        {selected && <TaskEditor controller={controller} selected={selected} />}
      </div>
    </main>
  );
}
