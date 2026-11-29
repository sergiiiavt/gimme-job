export const taskKinds = ["post", "reply", "research", "dev", "other"] as const;
export const taskStatuses = [
  "idea",
  "review",
  "changes",
  "planned",
  "done",
] as const;
export const channelKeys = [
  "instagram",
  "threads",
  "youtube",
  "telegram",
  "linkedin",
  "dou",
] as const;
export const channelStates = ["todo", "scheduled", "published", "skipped"] as const;
export const entryAuthors = ["claude", "chatgpt", "owner"] as const;
export type ChannelKey = (typeof channelKeys)[number];
export type ChannelState = (typeof channelStates)[number];
export type PlannerChannels = Partial<Record<ChannelKey, ChannelState>>;
export type PlannerTask = {
  id: string;
  title: string;
  kind: (typeof taskKinds)[number];
  platform: string;
  status: (typeof taskStatuses)[number];
  scheduledAt: string;
  instructions: string;
  draft: string;
  url: string;
  channels?: PlannerChannels;
  version: number;
  updatedAt: string;
};
export type PlannerEntry = {
  id: string;
  taskId: string;
  kind: "report" | "change";
  author?: string;
  text: string;
  createdAt: string;
};
export type PlannerEvent = {
  id: string;
  taskId: string;
  text: string;
  createdAt: string;
};
export type PlannerAsset = {
  id: string;
  taskId: string;
  name: string;
  createdAt: string;
};
export type QuickFilter = "review" | "changes" | "overdue" | "today" | "week";
export const kindLabels = {
  post: "Пост",
  reply: "Відповіді",
  research: "Аналіз",
  dev: "Сайт / код",
  other: "Інше",
};
export const statusLabels = {
  idea: "Ідея",
  review: "Чекає OK",
  changes: "Правки",
  planned: "Погоджено",
  done: "Готово",
};
export const channelLabels = {
  instagram: "IG",
  threads: "Threads",
  youtube: "YT",
  telegram: "TG",
  linkedin: "LinkedIn",
  dou: "DOU",
};
export const channelStateLabels = {
  todo: "треба",
  scheduled: "у черзі",
  published: "вийшов",
  skipped: "пропуск",
};
export const channelStateMarks = {
  todo: "○",
  scheduled: "⏱",
  published: "✓",
  skipped: "–",
};
export const authorLabels = { claude: "Claude", chatgpt: "ChatGPT", owner: "Я" };
const DAY_MS = 86400000;
function partsIn(value: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv",
    hourCycle: "h23",
    ...options,
  }).formatToParts(new Date(value));
}
export function kyivDateTime(value: string): string {
  if (!value) return "";
  const parts = partsIn(value, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
/** Short Kyiv wall time ("01.12 10:00"); unparseable values are returned unchanged. */
export function kyivLabel(value: string): string {
  if (!value) return "";
  if (!Number.isFinite(Date.parse(value))) return value;
  const wall = kyivDateTime(value);
  return `${wall.slice(8, 10)}.${wall.slice(5, 7)} ${wall.slice(11, 16)}`;
}
export function scheduledIso(wall: string): string {
  if (!wall) return "";
  const guess = Date.parse(`${wall}:00Z`);
  for (const hours of [2, 3]) {
    const iso = new Date(guess - hours * 3600000).toISOString();
    if (kyivDateTime(iso) === wall) return iso;
  }
  throw new Error("Цей час не існує через переведення годинника. Обери інший.");
}
export function moveTaskDate(value: string, day: string): string {
  return scheduledIso(
    `${day}T${value ? kyivDateTime(value).slice(11, 16) : "10:00"}`,
  );
}
export function taskDay(task: Pick<PlannerTask, "scheduledAt">): string {
  return task.scheduledAt ? kyivDateTime(task.scheduledAt).slice(0, 10) : "";
}
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}
export function isOverdue(task: PlannerTask, now: Date): boolean {
  return (
    Boolean(task.scheduledAt) &&
    task.status !== "done" &&
    Date.parse(task.scheduledAt) < now.getTime()
  );
}
export function matchesQuick(
  task: PlannerTask,
  quick: QuickFilter | "",
  now: Date,
): boolean {
  if (!quick) return true;
  if (quick === "review" || quick === "changes") return task.status === quick;
  if (quick === "overdue") return isOverdue(task, now);
  const today = kyivDateTime(now.toISOString()).slice(0, 10);
  const day = taskDay(task);
  if (!day || task.status === "done") return false;
  if (quick === "today") return day === today;
  return day >= today && day < addDays(today, 7);
}
export function plannerSummary(tasks: PlannerTask[], now: Date) {
  const count = (quick: QuickFilter) =>
    tasks.filter((t) => matchesQuick(t, quick, now)).length;
  return {
    review: count("review"),
    changes: count("changes"),
    overdue: count("overdue"),
    today: count("today"),
    week: count("week"),
  };
}
const weekday = new Intl.DateTimeFormat("uk-UA", {
  weekday: "short",
  timeZone: "UTC",
});
export function dayLabel(day: string, today: string): string {
  const date = `${day.slice(8, 10)}.${day.slice(5, 7)}`;
  const name = weekday.format(new Date(`${day}T12:00:00Z`));
  if (day === today) return `Сьогодні · ${name} ${date}`;
  if (day === addDays(today, 1)) return `Завтра · ${name} ${date}`;
  return `${name} ${date}`;
}
export type AgendaGroup = { key: string; label: string; tasks: PlannerTask[] };
/**
 * Overdue work first, then today onwards by Kyiv day, then undated work.
 * Finished tasks from previous days stay in the calendar but leave the agenda.
 */
export function agendaGroups(tasks: PlannerTask[], now: Date): AgendaGroup[] {
  const today = kyivDateTime(now.toISOString()).slice(0, 10);
  const byTime = (a: PlannerTask, b: PlannerTask) =>
    a.scheduledAt.localeCompare(b.scheduledAt);
  const groups: AgendaGroup[] = [];
  const overdue = tasks.filter((t) => isOverdue(t, now) && taskDay(t) < today);
  overdue.sort(byTime);
  if (overdue.length) groups.push({ key: "overdue", label: "Прострочено", tasks: overdue });
  const days = new Map<string, PlannerTask[]>();
  for (const task of tasks) {
    const day = taskDay(task);
    if (!day || day < today) continue;
    days.set(day, [...(days.get(day) ?? []), task]);
  }
  const sortedDays = [...days.keys()];
  sortedDays.sort((a, b) => a.localeCompare(b));
  for (const day of sortedDays) {
    const dayTasks = days.get(day) ?? [];
    dayTasks.sort(byTime);
    groups.push({ key: day, label: dayLabel(day, today), tasks: dayTasks });
  }
  const undated = tasks.filter((t) => !t.scheduledAt);
  if (undated.length) groups.push({ key: "undated", label: "Без дати", tasks: undated });
  return groups;
}
export function channelList(channels: PlannerChannels | undefined) {
  return channelKeys
    .filter((key) => channels?.[key])
    .map((key) => ({
      key,
      label: channelLabels[key],
      state: channels?.[key] as ChannelState,
    }));
}
export function channelBadges(channels: PlannerChannels | undefined): string {
  return channelList(channels)
    .map((c) => `${c.label} ${channelStateMarks[c.state]}`)
    .join("  ");
}
function labelOf(labels: Record<string, string>, value: unknown): string {
  return labels[String(value)] ?? "—";
}
function channelChanges(before: PlannerChannels | undefined, after: PlannerChannels | undefined): string[] {
  return channelKeys
    .filter((key) => before?.[key] !== after?.[key])
    .map(
      (key) =>
        `${channelLabels[key]}: ${labelOf(channelStateLabels, before?.[key])} → ${labelOf(channelStateLabels, after?.[key])}`,
    );
}
function textChanges(before: Partial<PlannerTask>, after: Partial<PlannerTask>): string[] {
  const fields: [keyof PlannerTask, string][] = [
    ["draft", "Оновлено текст"],
    ["instructions", "Оновлено інструкції"],
    ["url", "Оновлено посилання"],
  ];
  return fields.filter(([key]) => (before[key] ?? "") !== (after[key] ?? "")).map(([, text]) => text);
}
/** Human-readable diff of the fields the owner tracks, newest value last. */
export function describeChanges(
  before: Partial<PlannerTask>,
  after: Partial<PlannerTask>,
): string[] {
  const changes: string[] = [];
  if (before.status !== after.status)
    changes.push(`Статус: ${labelOf(statusLabels, before.status)} → ${labelOf(statusLabels, after.status)}`);
  const from = before.scheduledAt ?? "";
  const to = after.scheduledAt ?? "";
  if (from !== to) changes.push(`Час: ${kyivLabel(from) || "без дати"} → ${kyivLabel(to) || "без дати"}`);
  if (before.title !== after.title) changes.push(`Назва: «${after.title ?? ""}»`);
  if (before.kind !== after.kind) changes.push(`Тип: ${labelOf(kindLabels, after.kind)}`);
  if (before.platform !== after.platform) changes.push(`Де: ${after.platform ?? ""}`);
  return [...changes, ...channelChanges(before.channels, after.channels), ...textChanges(before, after)];
}
function entryHeading(e: PlannerEntry): string {
  const kind = e.kind === "report" ? "Звіт" : "Правки";
  const author = authorLabels[e.author as keyof typeof authorLabels];
  return [kyivLabel(e.createdAt), author ? `${kind} · ${author}` : kind].join(" · ");
}
export function taskInstructions(
  task: PlannerTask,
  entries: PlannerEntry[],
): string {
  const channels = channelList(task.channels)
    .map((c) => `${c.label}: ${channelStateLabels[c.state]}`)
    .join("; ");
  return [
    `# ${task.title}`,
    `Тип: ${kindLabels[task.kind]} · ${task.platform}`,
    `Статус: ${statusLabels[task.status]}`,
    `Час (Київ): ${task.scheduledAt ? kyivDateTime(task.scheduledAt).replace("T", " ") : "без дати"}`,
    ...(channels ? [`Канали: ${channels}`] : []),
    `Посилання: ${task.url || "немає"}`,
    "\n## Інструкції",
    task.instructions,
    "\n## Чернетка",
    task.draft,
    "\n## Історія",
    ...entries
      .filter((e) => e.taskId === task.id)
      .map((e) => `${entryHeading(e)}\n${e.text}`),
    "\nПоверни звіт: що зроблено; посилання та докази; що залишається; запропоновані зміни. Не вважай заплановане виконаним.",
  ].join("\n");
}
