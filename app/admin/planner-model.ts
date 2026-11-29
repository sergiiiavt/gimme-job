export const taskKinds = ["post", "reply", "research"] as const;
export const taskStatuses = [
  "idea",
  "planned",
  "review",
  "changes",
  "done",
] as const;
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
  version: number;
  updatedAt: string;
};
export type PlannerEntry = {
  id: string;
  taskId: string;
  kind: "report" | "change";
  text: string;
  createdAt: string;
};
export type PlannerAsset = {
  id: string;
  taskId: string;
  name: string;
  createdAt: string;
};
export const kindLabels = {
  post: "Пост",
  reply: "Відповідь",
  research: "Пошук",
};
export const statusLabels = {
  idea: "Ідея",
  planned: "Заплановано",
  review: "На перевірці",
  changes: "Потрібні правки",
  done: "Виконано",
};
export function taskInstructions(
  task: PlannerTask,
  entries: PlannerEntry[],
): string {
  return [
    `# ${task.title}`,
    `Тип: ${kindLabels[task.kind]} · ${task.platform}`,
    `Статус: ${statusLabels[task.status]}`,
    `Заплановано: ${task.scheduledAt || "Без дати"} (час із часовим поясом)`,
    `Посилання: ${task.url || "—"}`,
    "\n## Інструкції",
    task.instructions,
    "\n## Чернетка",
    task.draft,
    "\n## Історія",
    ...entries
      .filter((e) => e.taskId === task.id)
      .map(
        (e) =>
          `${e.createdAt} · ${e.kind === "report" ? "Звіт AI" : "Правки"}\n${e.text}`,
      ),
    "\nПоверни звіт: що зроблено; посилання та докази; що залишається; запропоновані зміни. Не вважай заплановане виконаним.",
  ].join("\n");
}
export function kyivDateTime(value: string): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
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
