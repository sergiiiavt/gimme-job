import actionability from "./actionability.md?raw";
import actionabilityUk from "./actionability.uk.md?raw";
import sources from "./sources.json";

const playwrightCatalog = {
  title: "Playwright reference",
  titleUk: "Довідник Playwright",
  sources,
  topics: [{
    id: "actionability",
    label: "Actionability and auto-waiting",
    labelUk: "Actionability й автоматичне очікування",
    description: "What Playwright checks before click, hover, and fill, how to diagnose a TimeoutError, and recorded Chromium runs of an overlay, a disabled button, and a hidden element.",
    descriptionUk: "Що Playwright перевіряє перед click, hover і fill, як знайти причину TimeoutError і звірити її з прогонами Chromium для оверлею, вимкненої та прихованої кнопки.",
    status: "published",
    markdown: actionability,
    markdownUk: actionabilityUk,
    sourceIds: sources.map((source) => source.id),
  }],
} as const;

export default playwrightCatalog;
