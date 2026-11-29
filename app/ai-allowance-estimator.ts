import { models, providerOptions, taskOptions, type AiProvider } from "../content/llm-testing/ai-model-reference";

export type AllowanceScope = Readonly<{
  provider: AiProvider;
  plan: string;
  surface: string;
  speed: string;
  window: "five-hour" | "weekly" | "monthly";
  task: string;
}>;
export type AllowanceSample = AllowanceScope & Readonly<{
  id: string;
  model: string;
  effort: string;
  before: number;
  after: number;
  attempts: number;
  completed: number;
  recordedAt: string;
}>;
export const allowanceStorageKey = "gimmejob.ai-allowance.v1";
export const sampleLimit = 100;

function percentage(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 100;
}

export function sampleError(sample: AllowanceSample): "meter" | "reset" | "tasks" | "selection" | null {
  if (!percentage(sample.before) || !percentage(sample.after)) return "meter";
  if (sample.after < sample.before) return "reset";
  if (!Number.isInteger(sample.attempts) || sample.attempts < 1 || sample.attempts > 1000
    || !Number.isInteger(sample.completed) || sample.completed < 0 || sample.completed > sample.attempts) return "tasks";
  const options = providerOptions[sample.provider];
  const model = models.find((candidate) => candidate.id === sample.model && candidate.provider === sample.provider);
  if (!options || !model || !(model.efforts as readonly string[]).includes(sample.effort)
    || !(options.plans as readonly string[]).includes(sample.plan)
    || !(options.surfaces as readonly string[]).includes(sample.surface)
    || !(options.speeds as readonly string[]).includes(sample.speed)
    || !["five-hour", "weekly", "monthly"].includes(sample.window)
    || !taskOptions.some((task) => task.id === sample.task)) return "selection";
  return null;
}

export function readAllowanceSamples(raw: string | null): AllowanceSample[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is AllowanceSample => {
      if (!item || typeof item !== "object") return false;
      const sample = item as AllowanceSample;
      return typeof sample.id === "string" && sample.id.length <= 100
        && typeof sample.recordedAt === "string" && Number.isFinite(Date.parse(sample.recordedAt))
        && sampleError(sample) === null;
    }).slice(-sampleLimit);
  } catch {
    return [];
  }
}

export function sameAllowanceScope(sample: AllowanceScope, scope: AllowanceScope) {
  return sample.provider === scope.provider && sample.plan === scope.plan && sample.surface === scope.surface
    && sample.speed === scope.speed && sample.window === scope.window && sample.task === scope.task;
}

function median(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function summarizeAllowance(samples: readonly AllowanceSample[], remaining: number) {
  const valid = samples.filter((sample) => sampleError(sample) === null);
  const attempts = valid.reduce((total, sample) => total + sample.attempts, 0);
  const completed = valid.reduce((total, sample) => total + sample.completed, 0);
  const measurable = valid.filter((sample) => sample.completed > 0);
  const movement = valid.reduce((total, sample) => total + sample.after - sample.before, 0);
  // Include failed-only batches in the total cost per completed task. A zero-point
  // aggregate cannot resolve a rate, even when its outcomes were successful.
  if (!completed || !movement) return { attempts, completed, batches: valid.length, estimate: null };
  const typical = movement / completed;
  const lower = Math.max(0, movement - valid.length) / completed;
  const upper = (movement + valid.length) / completed;
  const rates = measurable.map((sample) => (sample.after - sample.before) / sample.completed);
  const budget = percentage(remaining) ? remaining : 0;
  return {
    attempts, completed, batches: valid.length,
    estimate: {
      typical, lower, upper,
      // Median and observed bounds describe batches, not a statistical confidence interval.
      median: rates.length ? median(rates) : 0,
      observedLow: rates.length ? Math.min(...rates) : 0,
      observedHigh: rates.length ? Math.max(...rates) : 0,
      tasks: Math.floor(budget / typical),
      fewerTasks: Math.floor(budget / upper),
      moreTasks: lower > 0 ? Math.floor(budget / lower) : null,
    },
  };
}
