"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  kindLabels,
  statusLabels,
  taskKinds,
  taskStatuses,
  taskInstructions,
  kyivDateTime,
  scheduledIso,
  moveTaskDate,
  type PlannerTask,
  type PlannerEntry,
  type PlannerAsset,
} from "./planner-model";
const endpoint = "/api/admin/";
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
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Не вдалося виконати запит.");
  return data;
}
function blank(): PlannerTask {
  return {
    id: "",
    title: "",
    kind: "post",
    platform: "Threads",
    status: "idea",
    scheduledAt: "",
    instructions: "",
    draft: "",
    url: "",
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
function usePlanner() {
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [entries, setEntries] = useState<PlannerEntry[]>([]);
  const [assets, setAssets] = useState<PlannerAsset[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [month, setMonth] = useState(() =>
    kyivDateTime(new Date().toISOString()).slice(0, 7),
  );
  const [view, setView] = useState("calendar");
  const [selected, setSelected] = useState<PlannerTask | null>(null);
  const [dirty, setDirty] = useState(false);
  const [filter, setFilter] = useState("all");
  const [entry, setEntry] = useState("");
  const [entryKind, setEntryKind] = useState<"report" | "change">("report");
  async function reload() {
    const data = await api("planner");
    setTasks(data.tasks);
    setEntries(data.entries);
    setAssets(data.assets);
    setReady(true);
    return data.tasks as PlannerTask[];
  }
  useEffect(() => {
    let active = true;
    api("planner")
      .then((data) => {
        if (active) {
          setTasks(data.tasks);
          setEntries(data.entries);
          setAssets(data.assets);
          setReady(true);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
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
    if (
      (dirty || entry.trim()) &&
      !window.confirm("Відкинути незбережені зміни?")
    )
      return;
    setSelected(task);
    setDirty(false);
    setEntry("");
  }
  function change(patch: Partial<PlannerTask>) {
    setSelected((current) => (current ? { ...current, ...patch } : current));
    setDirty(true);
  }
  async function save() {
    if (!selected) return;
    await run(async () => {
      const result = await api(
        `tasks${selected.id ? "/" + selected.id : ""}`,
        selected.id ? "PUT" : "POST",
        selected,
      );
      const updated = await reload();
      setSelected(
        updated.find((t) => t.id === (selected.id || result.id)) || null,
      );
      setDirty(false);
      setNotice("Завдання збережено.");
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
        scheduledAt: moveTaskDate(task.scheduledAt, day),
      });
      const updated = await reload();
      if (selected?.id === id)
        setSelected(updated.find((t) => t.id === id) || null);
      setNotice("Дату змінено. Час збережено.");
    });
  }
  const visible = tasks.filter((t) => filter === "all" || t.kind === filter);
  function card(task: PlannerTask) {
    return (
      <button
        key={task.id}
        type="button"
        disabled={busy}
        draggable={!busy && !dirty}
        onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
        onClick={() => choose(task)}
        className={`ap-card ap-status-${task.status}`}
      >
        <span>
          {task.scheduledAt
            ? kyivDateTime(task.scheduledAt).slice(11)
            : "Без дати"}{" "}
          · {task.platform}
        </span>
        <strong>{task.title}</strong>
        <span>
          {kindLabels[task.kind]} · {statusLabels[task.status]}
        </span>
        {assets
          .filter((a) => a.taskId === task.id)
          .slice(0, 1)
          .map((a) => (
            <img
              key={a.id}
              className="ap-card-image"
              src={endpoint + "assets/" + a.id}
              alt="Скрін"
              loading="lazy"
            />
          ))}
      </button>
    );
  }
  return {
    tasks,
    setTasks,
    entries,
    assets,
    ready,
    error,
    notice,
    busy,
    month,
    setMonth,
    view,
    setView,
    selected,
    setSelected,
    dirty,
    setDirty,
    filter,
    setFilter,
    entry,
    setEntry,
    entryKind,
    setEntryKind,
    reload,
    run,
    choose,
    change,
    save,
    drop,
    visible,
    card,
    setError,
    setNotice,
  };
}
type Controller = ReturnType<typeof usePlanner>;
function PlanBoard({ controller }: { controller: Controller }) {
  const { view, month, visible, card, drop, choose } = controller;
  return (
    <>
      {" "}
      {view === "calendar" ? (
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
                className={`ap-day${day.startsWith(month) ? "" : " ap-outside"}`}
                aria-label={day}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void drop(e.dataTransfer.getData("text/plain"), day);
                }}
              >
                <button
                  className="ap-day-number"
                  aria-label={`Додати на ${day}`}
                  onClick={() =>
                    choose({ ...blank(), scheduledAt: moveTaskDate("", day) })
                  }
                >
                  {Number(day.slice(8))}
                </button>
                {visible
                  .filter(
                    (t) =>
                      t.scheduledAt &&
                      kyivDateTime(t.scheduledAt).slice(0, 10) === day,
                  )
                  .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
                  .map(card)}
              </section>
            ))}
          </div>
          <h2>Без дати</h2>
          <div className="ap-unscheduled">
            {visible.filter((t) => !t.scheduledAt).map(card)}
          </div>
          <p>Перетягни картку на день. Точний час можна змінити в редакторі.</p>
        </>
      ) : (
        <div className="ap-list">
          {visible.length ? (
            visible
              .slice()
              .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
              .map((t) => (
                <div key={t.id}>
                  <p>
                    {t.scheduledAt
                      ? kyivDateTime(t.scheduledAt).replace("T", " ")
                      : "Без дати"}
                  </p>
                  {card(t)}
                </div>
              ))
          ) : (
            <p>Завдань ще немає. Створи перше.</p>
          )}
        </div>
      )}
    </>
  );
}
function TaskEditor({
  controller,
  selected,
}: {
  controller: Controller;
  selected: PlannerTask;
}) {
  const {
    dirty,
    busy,
    choose,
    change,
    setError,
    save,
    run,
    entries,
    setNotice,
    reload,
    setSelected,
    setDirty,
    assets,
    entry,
    setEntry,
    entryKind,
    setEntryKind,
  } = controller;
  return (
    <section className="ap-editor" aria-label="Редактор завдання">
      <div className="ap-tools">
        <h2>
          {selected.id ? "Завдання" : "Нове завдання"}
          {dirty ? " *" : ""}
        </h2>
        <button disabled={busy} onClick={() => choose(null)}>
          Закрити
        </button>
      </div>
      <fieldset disabled={busy}>
        <label>
          Назва
          <input
            value={selected.title}
            maxLength={200}
            onChange={(e) => change({ title: e.target.value })}
          />
        </label>
        <div className="ap-fields">
          <label>
            Тип
            <select
              value={selected.kind}
              onChange={(e) =>
                change({ kind: e.target.value as PlannerTask["kind"] })
              }
            >
              {taskKinds.map((k) => (
                <option key={k} value={k}>
                  {kindLabels[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Платформа
            <input
              list="ap-platforms"
              value={selected.platform}
              maxLength={80}
              onChange={(e) => change({ platform: e.target.value })}
            />
            <datalist id="ap-platforms">
              <option>Threads</option>
              <option>Instagram</option>
              <option>LinkedIn</option>
              <option>Facebook</option>
              <option>X</option>
            </datalist>
          </label>
          <label>
            Статус
            <select
              value={selected.status}
              onChange={(e) =>
                change({ status: e.target.value as PlannerTask["status"] })
              }
            >
              {taskStatuses.map((s) => (
                <option key={s} value={s}>
                  {statusLabels[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Дата й час · Київ
            <input
              type="datetime-local"
              value={kyivDateTime(selected.scheduledAt)}
              onChange={(e) => {
                try {
                  change({ scheduledAt: scheduledIso(e.target.value) });
                } catch (err) {
                  setError((err as Error).message);
                }
              }}
            />
          </label>
        </div>
        <label>
          Посилання на пост, коментар або пошук
          <input
            type="url"
            value={selected.url}
            maxLength={2000}
            onChange={(e) => change({ url: e.target.value })}
          />
        </label>
        <label>
          Інструкції для AI
          <textarea
            rows={6}
            value={selected.instructions}
            maxLength={20000}
            onChange={(e) => change({ instructions: e.target.value })}
          />
        </label>
        <label>
          Текст поста / запланована відповідь
          <textarea
            rows={6}
            value={selected.draft}
            maxLength={20000}
            onChange={(e) => change({ draft: e.target.value })}
          />
        </label>
        <div className="ap-tools">
          <button
            onClick={save}
            disabled={!selected.title.trim() || !selected.platform.trim()}
          >
            Зберегти
          </button>
          <button
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(
                  taskInstructions(selected, entries),
                );
                setNotice(
                  "Інструкції скопійовано. Скріни доступні окремо в завданні.",
                );
              })
            }
          >
            Копіювати для AI
          </button>
          {selected.id && (
            <button
              className="ap-delete"
              onClick={() => {
                if (window.confirm("Видалити завдання, звіти та скріни?"))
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
            <h3>Скріни та докази</h3>
            <label>
              Додати PNG / JPEG / WebP · до 500 КБ
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  void run(async () => {
                    if (file.size > 500000)
                      throw new Error("Максимальний розмір — 500 КБ.");
                    const res = await fetch(
                      endpoint + "tasks/" + selected.id + "?attachment=1",
                      {
                        method: "POST",
                        body: file,
                        credentials: "same-origin",
                      },
                    );
                    if (!res.ok) throw new Error((await res.json()).error);
                    await reload();
                  });
                }}
              />
            </label>
            <div className="ap-assets">
              {assets
                .filter((a) => a.taskId === selected.id)
                .map((a) => (
                  <div key={a.id}>
                    <a
                      href={endpoint + "assets/" + a.id}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={endpoint + "assets/" + a.id}
                        alt="Скрін завдання"
                        loading="lazy"
                      />
                    </a>
                    <button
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
            <h3>Звіти AI та правки</h3>
            <label>
              Тип запису
              <select
                value={entryKind}
                onChange={(e) =>
                  setEntryKind(e.target.value as "report" | "change")
                }
              >
                <option value="report">Звіт AI</option>
                <option value="change">Інструкції на правки</option>
              </select>
            </label>
            <label>
              Текст запису
              <textarea
                rows={5}
                value={entry}
                maxLength={20000}
                onChange={(e) => setEntry(e.target.value)}
                placeholder="Що зроблено, докази, наступні кроки або необхідні зміни"
              />
            </label>
            <button
              disabled={!entry.trim()}
              onClick={() =>
                run(async () => {
                  await api("tasks/" + selected.id, "POST", {
                    kind: entryKind,
                    text: entry,
                  });
                  setEntry("");
                  await reload();
                })
              }
            >
              Додати запис
            </button>
            <div className="ap-history">
              {entries
                .filter((e) => e.taskId === selected.id)
                .slice()
                .reverse()
                .map((e) => (
                  <article key={e.id}>
                    <strong>
                      {e.kind === "report" ? "Звіт AI" : "Правки"}
                    </strong>
                    <time dateTime={e.createdAt}>
                      {kyivDateTime(e.createdAt).replace("T", " ")}
                    </time>
                    <p>{e.text}</p>
                  </article>
                ))}
            </div>
          </>
        )}
      </fieldset>
    </section>
  );
}
export default function Planner() {
  const controller = usePlanner();
  const {
    ready,
    error,
    notice,
    busy,
    choose,
    month,
    setMonth,
    filter,
    setFilter,
    view,
    setView,
    dirty,
    run,
    reload,
    selected,
    setSelected,
  } = controller;
  if (!ready)
    return (
      <main className="ap">
        <Link href="/">GimmeJob</Link>
        <h1>AI-планувальник</h1>
        <p role="status">{error || "Перевірка доступу…"}</p>
      </main>
    );
  return (
    <main className="ap" lang="uk">
      <header className="ap-header">
        <div>
          <Link href="/">GimmeJob</Link>
          <h1>AI-планувальник</h1>
          <p>Приватні інструкції, плани та звіти AI · Час: Київ</p>
        </div>
        <button disabled={busy} onClick={() => choose(blank())}>
          Нове завдання
        </button>
      </header>
      <p className="ap-note">
        Календар узгоджує роботу з AI. Виконання та публікації фіксуються у
        звітах вручну.
      </p>
      {error && (
        <p role="alert" className="ap-error">
          {error}
        </p>
      )}
      <p role="status">{notice}</p>
      <div className="ap-tools">
        <label>
          Місяць
          <input
            type="month"
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
          />
        </label>
        <label>
          Тип
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">Усі</option>
            {taskKinds.map((k) => (
              <option key={k} value={k}>
                {kindLabels[k]}
              </option>
            ))}
          </select>
        </label>
        <button
          aria-pressed={view === "calendar"}
          onClick={() => setView("calendar")}
        >
          Календар
        </button>
        <button aria-pressed={view === "list"} onClick={() => setView("list")}>
          Список
        </button>
        <button
          disabled={busy || dirty}
          onClick={() =>
            run(async () => {
              const updated = await reload();
              if (selected?.id)
                setSelected(updated.find((t) => t.id === selected.id) || null);
            })
          }
        >
          Оновити
        </button>
      </div>
      <div className={`ap-workspace${selected ? " ap-editing" : ""}`}>
        <section aria-label="План завдань" className="ap-plan">
          <PlanBoard controller={controller} />
        </section>
        {selected && <TaskEditor controller={controller} selected={selected} />}
      </div>
    </main>
  );
}
