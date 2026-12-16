import sourcesData from "./sources.json";
import referenceIndex from "./index.md?raw";
import referenceIndexUk from "./index.uk.md?raw";
import architecture from "./architecture.md?raw";
import architectureUk from "./architecture.uk.md?raw";
import locators from "./locators.md?raw";
import locatorsUk from "./locators.uk.md?raw";
import assertionsClock from "./assertions-clock.md?raw";
import assertionsClockUk from "./assertions-clock.uk.md?raw";
import pagesEvents from "./pages-events.md?raw";
import pagesEventsUk from "./pages-events.uk.md?raw";
import contextsAuth from "./contexts-auth.md?raw";
import contextsAuthUk from "./contexts-auth.uk.md?raw";
import networkMocking from "./network-mocking.md?raw";
import networkMockingUk from "./network-mocking.uk.md?raw";
import apiTesting from "./api-testing.md?raw";
import apiTestingUk from "./api-testing.uk.md?raw";
import pythonPytest from "./python-pytest.md?raw";
import pythonPytestUk from "./python-pytest.uk.md?raw";
import nodeRunner from "./node-runner.md?raw";
import nodeRunnerUk from "./node-runner.uk.md?raw";
import debuggingTraces from "./debugging-traces.md?raw";
import debuggingTracesUk from "./debugging-traces.uk.md?raw";
import browsersVisualAccessibility from "./browsers-visual-accessibility.md?raw";
import browsersVisualAccessibilityUk from "./browsers-visual-accessibility.uk.md?raw";
import ciReliability from "./ci-reliability.md?raw";
import ciReliabilityUk from "./ci-reliability.uk.md?raw";
import frameworkDesign from "./framework-design.md?raw";
import frameworkDesignUk from "./framework-design.uk.md?raw";
import advancedRuntime from "./advanced-runtime.md?raw";
import advancedRuntimeUk from "./advanced-runtime.uk.md?raw";

import type { PlaywrightSource, PlaywrightTopic } from "../catalog";

/**
 * The Playwright reference is a second Playwright track of the Test automation page,
 * indexed by mechanism and failure symptom. Topic ids carry the `playwright-ref-` prefix
 * and source ids the `pwref-` prefix so they stay unique next to the tutorial and the
 * automation curriculum.
 */
export const PLAYWRIGHT_REFERENCE_TRACK_ID = "playwright-reference";

type TopicFields = Pick<PlaywrightTopic, "id" | "label" | "labelUk" | "description" | "descriptionUk">;

const topic = (fields: TopicFields, markdown: string, markdownUk: string, sourceIds: string[]): PlaywrightTopic => ({
  ...fields,
  id: `playwright-ref-${fields.id}`,
  status: "published",
  markdown,
  markdownUk,
  sourceIds: sourceIds.map((id) => `pwref-${id}`),
});

const topics: PlaywrightTopic[] = [
  topic({
    id: "index",
    label: "Reference index",
    labelUk: "Покажчик довідника",
    description: "Find Playwright concepts, API families and known error messages.",
    descriptionUk: "Пошук концепцій, груп API і відомих повідомлень про помилки."
  }, referenceIndex, referenceIndexUk, ["library","config"]),
  topic({
    id: "architecture",
    label: "Browser, context, page and driver",
    labelUk: "Браузер, контекст, сторінка й драйвер",
    description: "The lifetime of Playwright objects, client–driver communication and browser connections.",
    descriptionUk: "Життєвий цикл об’єктів Playwright, зв’язок із драйвером і підключення до браузера."
  }, architecture, architectureUk, ["library","drivers","browser-type"]),
  topic({
    id: "locators",
    label: "Locators, strictness and dynamic DOM",
    labelUk: "Локатори, strictness і динамічний DOM",
    description: "Locator resolution, role/name, test IDs, relative filters and strict mode violations.",
    descriptionUk: "Пошук за роллю й доступним ім’ям, test id, відносні фільтри та strict mode violation."
  }, locators, locatorsUk, ["locators","locator","frames"]),
  topic({
    id: "assertions-clock",
    label: "Assertions, timeouts and clock",
    labelUk: "Твердження, таймаути й керування часом",
    description: "Retrying expectations, independent timeout budgets and deterministic browser timing.",
    descriptionUk: "Твердження з повторами, окремі таймаути та відтворюваний час у браузері."
  }, assertionsClock, assertionsClockUk, ["assertions","timeouts","clock"]),
  topic({
    id: "pages-events",
    label: "Navigation, frames, popups and files",
    labelUk: "Навігація, фрейми, вкладки та файли",
    description: "Page lifecycles, frame boundaries, downloads, uploads and event registration.",
    descriptionUk: "Життєвий цикл сторінки, межі фреймів, завантаження файлів і підписка на події."
  }, pagesEvents, pagesEventsUk, ["pages","frames","events","downloads","dialogs"]),
  topic({
    id: "contexts-auth",
    label: "Browser contexts and authentication",
    labelUk: "Контексти браузера й авторизація",
    description: "Storage state, role isolation, session storage and safe reuse of login fixtures.",
    descriptionUk: "Storage state, ізоляція ролей, session storage і повторне використання логіна."
  }, contextsAuth, contextsAuthUk, ["contexts","auth","context-api"]),
  topic({
    id: "network-mocking",
    label: "Network, mocks, HAR and WebSocket",
    labelUk: "Мережа, моки, HAR і WebSocket",
    description: "Matching a request, observing responses, routing, service workers and replay.",
    descriptionUk: "Пошук запиту, спостереження відповіді, route, service workers та відтворення HAR."
  }, networkMocking, networkMockingUk, ["network","mock","websocket","context-api"]),
  topic({
    id: "api-testing",
    label: "HTTP API and browser sessions",
    labelUk: "HTTP API та браузерна сесія",
    description: "APIRequestContext, cookie sharing, independent requests and checking UI effects.",
    descriptionUk: "APIRequestContext, спільні cookies, незалежні запити й перевірка наслідку в UI."
  }, apiTesting, apiTestingUk, ["api-testing","request-context","auth"]),
  topic({
    id: "python-pytest",
    label: "Python and pytest fixtures",
    labelUk: "Python і fixtures pytest",
    description: "Installing Playwright, browser/page fixtures, async boundaries and local examples.",
    descriptionUk: "Встановлення Playwright, browser/page fixtures, асинхронний API і локальні приклади."
  }, pythonPytest, pythonPytestUk, ["pytest","library","trace","browsers"]),
  topic({
    id: "node-runner",
    label: "Playwright Test in Node and TypeScript",
    labelUk: "Playwright Test у Node і TypeScript",
    description: "Projects, fixtures, reporters, storage setup and differences from Python pytest.",
    descriptionUk: "Проєкти, fixtures, репортери, підготовка авторизації та відмінності від pytest."
  }, nodeRunner, nodeRunnerUk, ["config","fixtures","projects","timeouts","reports"]),
  topic({
    id: "debugging-traces",
    label: "Debugging, Trace Viewer and Codegen",
    labelUk: "Діагностика, Trace Viewer і Codegen",
    description: "Explaining failures through call logs, snapshots, network and reproducible traces.",
    descriptionUk: "Розбір помилок за журналом, знімками DOM, мережею та відтворюваною трасою."
  }, debuggingTraces, debuggingTracesUk, ["trace-viewer","debug","codegen","reports"]),
  topic({
    id: "browsers-visual-accessibility",
    label: "Browsers, screenshots and accessibility",
    labelUk: "Браузери, скриншоти й доступність",
    description: "Browser engines, device emulation, visual baselines, accessible names and ARIA snapshots.",
    descriptionUk: "Рушії, емуляція, візуальні еталони, доступні імена й ARIA snapshots."
  }, browsersVisualAccessibility, browsersVisualAccessibilityUk, ["browsers","emulation","visual","accessibility","aria"]),
  topic({
    id: "ci-reliability",
    label: "CI, workers, retries and sharding",
    labelUk: "CI, workers, повтори й sharding",
    description: "Browser installation, test isolation, stability, parallelism, artifacts and sharding.",
    descriptionUk: "Встановлення браузерів, ізоляція, стабільність, паралельність, артефакти й sharding."
  }, ciReliability, ciReliabilityUk, ["ci","parallel","retries","sharding"]),
  topic({
    id: "framework-design",
    label: "Framework design and test ownership",
    labelUk: "Архітектура фреймворку й відповідальність тесту",
    description: "Page objects, component scopes, test data and evidence boundaries.",
    descriptionUk: "Page objects, області компонентів, тестові дані й межі спостереження."
  }, frameworkDesign, frameworkDesignUk, ["pom","best-practices","fixtures"]),
  topic({
    id: "advanced-runtime",
    label: "Remote browsers and specialist APIs",
    labelUk: "Віддалені браузери й спеціалізовані API",
    description: "Evaluation boundaries, CDP, remote browsers, Electron, Android and extension support.",
    descriptionUk: "Межі evaluate, CDP, віддалені браузери, Electron, Android і розширення."
  }, advancedRuntime, advancedRuntimeUk, ["evaluation","browser-type","cdp","electron","android","extensions","webview2"]),
];

export const playwrightReferenceTopicIds = topics.map((item) => item.id);

const sources: PlaywrightSource[] = sourcesData.map((source) => ({ ...source, id: `pwref-${source.id}` }));

const playwrightReferenceCatalog = {
  title: "Playwright reference",
  titleUk: "Довідник Playwright",
  sources,
  topics,
};

export default playwrightReferenceCatalog;
