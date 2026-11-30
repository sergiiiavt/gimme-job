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
  const match = modelRow.exec(line);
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

const modelName = /\b(GPT-\d+(?:\.\d+)? [A-Z][a-z]+|Claude [A-Z][a-z]+ \d+(?:\.\d+)?)\b/g;

/** Full model names written in table cells, such as the picks of a head-to-head table. */
function mentionedModels(tableLines: readonly string[]): string[] {
  return [...new Set(tableLines.flatMap((line) => [...line.matchAll(modelName)].map((match) => match[1])))];
}

/**
 * Removes table rows for unselected models, and `###` subsections whose tables name an unselected
 * model (the head-to-head pairs). A provider table with no selected model is replaced by
 * `emptyNote(provider)` so its section never shows a bare header; `provider` is null for a table
 * that lists both providers.
 */
export function filterModelReferenceMarkdown(
  markdown: string,
  selected: ReadonlySet<string>,
  emptyNote: (provider: ModelProvider | null) => string,
): string {
  const lines = markdown.split("\n");
  const output: string[] = [];
  let index = 0;

  while (index < lines.length) {
    if (lines[index].startsWith("### ")) {
      let end = index + 1;
      while (end < lines.length && !/^#{2,3} /.test(lines[end])) end += 1;
      const named = mentionedModels(lines.slice(index, end).filter((line) => line.startsWith("|")));
      if (named.some((id) => !selected.has(id))) {
        index = end;
        continue;
      }
    }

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
    const providers = new Set(models.filter(Boolean).map((model) => model?.provider));
    if (providers.size === 0) {
      output.push(...block);
      continue;
    }

    const kept = block.filter((_, row) => {
      const model = models[row];
      return !model || selected.has(model.id);
    });
    if (kept.some((line) => rowModel(line))) output.push(...kept);
    else output.push(`*${emptyNote(providers.size === 1 ? models.find(Boolean)?.provider ?? null : null)}*`);
  }

  return output.join("\n");
}

/** Reads a saved selection; anything missing, malformed or stale gives the defaults. */
export function parseModelSelection(raw: string | null, models: readonly ModelReferenceModel[]): readonly string[] {
  if (raw === null) return defaultModelReferenceSelection;
  try {
    const saved: unknown = JSON.parse(raw);
    return Array.isArray(saved) ? normalizeModelSelection(saved, models) : defaultModelReferenceSelection;
  } catch {
    return defaultModelReferenceSelection;
  }
}

/** Adds or removes one model and returns the selection in table order. */
export function toggleModelSelection(selection: readonly string[], id: string, models: readonly ModelReferenceModel[]): string[] {
  const next = new Set(selection);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return models.filter((model) => next.has(model.id)).map((model) => model.id);
}

export function isDefaultModelSelection(selection: readonly string[]) {
  const selected = new Set(selection);
  return selected.size === defaultModelReferenceSelection.length && defaultModelReferenceSelection.every((id) => selected.has(id));
}

type SelectionStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * Remembers the selection for this tab and, when the browser allows it, across visits. The tab's
 * own choice wins so the picker keeps working when storage is unavailable.
 */
export function createModelSelectionStore(storage: () => SelectionStorage, storageKey: string) {
  let sessionChoice: string | null = null;
  const listeners = new Set<() => void>();

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    read(): string | null {
      if (sessionChoice !== null) return sessionChoice;
      try {
        return storage().getItem(storageKey);
      } catch {
        return null;
      }
    },
    write(selection: readonly string[]) {
      sessionChoice = JSON.stringify(selection);
      try {
        storage().setItem(storageKey, sessionChoice);
      } catch {
        // Not remembering the choice across visits is acceptable.
      }
      for (const listener of listeners) listener();
    },
  };
}

const firstColumnHeader = /^\| (Model · effort|Модель · рівень міркувань) \|/;

/** "GPT-6.2 Sol" → ["GPT", "6.2", "**Sol**"]; "Claude Opus 5.5" → ["Claude", "**Opus**", "5.5"]. */
function nameLines(id: string, provider: ModelProvider) {
  const words = (provider === "GPT" ? id.replace(/^GPT-/, "GPT ") : id).split(" ");
  return words.map((word, index) => index > 0 && !/^\d/.test(word) ? `**${word}**` : word);
}

/**
 * Narrows the first table column for the page: one word of the model name per line, then the
 * effort on its own labeled line, then any note such as "(older option)".
 */
export function formatModelReferenceColumns(markdown: string, language: "en" | "uk"): string {
  const effortLabel = language === "uk" ? "Рівень" : "Effort";
  return markdown.split("\n").map((line) => {
    const header = firstColumnHeader.exec(line);
    if (header) return line.replace(header[0], `| ${language === "uk" ? "Модель" : "Model"} |`);

    const model = rowModel(line);
    if (!model) return line;
    const cell = line.split(" | ")[0].slice(2);
    if (!cell.includes(" · ")) return line;
    const [, effortAndNote = ""] = cell.split(" · ");
    const note = /\s+(\([^)]+\))$/.exec(effortAndNote);
    const effort = note ? effortAndNote.slice(0, note.index) : effortAndNote;
    const lines = [...nameLines(model.id, model.provider), `${effortLabel}: ${effort}`, ...(note ? [note[1]] : [])];
    return `| ${lines.join("<br>")}${line.slice(2 + cell.length)}`;
  }).join("\n");
}
