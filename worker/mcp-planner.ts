import { validateTask } from "./admin-planner.ts";
import {
  channelKeys,
  channelStates,
  describeChanges,
  kyivDateTime,
  plannerSummary,
  taskDay,
  taskKinds,
  taskStatuses,
  type PlannerTask,
} from "../app/admin/planner-model.ts";

/**
 * Planner tools for AI agents on the private MCP endpoint.
 *
 * The planner belongs to the site owner (the account in legacy_workspace_claims id=1), the same
 * account that may open /admin. An agent proposes and reports; the owner approves:
 * an agent may set only "idea" or "review", never "changes", "planned" or "done", cannot edit
 * finished tasks, and cannot delete tasks or screenshots.
 */

type Json = Record<string, unknown>;
type PlannerDb = Pick<D1Database, "prepare" | "batch">;
type TaskData = Omit<PlannerTask, "id" | "version" | "updatedAt">;
type TaskRow = { id: string; data: string; version: number; updated_at: string };
export type PlannerContext = { multiUser: boolean; userId: string | null };

export const PLANNER_TOOL_NAMES = ["planner_list", "planner_get", "planner_create", "planner_update", "planner_report"] as const;
export type PlannerToolName = (typeof PLANNER_TOOL_NAMES)[number];
/** Statuses an agent may set. "changes", "planned" (approved) and "done" belong to the owner. */
export const AGENT_STATUSES = ["idea", "review"] as const;
export const AGENT_AUTHORS = ["claude", "chatgpt"] as const;
const AUTHOR_LABELS: Record<(typeof AGENT_AUTHORS)[number], string> = { claude: "Claude", chatgpt: "ChatGPT" };
const CONTENT_FIELDS = ["title", "kind", "platform", "scheduledAt", "instructions", "draft", "url"] as const;

export class PlannerToolError extends Error {}

const idSchema = { type: "string", pattern: "^[a-f0-9-]{36}$", description: "Planner task id." };
const authorSchema = { type: "string", enum: [...AGENT_AUTHORS], default: "claude", description: "Which agent is writing." };
const taskFieldSchemas = {
  title: { type: "string", minLength: 1, maxLength: 200 },
  kind: { type: "string", enum: [...taskKinds] },
  platform: { type: "string", minLength: 1, maxLength: 80, description: "Where the work happens, e.g. Instagram, Threads, Сайт." },
  scheduled_at: { type: "string", maxLength: 40, description: "ISO 8601 with an offset, e.g. 2026-12-05T19:00:00+02:00. Empty string clears the date." },
  instructions: { type: "string", maxLength: 20000 },
  draft: { type: "string", maxLength: 20000 },
  url: { type: "string", maxLength: 2000, description: "HTTP(S) link, or empty." },
  channels: {
    type: "object", additionalProperties: false,
    properties: Object.fromEntries(channelKeys.map((key) => [key, { type: "string", enum: ["", ...channelStates] }])),
    description: "Per-channel state; empty string removes a channel.",
  },
  status: { type: "string", enum: [...AGENT_STATUSES], description: "Agents may set only idea or review; the owner approves." },
};

export const PLANNER_TOOLS = [
  {
    name: "planner_list",
    description: "List the owner's private GimmeJob planner tasks with counters (waiting for OK, changes requested, overdue, today, 7 days). Dates are Kyiv days.",
    inputSchema: { type: "object", additionalProperties: false, properties: {
      status: { type: "array", items: { type: "string", enum: [...taskStatuses] }, maxItems: 5 },
      from: { type: "string", pattern: "^\\d{4}-\\d\\d-\\d\\d$", description: "First Kyiv day, inclusive. Undated tasks are excluded when from or to is set." },
      to: { type: "string", pattern: "^\\d{4}-\\d\\d-\\d\\d$", description: "Last Kyiv day, inclusive." },
      limit: { type: "integer", minimum: 1, maximum: 200, default: 100 },
    } },
  },
  {
    name: "planner_get",
    description: "Read one planner task in full: instructions, draft, channels, reports, change requests and change history.",
    inputSchema: { type: "object", additionalProperties: false, required: ["id"], properties: { id: idSchema } },
  },
  {
    name: "planner_create",
    description: "Create a planner task as an idea or as a proposal waiting for the owner's OK. Nothing is approved by creating it.",
    inputSchema: { type: "object", additionalProperties: false, required: ["title", "kind", "platform"], properties: {
      ...taskFieldSchemas, author: authorSchema,
    } },
  },
  {
    name: "planner_update",
    description: "Update a planner task with optimistic locking (pass the version you read). Editing the content of an approved task sends it back for the owner's OK. Finished tasks are read-only.",
    inputSchema: { type: "object", additionalProperties: false, required: ["id", "version"], properties: {
      id: idSchema, version: { type: "integer", minimum: 1 }, ...taskFieldSchemas, author: authorSchema,
    } },
  },
  {
    name: "planner_report",
    description: "Add a report to a planner task: what was done, links and evidence, what remains.",
    inputSchema: { type: "object", additionalProperties: false, required: ["id", "text"], properties: {
      id: idSchema, text: { type: "string", minLength: 1, maxLength: 20000 }, author: authorSchema,
    } },
  },
] as const;

export function isPlannerTool(name: string): name is PlannerToolName {
  return (PLANNER_TOOL_NAMES as readonly string[]).includes(name);
}

function args(raw: unknown, allowed: readonly string[]): Json {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) throw new PlannerToolError("Invalid tool arguments: expected an object.");
  const unknown = Object.keys(raw).filter((key) => !allowed.includes(key));
  if (unknown.length) throw new PlannerToolError(`Invalid tool arguments: unknown field ${unknown.join(", ")}.`);
  return raw as Json;
}
function taskId(value: unknown): string {
  if (typeof value !== "string" || !/^[a-f0-9-]{36}$/.test(value)) throw new PlannerToolError("Invalid tool arguments: id.");
  return value;
}
function author(value: unknown): (typeof AGENT_AUTHORS)[number] {
  if (value === undefined) return "claude";
  if (!(AGENT_AUTHORS as readonly unknown[]).includes(value)) throw new PlannerToolError("Invalid tool arguments: author must be claude or chatgpt.");
  return value as (typeof AGENT_AUTHORS)[number];
}
function agentStatus(value: unknown): (typeof AGENT_STATUSES)[number] {
  if (!(AGENT_STATUSES as readonly unknown[]).includes(value)) {
    throw new PlannerToolError("Агент може ставити лише статус «Ідея» або «Чекає OK». Погоджує, повертає на правки й закриває власник.");
  }
  return value as (typeof AGENT_STATUSES)[number];
}
function day(value: unknown, name: string): string {
  if (value === undefined) return "";
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value)) throw new PlannerToolError(`Invalid tool arguments: ${name} must be YYYY-MM-DD.`);
  return value;
}

/** Maps tool arguments (snake_case) onto the stored task shape, keeping fields that were not sent. */
function mergeFields(base: Partial<TaskData>, input: Json): Json {
  const merged: Json = { ...base };
  for (const key of ["title", "kind", "platform", "instructions", "draft", "url"] as const) {
    if (input[key] !== undefined) merged[key] = input[key];
  }
  if (input.scheduled_at !== undefined) merged.scheduledAt = input.scheduled_at;
  if (input.channels !== undefined) {
    if (!input.channels || typeof input.channels !== "object" || Array.isArray(input.channels)) {
      throw new PlannerToolError("Некоректні канали.");
    }
    merged.channels = { ...(base.channels ?? {}), ...(input.channels as Json) };
  }
  return merged;
}
function validated(input: Json): TaskData {
  try {
    return validateTask({ instructions: "", draft: "", url: "", scheduledAt: "", ...input }) as TaskData;
  } catch (error) {
    throw new PlannerToolError(error instanceof Error ? error.message : "Перевір поля завдання.");
  }
}

async function requireOwner(db: PlannerDb, context: PlannerContext): Promise<string> {
  if (!context.multiUser) throw new PlannerToolError("Планер працює лише в багатокористувацькому режимі сайту.");
  const claim = await db.prepare("SELECT user_id FROM legacy_workspace_claims WHERE id = 1 LIMIT 1").first<{ user_id: string }>();
  if (!context.userId || !claim?.user_id || claim.user_id !== context.userId) {
    throw new PlannerToolError("Планер доступний лише власнику сайту. Вкажи email власника в GIMMEJOB_MCP_USER_EMAIL.");
  }
  return context.userId;
}
async function loadTask(db: PlannerDb, userId: string, id: string): Promise<TaskRow> {
  const row = await db.prepare("SELECT id,data,version,updated_at FROM admin_planner_tasks WHERE id = ? AND user_id = ?")
    .bind(id, userId).first<TaskRow>();
  if (!row) throw new PlannerToolError("Завдання не знайдено.");
  return row;
}
function presentTask(row: TaskRow, full: boolean) {
  const data = JSON.parse(row.data) as TaskData;
  const summary = {
    id: row.id, version: row.version, updatedAt: row.updated_at, title: data.title, kind: data.kind, status: data.status,
    platform: data.platform, scheduledAt: data.scheduledAt || null,
    scheduledKyiv: data.scheduledAt ? kyivDateTime(data.scheduledAt).replace("T", " ") : null,
    channels: data.channels ?? {}, url: data.url || null,
  };
  return full ? { ...summary, instructions: data.instructions, draft: data.draft } : summary;
}
function event(db: PlannerDb, userId: string, id: string, who: (typeof AGENT_AUTHORS)[number], text: string) {
  return db.prepare("INSERT INTO admin_planner_events (id,task_id,user_id,text,created_at) VALUES (?,?,?,?,?)")
    .bind(crypto.randomUUID(), id, userId, `${AUTHOR_LABELS[who]}: ${text}`, new Date().toISOString());
}

async function listTasks(db: PlannerDb, userId: string, raw: unknown) {
  const input = args(raw, ["status", "from", "to", "limit"]);
  const statuses = input.status === undefined ? [] : input.status;
  if (!Array.isArray(statuses) || statuses.some((status) => !(taskStatuses as readonly unknown[]).includes(status))) {
    throw new PlannerToolError("Invalid tool arguments: status.");
  }
  const from = day(input.from, "from");
  const to = day(input.to, "to");
  const limit = input.limit === undefined ? 100 : input.limit;
  if (!Number.isInteger(limit) || (limit as number) < 1 || (limit as number) > 200) throw new PlannerToolError("Invalid tool arguments: limit.");
  const rows = (await db.prepare("SELECT id,data,version,updated_at FROM admin_planner_tasks WHERE user_id = ?").bind(userId).all<TaskRow>()).results;
  const all = rows.map((row) => ({ ...(JSON.parse(row.data) as TaskData), id: row.id, version: row.version, updatedAt: row.updated_at, row }));
  const selected = all.filter((task) => {
    if (statuses.length && !statuses.includes(task.status)) return false;
    if (!from && !to) return true;
    const taskDate = taskDay(task);
    return Boolean(taskDate) && (!from || taskDate >= from) && (!to || taskDate <= to);
  });
  selected.sort((left, right) => (left.scheduledAt || "9999").localeCompare(right.scheduledAt || "9999") || left.title.localeCompare(right.title));
  return {
    summary: plannerSummary(all, new Date()),
    total: selected.length,
    tasks: selected.slice(0, limit as number).map((task) => presentTask(task.row, false)),
  };
}

async function getTask(db: PlannerDb, userId: string, raw: unknown) {
  const id = taskId(args(raw, ["id"]).id);
  const row = await loadTask(db, userId, id);
  const [entries, events, assets] = await Promise.all([
    db.prepare("SELECT id,kind,author,text,created_at AS createdAt FROM admin_planner_entries WHERE task_id = ? AND user_id = ? ORDER BY created_at")
      .bind(id, userId).all(),
    db.prepare("SELECT id,text,created_at AS createdAt FROM admin_planner_events WHERE task_id = ? AND user_id = ? ORDER BY created_at")
      .bind(id, userId).all(),
    db.prepare("SELECT id,name,created_at AS createdAt FROM admin_planner_assets WHERE task_id = ? AND user_id = ? ORDER BY created_at")
      .bind(id, userId).all(),
  ]);
  return { task: presentTask(row, true), entries: entries.results, events: events.results, screenshots: assets.results };
}

async function createTask(db: PlannerDb, userId: string, raw: unknown) {
  const input = args(raw, [...Object.keys(taskFieldSchemas), "author"]);
  const who = author(input.author);
  const status = input.status === undefined ? "idea" : agentStatus(input.status);
  const task = validated({ ...mergeFields({}, input), status });
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare("INSERT INTO admin_planner_tasks (id,user_id,data,version,updated_at) VALUES (?,?,?,1,?)")
      .bind(id, userId, JSON.stringify(task), new Date().toISOString()),
    event(db, userId, id, who, "Створено"),
  ]);
  return { id, version: 1, status: task.status };
}

async function updateTask(db: PlannerDb, userId: string, raw: unknown) {
  const input = args(raw, ["id", "version", ...Object.keys(taskFieldSchemas), "author"]);
  const id = taskId(input.id);
  const who = author(input.author);
  if (!Number.isInteger(input.version)) throw new PlannerToolError("Invalid tool arguments: version.");
  const row = await loadTask(db, userId, id);
  const before = JSON.parse(row.data) as TaskData;
  if (before.status === "done") throw new PlannerToolError("Завдання вже «Готово». Змінити його може лише власник.");
  const candidate = validated({ ...mergeFields(before, input), status: before.status });
  const contentChanged = CONTENT_FIELDS.some((key) => (candidate[key] ?? "") !== (before[key] ?? ""));
  // Changing what the owner approved withdraws the approval.
  let status: TaskData["status"] = input.status === undefined ? before.status : agentStatus(input.status);
  if (input.status === undefined && before.status === "planned" && contentChanged) status = "review";
  const task: TaskData = { ...candidate, status };
  const changes = describeChanges(before, task);
  if (!changes.length) return { id, version: row.version, status: task.status, changed: false };
  const result = await db.prepare("UPDATE admin_planner_tasks SET data = ?,version = version + 1,updated_at = ? WHERE id = ? AND user_id = ? AND version = ?")
    .bind(JSON.stringify(task), new Date().toISOString(), id, userId, input.version).run();
  if (!result.meta.changes) throw new PlannerToolError("Завдання змінилось після читання. Прочитай його знову через planner_get і повтори зміну.");
  await event(db, userId, id, who, changes.join(" · ")).run();
  return { id, version: (input.version as number) + 1, status: task.status, changed: true, changes };
}

async function addReport(db: PlannerDb, userId: string, raw: unknown) {
  const input = args(raw, ["id", "text", "author"]);
  const id = taskId(input.id);
  const who = author(input.author);
  if (typeof input.text !== "string" || !input.text.trim() || input.text.length > 20000) {
    throw new PlannerToolError("Invalid tool arguments: text must be 1–20000 characters.");
  }
  await loadTask(db, userId, id);
  await db.prepare("INSERT INTO admin_planner_entries (id,task_id,user_id,kind,text,created_at,author) VALUES (?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), id, userId, "report", input.text.trim(), new Date().toISOString(), who).run();
  return { id, reported: true };
}

export async function callPlannerTool(db: PlannerDb, context: PlannerContext, name: PlannerToolName, raw: unknown): Promise<Json> {
  const userId = await requireOwner(db, context);
  if (name === "planner_list") return listTasks(db, userId, raw);
  if (name === "planner_get") return getTask(db, userId, raw);
  if (name === "planner_create") return createTask(db, userId, raw);
  if (name === "planner_update") return updateTask(db, userId, raw);
  return addReport(db, userId, raw);
}
