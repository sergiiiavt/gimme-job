"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { LearningLanguage } from "./learning-document-ui";
import {
  createModelSelectionStore,
  defaultModelReferenceSelection,
  isDefaultModelSelection,
  normalizeModelSelection,
  parseModelSelection,
  toggleModelSelection,
  type ModelProvider,
  type ModelReferenceModel,
} from "./model-reference-filter";
import styles from "./qa-fundamentals-page.module.css";

const providers: readonly ModelProvider[] = ["Claude", "GPT"];
const selectionStore = createModelSelectionStore(() => window.localStorage, "gimmejob:model-reference-selection");

/**
 * Selected model ids for the model reference. The server render and hydration use the defaults;
 * the client then shows the reader's last choice when this browser remembers one.
 */
export function useModelReferenceSelection(models: readonly ModelReferenceModel[]) {
  const raw = useSyncExternalStore(selectionStore.subscribe, selectionStore.read, () => null);
  const selection = useMemo(() => parseModelSelection(raw, models), [models, raw]);
  return [selection, selectionStore.write] as const;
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

  return (
    <section aria-label={uk ? "Вибір моделей для таблиць" : "Choose models for the tables"} className={styles.modelPicker}>
      <div className={styles.modelPickerHeader}>
        <span>{uk ? "Показати моделі" : "Show models"}</span>
        <div>
          <button disabled={isDefaultModelSelection(selection)} onClick={() => onChange(normalizeModelSelection(defaultModelReferenceSelection, models))} type="button">
            {uk ? "Основні" : "Most used"}
          </button>
          <button disabled={models.every((model) => selected.has(model.id))} onClick={() => onChange(models.map((model) => model.id))} type="button">
            {uk ? "Усі" : "All"}
          </button>
        </div>
      </div>
      {providers.map((provider) => (
        <fieldset className={styles.modelPickerGroup} key={provider}>
          <legend>{provider}</legend>
          {models.filter((model) => model.provider === provider).map((model) => (
            <label key={model.id}>
              <input checked={selected.has(model.id)} onChange={() => onChange(toggleModelSelection(selection, model.id, models))} type="checkbox"/>
              {model.label}
            </label>
          ))}
        </fieldset>
      ))}
    </section>
  );
}
