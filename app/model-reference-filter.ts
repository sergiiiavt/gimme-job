/**
 * Model filter for the "AI models & usage" chapter. The chapter markdown keeps every model; the
 * page hides table rows for models the reader has not selected. Pure functions so the rules can be
 * tested without rendering.
 */

export type ModelProvider = "GPT" | "Claude";

export type ModelReferenceModel = Readonly<{
  /** Model name as written in the table, for example "GPT-6.2 Sol" or "Claude Opus 5.5". */
  id: string;
  provider: ModelProvider;
  /** Short checkbox label without the provider prefix, for example "6.2 Sol" or "Opus 5.5". */
  label: string;
}>;

/** Most-used models shown before the reader changes anything: the everyday and top included pair per provider. */
export const defaultModelReferenceSelection: readonly string[] = [
  "GPT-6.2 Sol",
  "GPT-6.2 Astra",
  "Claude Sonnet 5.5",
  "Claude Opus 5.5",
];

const modelRow = /^\| ((GPT|Claude)[^|]*?) \|/;

function rowModel(line: string): Readonly<{ id: string; provider: ModelProvider }> | undefined {
  const match = line.match(modelRow);
  if (!match) return undefined;
  return { id: match[1].split(" · ")[0].trim(), provider: match[2] as ModelProvider };
}

function shortLabel(id: string, provider: ModelProvider) {
  return provider === "GPT" ? id.replace(/^GPT-/, "") : id.replace(/^Claude /, "");
}

/** Models in table order, each listed once. */
export function modelReferenceModels(markdown: string): ModelReferenceModel[] {
  const models = new Map<string, ModelReferenceModel>();
  for (const line of markdown.split("\n")) {
    const model = rowModel(line);
    if (model && !models.has(model.id)) {
      models.set(model.id, { ...model, label: shortLabel(model.id, model.provider) });
    }
  }
  return [...models.values()];
}

/** Keeps only valid model ids, in table order; falls back to the defaults when nothing valid is left. */
export function normalizeModelSelection(selection: readonly unknown[], models: readonly ModelReferenceModel[]): string[] {
  const wanted = new Set(selection.filter((value): value is string => typeof value === "string"));
  const kept = models.filter((model) => wanted.has(model.id)).map((model) => model.id);
  return kept.length > 0 ? kept : models.filter((model) => defaultModelReferenceSelection.includes(model.id)).map((model) => model.id);
}

/**
 * Removes table rows for unselected models. A provider table with no selected model is replaced by
 * `emptyNote(provider)` so its section never shows a bare header.
 */
export function filterModelReferenceMarkdown(
  markdown: string,
  selected: ReadonlySet<string>,
  emptyNote: (provider: ModelProvider) => string,
): string {
  const lines = markdown.split("\n");
  const output: string[] = [];
  let index = 0;

  while (index < lines.length) {
    if (!lines[index].startsWith("|")) {
      output.push(lines[index]);
      index += 1;
      continue;
    }

    const block: string[] = [];
    while (index < lines.length && lines[index].startsWith("|")) {
      block.push(lines[index]);
      index += 1;
    }

    const models = block.map(rowModel);
    const provider = models.find(Boolean)?.provider;
    if (!provider) {
      output.push(...block);
      continue;
    }

    const kept = block.filter((_, row) => {
      const model = models[row];
      return !model || selected.has(model.id);
    });
    if (kept.some((line) => rowModel(line))) output.push(...kept);
    else output.push(`*${emptyNote(provider)}*`);
  }

  return output.join("\n");
}
