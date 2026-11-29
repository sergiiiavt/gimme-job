"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { historicalObservations, modelGuidance, models, providerOptions, referenceCheckedAt, referenceSources, taskOptions, type AiProvider } from "../content/llm-testing/ai-model-reference";
import { allowanceStorageKey, readAllowanceSamples, sameAllowanceScope, sampleError, sampleLimit, summarizeAllowance, type AllowanceSample, type AllowanceScope } from "./ai-allowance-estimator";

const updateEvent = "gimmejob:allowance-observations";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(updateEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(updateEvent, callback);
  };
}
function snapshot() {
  try { return window.localStorage.getItem(allowanceStorageKey); } catch { return null; }
}
const serverSnapshot = () => null;
const clientReady = () => true;
const serverReady = () => false;

export default function AiModelReference({ language }: Readonly<{ language: "en" | "uk" }>) {
  const uk = language === "uk";
  const t = (en: string, ua: string) => uk ? ua : en;
  const saved = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  const [sessionSamples, setSessionSamples] = useState<AllowanceSample[] | null>(null);
  const samples = sessionSamples ?? readAllowanceSamples(saved);
  const [scope, setScope] = useState<AllowanceScope>({ provider: "gpt", plan: "Plus", surface: "Work", speed: "Standard", window: "five-hour", task: "bug-fix" });
  const [modelId, setModelId] = useState("gpt-6.2-sol");
  const [effort, setEffort] = useState("Medium");
  const [remaining, setRemaining] = useState("60");
  const validRemaining = remaining.trim() !== "" && Number.isFinite(Number(remaining)) && Number(remaining) >= 0 && Number(remaining) <= 100;
  const [message, setMessage] = useState("");
  const options = providerOptions[scope.provider];
  const availableModels = models.filter((model) => model.provider === scope.provider);
  const model = availableModels.find((item) => item.id === modelId) ?? availableModels[0];
  const matching = samples.filter((sample) => sameAllowanceScope(sample, scope));
  const grouped = new Map<string, AllowanceSample[]>();
  for (const sample of matching) {
    const key = `${sample.model}:${sample.effort}`;
    grouped.set(key, [...(grouped.get(key) ?? []), sample]);
  }

  function persist(next: AllowanceSample[]) {
    setSessionSamples(next);
    try {
      if (next.length) window.localStorage.setItem(allowanceStorageKey, JSON.stringify(next));
      else window.localStorage.removeItem(allowanceStorageKey);
      window.dispatchEvent(new Event(updateEvent));
      setMessage(t("Saved on this browser. No account connection is required.", "Збережено в цьому браузері. Підключення облікового запису не потрібне."));
    } catch {
      setMessage(t("Browser storage is unavailable. These observations last until you leave this page.", "Сховище браузера недоступне. Спостереження діятимуть, поки ви не залишите сторінку."));
    }
  }

  function changeProvider(provider: AiProvider) {
    const defaults = providerOptions[provider];
    setScope({ ...scope, provider, plan: defaults.plans[0], surface: defaults.surfaces[0], speed: "Standard" });
    setModelId(models.find((item) => item.provider === provider)!.id);
    setEffort("Medium");
    setMessage("");
  }

  function addObservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const sample: AllowanceSample = {
      ...scope, id: crypto.randomUUID(), model: model.id, effort,
      before: Number(data.get("before")), after: Number(data.get("after")),
      attempts: Number(data.get("attempts")), completed: Number(data.get("completed")), recordedAt: new Date().toISOString(),
    };
    const error = sampleError(sample);
    if (error) {
      const errors = {
        meter: t("Meter readings must be between 0 and 100.", "Показники мають бути від 0 до 100."),
        reset: t("The meter decreased. A reset or adjustment makes this interval unsuitable; take new readings.", "Показник зменшився. Інтервал зі скиданням або коригуванням не підходить; зніміть нові показники."),
        tasks: t("Use whole task counts: 1–1000 attempted, with completed between 0 and attempted.", "Вкажіть цілу кількість задач: 1–1000 спроб, завершених — від 0 до кількості спроб."),
        selection: t("Choose the model and settings again.", "Виберіть модель і налаштування знову."),
      };
      setMessage(errors[error]);
      return;
    }
    persist([...samples, sample].slice(-sampleLimit));
  }

  const format = (value: number) => new Intl.NumberFormat(uk ? "uk-UA" : "en", { maximumFractionDigits: 1 }).format(value);
  const points = (value: number) => `${value > 0 && value < 0.1 ? `<${format(0.1)}` : format(value)} ${t("pp", "в. п.")}`;

  return <section className="ai-model-reference" aria-label={t("AI models and allowance comparison", "Порівняння моделей AI та витрат ліміту")}>
    <header>
      <p className="ai-reference-meta">{t("Reference checked", "Довідку перевірено")}: {referenceCheckedAt}</p>
      <h2>{t("Models, effort & allowance", "Моделі, міркування та ліміти")}</h2>
      <p>{t("Compare the allowance used by completed tasks. Personal estimates use your meter readings; current models have no prefilled percentage.", "Порівнюйте витрати ліміту на завершені задачі. Особисті оцінки використовують ваші показники; для поточних моделей немає наперед заданих відсотків.")}</p>
    </header>

    <div className="ai-reference-tabs" role="group" aria-label={t("Provider", "Постачальник")}>
      {(["gpt", "claude"] as const).map((provider) => <button key={provider} type="button" aria-pressed={scope.provider === provider} onClick={() => changeProvider(provider)}>{provider === "gpt" ? "GPT" : "Claude"}</button>)}
    </div>
    <details>
      <summary>{t("Model and effort starting points", "Моделі та початкові рівні міркувань")}</summary>
      <p>{t("Editorial guidance, not measured usage rankings. Availability depends on your product and plan.", "Редакційні орієнтири, а не виміряний рейтинг витрат. Доступність залежить від продукту й плану.")}</p>
      <div className="ai-reference-table"><table>
        <caption>{t("Suggested task fit", "Відповідність задачам")}</caption>
        <thead><tr><th>{t("Model", "Модель")}</th><th>{t("Effort", "Міркування")}</th><th>{t("Task", "Задача")}</th></tr></thead>
        <tbody>{modelGuidance.filter((row) => row.provider === scope.provider).map((row) => <tr key={`${row.model}:${row.effort}`}><th scope="row">{row.model}</th><td data-label={t("Effort", "Міркування")}>{row.effort}</td><td data-label={t("Task", "Задача")}>{uk ? row.uk : row.en}</td></tr>)}</tbody>
      </table></div>
      <a href={referenceSources[scope.provider]} target="_blank" rel="noreferrer">{t("Provider documentation", "Документація постачальника")}</a>
    </details>

    <h3>{t("Your comparison", "Ваше порівняння")}</h3>
    <div className="ai-reference-fields">
      <label>{t("Plan", "План")}<select value={scope.plan} onChange={(event) => setScope({ ...scope, plan: event.target.value })}>{options.plans.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>{t("Product", "Продукт")}<select value={scope.surface} onChange={(event) => setScope({ ...scope, surface: event.target.value })}>{options.surfaces.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>{t("Speed", "Швидкість")}<select value={scope.speed} onChange={(event) => setScope({ ...scope, speed: event.target.value })}>{options.speeds.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>{t("Allowance window", "Період ліміту")}<select value={scope.window} onChange={(event) => setScope({ ...scope, window: event.target.value as AllowanceScope["window"] })}><option value="five-hour">{t("5 hours", "5 годин")}</option><option value="weekly">{t("Weekly", "Тижневий")}</option><option value="monthly">{t("Monthly", "Місячний")}</option></select></label>
      <label>{t("Task type", "Тип задачі")}<select value={scope.task} onChange={(event) => setScope({ ...scope, task: event.target.value })}>{taskOptions.map((task) => <option value={task.id} key={task.id}>{uk ? task.uk : task.en}</option>)}</select></label>
      <label>{t("Remaining allowance (%)", "Залишок ліміту (%)")}<input type="number" min="0" max="100" step="any" aria-invalid={!validRemaining} value={remaining} onChange={(event) => setRemaining(event.target.value)} /></label>
    </div>
    <p role="status">{!validRemaining && t("Enter a remaining allowance from 0 to 100.", "Введіть залишок ліміту від 0 до 100.")}</p>
    <p className="ai-reference-note">{t("Select only settings and meters available in your account. Keep task size comparable. Five-hour and weekly percentages are separate budgets.", "Вибирайте лише доступні у вашому обліковому записі налаштування й ліміти. Порівнюйте задачі схожого обсягу. П’ятигодинний і тижневий відсотки — окремі бюджети.")}</p>

    {grouped.size === 0 ? <p className="ai-reference-empty">{t("No personal measurements for this selection. Add an observation below; historical data is shown separately.", "Для цього вибору немає особистих вимірювань. Додайте спостереження нижче; історичні дані наведено окремо.")}</p> : <div className="ai-reference-table"><table>
      <caption>{t("Personal observations for the selected plan, product, speed, window and task", "Особисті спостереження для вибраного плану, продукту, швидкості, періоду та задачі")}</caption>
      <thead><tr><th>{t("Model / effort", "Модель / міркування")}</th><th>{t("Allowance per completed task", "Ліміт на завершену задачу")}</th><th>{t("Similar tasks remaining", "Залишилось схожих задач")}</th><th>{t("Evidence", "Дані")}</th></tr></thead>
      <tbody>{[...grouped.entries()].map(([key, rows]) => {
        const result = summarizeAllowance(rows, Number(remaining));
        const estimate = result.estimate;
        const label = models.find((item) => item.id === rows[0].model)!.label;
        return <tr key={key}><th scope="row">{label}<br/>{rows[0].effort}</th><td data-label={t("Allowance per completed task", "Ліміт на завершену задачу")}>{estimate ? <><strong>~{points(estimate.typical)}</strong><br/>{result.batches > 1 && <span>{t("Observed batch rates", "Спостережувані витрати пакетів")}: {points(estimate.observedLow)}–{points(estimate.observedHigh)}<br/></span>}<span>{t("Rounding range", "Межі з урахуванням округлення")}: {points(estimate.lower)}–{points(estimate.upper)}</span></> : t("Not enough measurable movement or completed tasks", "Недостатній вимірюваний приріст або немає завершених задач")}</td><td data-label={t("Similar tasks remaining", "Залишилось схожих задач")}>{estimate && validRemaining ? <><strong>~{estimate.tasks}</strong><br/><span>{estimate.moreTasks === null ? t("Upper bound unresolved", "Верхню межу не визначено") : `${estimate.fewerTasks}–${estimate.moreTasks}`}</span></> : "—"}</td><td data-label={t("Evidence", "Дані")}>{result.batches} {t("batches", "пакетів")}<br/>{result.completed}/{result.attempts} {t("completed", "завершено")}<br/>{rows.at(-1)!.recordedAt.slice(0, 10)}</td></tr>;
      })}</tbody>
    </table></div>}
    <p className="ai-reference-note">{t("Estimates include failed attempts. Bounds allow ±1 percentage point per batch for rounded meters; they are not a confidence interval or a prediction of task variation. Recalibrate after model, workload or allowance changes.", "Оцінки враховують невдалі спроби. Межі допускають ±1 відсотковий пункт на пакет через округлення; це не довірчий інтервал і не прогноз мінливості задач. Після зміни моделі, навантаження або лімітів потрібне нове калібрування.")}</p>

    <form onSubmit={addObservation}>
      <fieldset>
        <legend>{t("Add your meter readings", "Додайте показники ліміту")}</legend>
        <p>{t("Use the USED percentage, not remaining. Measure one batch with no other account activity and no reset; wait for the meter to update after completion.", "Вкажіть ВИКОРИСТАНИЙ відсоток, а не залишок. Вимірюйте один пакет без іншої активності й скидання; після завершення дочекайтеся оновлення показника.")}</p>
        <div className="ai-reference-fields">
          <label>{t("Model", "Модель")}<select value={model.id} onChange={(event) => { setModelId(event.target.value); setEffort("Medium"); }}>{availableModels.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>{t("Effort", "Міркування")}<select value={effort} onChange={(event) => setEffort(event.target.value)}>{model.efforts.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>{t("Used before (%)", "Використано до (%)")}<input name="before" type="number" min="0" max="100" step="1" required /></label>
          <label>{t("Used after (%)", "Використано після (%)")}<input name="after" type="number" min="0" max="100" step="1" required /></label>
          <label>{t("Tasks attempted", "Спроб задач")}<input name="attempts" type="number" min="1" max="1000" step="1" defaultValue="1" required /></label>
          <label>{t("Tasks completed", "Завершених задач")}<input name="completed" type="number" min="0" max="1000" step="1" defaultValue="1" required /></label>
        </div>
        <button type="submit" disabled={!ready}>{t("Add observation", "Додати спостереження")}</button>
        <noscript>{t("JavaScript is required to calculate and save observations locally.", "Для локального розрахунку та збереження спостережень потрібен JavaScript.")}</noscript>
      </fieldset>
    </form>
    <p role="status">{message}</p>
    <details>
      <summary>{t("Saved observations", "Збережені спостереження")} ({samples.length}/{sampleLimit})</summary>
      <p>{t("Only settings, meter readings and dates are stored on this browser. Nothing is uploaded. The newest 100 observations are retained.", "У цьому браузері зберігаються лише налаштування, показники й дати. Дані не надсилаються. Зберігаються останні 100 спостережень.")}</p>
      <ul>{matching.map((sample) => <li key={sample.id}>{models.find((item) => item.id === sample.model)!.label} · {sample.effort} · {sample.before}% → {sample.after}% · {sample.completed}/{sample.attempts} <button type="button" aria-label={`${t("Delete observation", "Видалити спостереження")} ${sample.recordedAt}`} onClick={() => persist(samples.filter((item) => item.id !== sample.id))}>{t("Delete", "Видалити")}</button></li>)}</ul>
      <button type="button" disabled={!samples.length} onClick={() => persist([])}>{t("Clear all observations", "Очистити всі спостереження")}</button>
    </details>

    <details>
      <summary>{t("Historical measured examples — September 2026", "Історичні вимірювання — вересень 2026")}</summary>
      <p>{t("ChatGPT Plus · Codex · Medium · five-hour meter · one run per model/task. Older models, not GPT-6.2 predictions. Source last verified 22 September 2026.", "ChatGPT Plus · Codex · Medium · п’ятигодинний ліміт · один запуск на модель і задачу. Старіші моделі, не прогноз для GPT-6.2. Джерело перевірено 22 вересня 2026.")}</p>
      <div className="ai-reference-table"><table>
        <caption>{t("Measured allowance movement and checks passed", "Виміряна зміна ліміту та пройдені перевірки")}</caption>
        <thead><tr><th>{t("Model", "Модель")}</th><th>{t("Four TypeScript modules", "Чотири модулі TypeScript")}</th><th>{t("Next.js feature", "Функція Next.js")}</th></tr></thead>
        <tbody>{historicalObservations.map((row) => <tr key={row.model}><th scope="row">{row.model}</th><td data-label={t("Four TypeScript modules", "Чотири модулі TypeScript")}>{row.modules ? points(row.modules) : t("No detectable movement", "Зміни не зафіксовано")} · {row.modulesPassed}</td><td data-label={t("Next.js feature", "Функція Next.js")}>{row.feature ? points(row.feature) : t("No detectable movement", "Зміни не зафіксовано")} · {row.featurePassed}</td></tr>)}</tbody>
      </table></div>
      <p>{t("No detectable movement does not mean zero usage. The feature grader includes heuristic checks; these results do not establish a quality ranking. Historical observations never enter your personal estimates.", "Невиявлена зміна не означає нульових витрат. Перевірка функції містить евристики; результати не визначають рейтинг якості. Історичні спостереження не входять до ваших особистих оцінок.")}</p>
      <a href={referenceSources.observations} target="_blank" rel="noreferrer">{t("Original measurements and method", "Оригінальні вимірювання та методика")}</a>
    </details>
  </section>;
}
