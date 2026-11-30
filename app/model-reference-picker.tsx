"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { LearningLanguage } from "./learning-document-ui";
import {
  defaultModelReferenceSelection,
  normalizeModelSelection,
  type ModelProvider,
  type ModelReferenceModel,
} from "./model-reference-filter";
import styles from "./qa-fundamentals-page.module.css";

const storageKey = "gimmejob:model-reference-selection";
const providers: readonly ModelProvider[] = ["GPT", "Claude"];

let sessionChoice: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The reader's last choice: this tab's choice first, then the one remembered by this browser. */
function savedChoice(): string | null {
  if (sessionChoice !== null) return sessionChoice;
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function parseChoice(raw: string | null, models: readonly ModelReferenceModel[]): readonly string[] {
  if (raw === null) return defaultModelReferenceSelection;
  try {
    const saved: unknown = JSON.parse(raw);
    return Array.isArray(saved) ? normalizeModelSelection(saved, models) : defaultModelReferenceSelection;
  } catch {
    return defaultModelReferenceSelection;
  }
}

/**
 * Selected model ids for the model reference. The server render and hydration use the defaults;
 * the client then shows the reader's last choice when this browser remembers one.
 */
export function useModelReferenceSelection(models: readonly ModelReferenceModel[]) {
  const raw = useSyncExternalStore(subscribe, savedChoice, () => null);
  const selection = useMemo(() => parseChoice(raw, models), [models, raw]);

  const update = (next: readonly string[]) => {
    sessionChoice = JSON.stringify(next);
    try {
      window.localStorage.setItem(storageKey, sessionChoice);
    } catch {
      // Not remembering the choice across visits is acceptable.
    }
    for (const listener of listeners) listener();
  };

  return [selection, update] as const;
}

type ModelReferencePickerProps = Readonly<{
  language: LearningLanguage;
  models: readonly ModelReferenceModel[];
  onChange: (selection: readonly string[]) => void;
  selection: readonly string[];
}>;

export default function ModelReferencePicker({ language, models, onChange, selection }: ModelReferencePickerProps) {
  const uk = language === "uk";
  const selected = new Set(selection);
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(models.filter((model) => next.has(model.id)).map((model) => model.id));
  };
  const isDefault = selection.length === defaultModelReferenceSelection.length
    && defaultModelReferenceSelection.every((id) => selected.has(id));
  const allSelected = models.every((model) => selected.has(model.id));

  return (
    <section aria-label={uk ? "Вибір моделей для таблиць" : "Choose models for the tables"} className={styles.modelPicker}>
      <div className={styles.modelPickerHeader}>
        <span>{uk ? "Показати моделі" : "Show models"}</span>
        <div>
          <button disabled={isDefault} onClick={() => onChange(normalizeModelSelection(defaultModelReferenceSelection, models))} type="button">
            {uk ? "Основні" : "Most used"}
          </button>
          <button disabled={allSelected} onClick={() => onChange(models.map((model) => model.id))} type="button">
            {uk ? "Усі" : "All"}
          </button>
        </div>
      </div>
      {providers.map((provider) => (
        <fieldset className={styles.modelPickerGroup} key={provider}>
          <legend>{provider}</legend>
          {models.filter((model) => model.provider === provider).map((model) => (
            <label key={model.id}>
              <input checked={selected.has(model.id)} onChange={() => toggle(model.id)} type="checkbox"/>
              {model.label}
            </label>
          ))}
        </fieldset>
      ))}
    </section>
  );
}
