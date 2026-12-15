import sourcesData from "./sources.json";
import gettingStarted from "./01-getting-started.md?raw";
import gettingStartedUk from "./01-getting-started.uk.md?raw";
import locators from "./02-locators.md?raw";
import locatorsUk from "./02-locators.uk.md?raw";
import actionability from "./03-actionability.md?raw";
import actionabilityUk from "./03-actionability.uk.md?raw";
import assertions from "./04-assertions.md?raw";
import assertionsUk from "./04-assertions.uk.md?raw";
import fixturesPageObjects from "./05-fixtures-page-objects.md?raw";
import fixturesPageObjectsUk from "./05-fixtures-page-objects.uk.md?raw";
import authentication from "./06-authentication.md?raw";
import authenticationUk from "./06-authentication.uk.md?raw";
import networkAndApi from "./07-network-and-api.md?raw";
import networkAndApiUk from "./07-network-and-api.uk.md?raw";
import debugging from "./08-debugging.md?raw";
import debuggingUk from "./08-debugging.uk.md?raw";
import runningAtScale from "./09-running-at-scale.md?raw";
import runningAtScaleUk from "./09-running-at-scale.uk.md?raw";
import ciCapstone from "./10-ci-capstone.md?raw";
import ciCapstoneUk from "./10-ci-capstone.uk.md?raw";

export interface PlaywrightSource {
  id: string;
  title: string;
  publisher: string;
  kind: string;
  url: string;
  role: string;
  checkedAt: string;
}

export interface PlaywrightTopic {
  id: string;
  label: string;
  labelUk: string;
  description: string;
  descriptionUk: string;
  status: "published";
  markdown: string;
  markdownUk: string;
  sourceIds: string[];
}

type TopicFields = Pick<PlaywrightTopic, "id" | "label" | "labelUk" | "description" | "descriptionUk">;

const chapter = (fields: TopicFields, markdown: string, markdownUk: string, sourceIds: string[]): PlaywrightTopic => ({
  ...fields,
  status: "published",
  markdown,
  markdownUk,
  sourceIds,
});

const topics: PlaywrightTopic[] = [
  chapter({
    id: "playwright-getting-started",
    label: "Getting started",
    labelUk: "Початок роботи",
    description: "How Playwright, pytest-playwright and the browser builds fit together, pinned installation, the first test, the base URL, running tests, and the TaskBoard lab used in every chapter.",
    descriptionUk: "Як поєднуються Playwright, pytest-playwright і збірки браузерів, встановлення із зафіксованими версіями, перший тест, базовий URL, запуск тестів і лабораторія TaskBoard, яка використовується в кожному розділі.",
  }, gettingStarted, gettingStartedUk, ["pw-intro", "pw-test-runners", "pytest-playwright-repo", "pw-running-tests", "pw-library", "pytest-playwright-asyncio", "pw-browsers"]),
  chapter({
    id: "playwright-locators",
    label: "Locators",
    labelUk: "Локатори",
    description: "Locators as lazy queries, choosing between role, label, text and test id, accessible names, filtering and chaining, strict mode, lists and frames.",
    descriptionUk: "Локатори як ліниві запити, вибір між роллю, міткою, текстом і test id, доступні імена, фільтрація й ланцюжки, strict mode, списки й фрейми.",
  }, locators, locatorsUk, ["pw-locators", "pw-other-locators", "locator", "pw-frames", "pw-writing-tests"]),
  chapter({
    id: "playwright-actionability",
    label: "Actionability and auto-waiting",
    labelUk: "Готовність до дії та автоочікування",
    description: "What Playwright checks before click, hover and fill, reading the call log of a TimeoutError, force and trial, keyboard input, and recorded Chromium runs of an overlay, a disabled and a hidden button.",
    descriptionUk: "Що Playwright перевіряє перед click, hover і fill, як читати журнал виклику TimeoutError, force і trial, клавіатурне введення та записані прогони Chromium для оверлею, вимкненої та прихованої кнопки.",
  }, actionability, actionabilityUk, ["actionability", "locator", "pointer-action", "injected-code", "trace-viewer"]),
  chapter({
    id: "playwright-assertions",
    label: "Web-first assertions",
    labelUk: "Web-first твердження",
    description: "Why a plain assert races the page, the assertions you will use most, negation, regex and timeouts, what to_have_text compares, soft assertions and what to assert.",
    descriptionUk: "Чому звичайний assert змагається зі сторінкою, найуживаніші твердження, заперечення, regex і таймаути, що порівнює to_have_text, м'які твердження і що варто перевіряти.",
  }, assertions, assertionsUk, ["pw-assertions", "pw-locator-assertions", "pw-page-assertions", "actionability", "pw-writing-tests"]),
  chapter({
    id: "playwright-fixtures-page-objects",
    label: "Fixtures, isolation and page objects",
    labelUk: "Фікстури, ізоляція та page objects",
    description: "The fixtures pytest-playwright provides, browser contexts and server-side isolation, your own fixtures, overriding context options, page objects and several users in one test.",
    descriptionUk: "Фікстури pytest-playwright, контексти браузера й ізоляція на сервері, власні фікстури, перевизначення параметрів контексту, page objects і кілька користувачів в одному тесті.",
  }, fixturesPageObjects, fixturesPageObjectsUk, ["pw-pytest-fixtures", "pw-test-runners", "pytest-playwright-repo", "pw-pom", "pw-writing-tests"]),
  chapter({
    id: "playwright-authentication",
    label: "Authentication and saved state",
    labelUk: "Автентифікація та збережений стан",
    description: "What storage state contains, signing in once per session, roles, what breaks shared state, signing in through the API and keeping state files out of Git.",
    descriptionUk: "Що містить storage state, вхід раз на сесію, ролі, що ламає спільний стан, вхід через API і як тримати файли стану поза Git.",
  }, authentication, authenticationUk, ["pw-auth", "pw-api-testing", "pw-api-request-context", "pw-test-runners", "pw-pytest-fixtures"]),
  chapter({
    id: "playwright-network-and-api",
    label: "Network mocking and API testing",
    labelUk: "Мокування мережі та тестування API",
    description: "Routing requests, mocking responses, simulating server errors and dropped connections, patching real responses, waiting for a request, API tests with APIRequestContext and API setup for UI tests.",
    descriptionUk: "Маршрутизація запитів, мокування відповідей, імітація помилок сервера й розірваних з'єднань, зміна справжніх відповідей, очікування запиту, тести API з APIRequestContext і підготовка даних через API для UI-тестів.",
  }, networkAndApi, networkAndApiUk, ["pw-network", "pw-mock", "pw-route", "pw-api-testing", "pw-api-request-context", "pw-events"]),
  chapter({
    id: "playwright-debugging",
    label: "Debugging: traces, inspector and codegen",
    labelUk: "Налагодження: трейси, інспектор і codegen",
    description: "A debugging order, traces from pytest, recording and grouping traces yourself, PWDEBUG and the inspector, codegen as a locator finder, screenshots, readable locator names and page errors.",
    descriptionUk: "Порядок налагодження, трейси з pytest, власний запис і групування трейсів, PWDEBUG та інспектор, codegen для пошуку локаторів, скриншоти, зрозумілі імена локаторів і помилки сторінки.",
  }, debugging, debuggingUk, ["trace-viewer", "pw-tracing", "pw-debug", "pw-codegen", "pw-events", "pw-test-runners"]),
  chapter({
    id: "playwright-running-at-scale",
    label: "Browsers, devices, parallel runs and retries",
    labelUk: "Браузери, пристрої, паралельний запуск і повтори",
    description: "Choosing browsers, device emulation, locale and time zone per test, parametrized data, parallel runs with pytest-xdist, and a retry policy that does not hide flaky tests.",
    descriptionUk: "Вибір браузерів, емуляція пристроїв, локаль і часовий пояс для окремого тесту, параметризовані дані, паралельний запуск з pytest-xdist і політика повторів, яка не ховає нестабільні тести.",
  }, runningAtScale, runningAtScaleUk, ["pw-browsers", "pw-emulation", "pw-test-runners", "pw-pytest-xdist", "pytest-rerunfailures"]),
  chapter({
    id: "playwright-ci-capstone",
    label: "CI and the capstone project",
    labelUk: "CI та фінальний проєкт",
    description: "What a CI job needs, a GitHub Actions workflow with trace artifacts, triaging a red job, an end-to-end release checklist test, dialogs, and an exercise that extends the lab.",
    descriptionUk: "Що потрібно завданню CI, workflow GitHub Actions з артефактами трейсів, розбір червоного завдання, наскрізний тест чекліста релізу, діалоги і вправа, що розширює лабораторію.",
  }, ciCapstone, ciCapstoneUk, ["pw-ci", "pw-ci-intro", "gh-artifacts", "pw-dialogs", "pw-api-testing", "trace-viewer"]),
];

export const playwrightCatalog = {
  title: "Playwright for Python",
  titleUk: "Playwright для Python",
  description: "Browser test automation with Playwright and pytest: locators, auto-waiting, assertions, fixtures, authentication, network mocking, API tests, debugging, parallel runs and CI.",
  descriptionUk: "Автоматизація браузерних тестів з Playwright і pytest: локатори, автоочікування, твердження, фікстури, автентифікація, мокування мережі, тести API, налагодження, паралельний запуск і CI.",
  sources: sourcesData as PlaywrightSource[],
  topics,
};

export default playwrightCatalog;

/** The tutorial is the "playwright" track of the Test automation page; these are its chapters in reading order. */
export const PLAYWRIGHT_TRACK_ID = "playwright";
export const playwrightChapterIds = topics.map((topic) => topic.id);
