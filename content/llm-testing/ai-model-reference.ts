export type AiProvider = "gpt" | "claude";
export const referenceCheckedAt = "2026-11-29";
export const referenceSources = {
  gpt: "https://learn.chatgpt.com/docs/model-selection",
  claude: "https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings",
  observations: "https://www.codexusage.dev/research",
};

export const effortOptions = ["Low", "Medium", "High", "Extra High", "Max"] as const;
export const models = [
  { id: "gpt-6.2-sol", provider: "gpt", label: "GPT-6.2 Sol", efforts: effortOptions },
  { id: "gpt-6.2-astra", provider: "gpt", label: "GPT-6.2 Astra", efforts: effortOptions },
  { id: "gpt-6.1-terra", provider: "gpt", label: "GPT-6.1 Terra", efforts: effortOptions.slice(0, 4) },
  { id: "gpt-6-luna", provider: "gpt", label: "GPT-6 Luna", efforts: effortOptions.slice(0, 4) },
  { id: "claude-sonnet-5.5", provider: "claude", label: "Claude Sonnet 5.5", efforts: effortOptions },
  { id: "claude-opus-5.5", provider: "claude", label: "Claude Opus 5.5", efforts: effortOptions },
] as const;

export const providerOptions = {
  gpt: { plans: ["Plus", "Pro 100", "Pro 200", "Pro 500", "Business Standard", "Business Premium", "Enterprise / Edu"], surfaces: ["Work", "Codex", "Chat"], speeds: ["Standard", "Fast", "Ultrafast"] },
  claude: { plans: ["Pro", "Max 5x", "Max 20x", "Team", "Enterprise"], surfaces: ["Claude", "Claude Code"], speeds: ["Standard", "Fast"] },
} as const;

export const taskOptions = [
  { id: "writing", en: "Email or short document", uk: "Лист або короткий документ" },
  { id: "test-cases", en: "Test cases from requirements", uk: "Тест-кейси за вимогами" },
  { id: "pr-review", en: "PR review", uk: "Перегляд PR" },
  { id: "bug-fix", en: "Bug fix with tests", uk: "Виправлення помилки з тестами" },
  { id: "investigation", en: "Investigation across files", uk: "Дослідження кількох файлів" },
] as const;

// Editorial starting points, not measured quota rankings or cross-provider equivalences.
export const modelGuidance = [
  { provider: "gpt", model: "GPT-6 Luna", effort: "Low", en: "Extraction and small repetitive edits", uk: "Витягування даних і невеликі повторювані зміни" },
  { provider: "gpt", model: "GPT-6.1 Terra", effort: "Medium", en: "Screenshots and visual workflows", uk: "Знімки екрана та візуальні робочі процеси" },
  { provider: "gpt", model: "GPT-6.2 Sol", effort: "Medium", en: "Routine QA, code changes and drafts", uk: "Щоденна QA-робота, зміни коду й чернетки" },
  { provider: "gpt", model: "GPT-6.2 Sol", effort: "High / Extra High", en: "Longer implementation and debugging", uk: "Триваліша реалізація та налагодження" },
  { provider: "gpt", model: "GPT-6.2 Astra", effort: "Low / Medium", en: "Complex reviews, strategy and investigation", uk: "Складні перевірки, стратегія та дослідження" },
  { provider: "gpt", model: "GPT-6.2 Astra", effort: "High / Extra High / Max", en: "Difficult reasoning; compare the completed result", uk: "Складні міркування; порівнюйте завершений результат" },
  { provider: "claude", model: "Claude Sonnet 5.5", effort: "Low / Medium", en: "Writing and well-specified agent tasks", uk: "Тексти й чітко визначені агентні задачі" },
  { provider: "claude", model: "Claude Sonnet 5.5", effort: "High", en: "General analysis and harder coding", uk: "Загальний аналіз і складніше програмування" },
  { provider: "claude", model: "Claude Opus 5.5", effort: "Low / Medium", en: "Complex judgment and open-ended analysis", uk: "Складні рішення та відкриті аналітичні задачі" },
  { provider: "claude", model: "Claude Opus 5.5", effort: "High / Extra High / Max", en: "Deep investigation; measure whether extra effort helps", uk: "Глибоке дослідження; оцінюйте користь додаткових міркувань" },
] as const;

// Historical Plus / Codex / Medium observations, one run per model and task.
// Zero is a rounded meter delta, never evidence of zero consumption.
export const historicalObservations = [
  { model: "GPT-5.6 Luna", modules: 0, feature: 0, modulesPassed: "112/112", featurePassed: "21/24" },
  { model: "GPT-5.6 Sol", modules: 2, feature: 3, modulesPassed: "112/112", featurePassed: "21/24" },
  { model: "GPT-6 Astra", modules: 4, feature: 6, modulesPassed: "112/112", featurePassed: "22/24" },
] as const;
