import type { ErrorKind } from "./engine";
import type { StoreStrings } from "./store-fixture";

export type Copy = Readonly<{ en: string; uk: string }>;
export type TopicGroup = "locators" | "actions" | "behaviour";
export type TopicKind = "locator" | "actionability" | "waiting";

export type Example = Readonly<{
  /** Python source; TypeScript is generated from it. */
  code: (t: StoreStrings) => string;
  note: Copy;
  /** How many elements the last statement resolves to on a fresh page. */
  matches?: number;
  /** The error this example is meant to show. */
  error?: ErrorKind;
}>;

export type Topic = Readonly<{
  id: string;
  group: TopicGroup;
  kind: TopicKind;
  title: Copy;
  /** Paragraphs of the answer. `code` in backticks renders as inline code. */
  answer: readonly Copy[];
  examples: readonly Example[];
  /** Canonical section links, without the lang parameter. */
  learningPath: string;
  technicalReference: string;
}>;

export const TOPIC_GROUPS: Readonly<Record<TopicGroup, Copy>> = {
  locators: { en: "Locators", uk: "Локатори" },
  actions: { en: "Actions and assertions", uk: "Дії та перевірки" },
  behaviour: { en: "How Playwright waits", uk: "Як Playwright чекає" },
};

const LOCATORS_CHAPTER = "/learn/automation?topic=playwright-locators&track=playwright";
const ASSERTIONS_CHAPTER = "/learn/automation?topic=playwright-assertions&track=playwright";
const ACTIONABILITY_CHAPTER = "/learn/automation?topic=playwright-actionability&track=playwright";
const LOCATORS_REFERENCE = "/learn/automation?topic=playwright-ref-locators&track=playwright-reference";
const ASSERTIONS_REFERENCE = "/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference";

const productCards = (t: StoreStrings) => `page.get_by_role("list", name="${t.products}").get_by_role("listitem")`;

export const TOPICS: readonly Topic[] = [
  {
    id: "role",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_role: role and accessible name", uk: "get_by_role: роль і доступне ім'я" },
    answer: [
      {
        en: "`get_by_role` matches explicit and implicit ARIA roles (button, link, textbox, heading…) and optionally the computed accessible name. It reflects accessibility semantics, rather than querying a particular screen reader's tree.",
        uk: "`get_by_role` знаходить елементи за явною або неявною роллю ARIA (button, link, textbox, heading…) і, за потреби, обчисленим доступним ім'ям. Він використовує семантику доступності, а не дерево конкретного скрінрідера.",
      },
      {
        en: "The name comes from the content for buttons, links and headings, from the label for form fields, from `alt` for images, and from `title` as a last resort. `name=` matches a case-insensitive substring by default; `exact=True` requires the whole name with matching case; a regular expression is also accepted.",
        uk: "Ім'я береться з вмісту для кнопок, посилань і заголовків, з підпису для полів форми, з `alt` для зображень і з `title` в останню чергу. За замовчуванням `name=` шукає частину рядка без урахування регістру; `exact=True` вимагає повного імені з тим самим регістром; також можна передати регулярний вираз.",
      },
      {
        en: "Role locators are a useful default because they express how a control is identified. Names and roles can still change, including translations and ARIA changes.",
        uk: "Локатори за роллю — хороший початковий вибір: вони описують, як ідентифікується елемент. Імена й ролі можуть змінюватися, зокрема при перекладі чи зміні ARIA.",
      },
    ],
    examples: [
      { code: () => `page.get_by_role("button")`, note: { en: "Every button, including the disabled one and the icon button.", uk: "Усі кнопки, разом з вимкненою та кнопкою-іконкою." }, matches: 6 },
      { code: (t) => `page.get_by_role("button", name="${t.signIn}")`, note: { en: "The name narrows it to one button.", uk: "Ім'я звужує пошук до однієї кнопки." }, matches: 1 },
      { code: (t) => `page.get_by_role("button", name="${t.signIn.toLowerCase()}", exact=True)`, note: { en: "exact=True is case-sensitive, so nothing matches.", uk: "exact=True враховує регістр, тому збігів немає." }, matches: 0 },
      { code: (t) => `page.get_by_role("button", name=re.compile(r"^${t.addToCart.split(" ")[0].toLowerCase()}", re.IGNORECASE))`, note: { en: "A regular expression for the name.", uk: "Регулярний вираз для імені." }, matches: 4 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=roles-and-accessible-names`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "role-options",
    group: "locators",
    kind: "locator",
    title: { en: "Role options: level, checked, disabled, expanded", uk: "Опції ролі: level, checked, disabled, expanded" },
    answer: [
      {
        en: "Besides `name`, role locators can filter by semantic state: `level` for headings, `checked`, `disabled`, `expanded`, `pressed` and `selected`. These options apply to the roles that support them; a CSS class alone does not set ARIA state.",
        uk: "Крім `name`, локатори за роллю можуть фільтрувати за семантичним станом: `level` для заголовків, `checked`, `disabled`, `expanded`, `pressed` і `selected`. Опції застосовуються до ролей, що їх підтримують; сам CSS-клас не задає стан ARIA.",
      },
      {
        en: "`expanded=False` matches only elements that declare `aria-expanded=\"false\"`, not every element without the attribute.",
        uk: "`expanded=False` знаходить лише елементи з `aria-expanded=\"false\"`, а не всі елементи без цього атрибута.",
      },
    ],
    examples: [
      { code: () => `page.get_by_role("heading", level=1)`, note: { en: "The h1 only.", uk: "Лише h1." }, matches: 1 },
      { code: () => `page.get_by_role("heading", level=3)`, note: { en: "One heading per product card.", uk: "По одному заголовку на картку товару." }, matches: 4 },
      { code: () => `page.get_by_role("button", disabled=True)`, note: { en: "The sold-out product's button.", uk: "Кнопка товару, якого немає в наявності." }, matches: 1 },
      { code: () => `page.get_by_role("checkbox", checked=False)`, note: { en: "Unticked checkboxes.", uk: "Непозначені прапорці." }, matches: 1 },
      { code: () => `page.get_by_role("button", expanded=False)`, note: { en: "The help button declares aria-expanded.", uk: "Кнопка довідки має aria-expanded." }, matches: 1 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=roles-and-accessible-names`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "label",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_label: form fields", uk: "get_by_label: поля форми" },
    answer: [
      {
        en: "`get_by_label` finds a form control by the text a person reads next to it. It follows `<label for>`, a wrapping `<label>`, `aria-labelledby` and `aria-label`.",
        uk: "`get_by_label` знаходить поле форми за текстом, який людина читає поруч. Він враховує `<label for>`, обгортку `<label>`, `aria-labelledby` та `aria-label`.",
      },
      {
        en: "Prefer it to positional CSS such as `locator(\"input\").nth(1)`: add a field above and a positional locator quietly types into the wrong one.",
        uk: "Він кращий за позиційний CSS на кшталт `locator(\"input\").nth(1)`: додайте поле вище, і позиційний локатор мовчки друкуватиме не туди.",
      },
    ],
    examples: [
      { code: (t) => `page.get_by_label("${t.email}")`, note: { en: "<label for=\"email\">.", uk: "<label for=\"email\">." }, matches: 1 },
      { code: (t) => `page.get_by_label("${t.remember}")`, note: { en: "A checkbox inside its label.", uk: "Прапорець усередині свого підпису." }, matches: 1 },
      { code: (t) => `page.get_by_label("${t.sortBy}")`, note: { en: "A <select> works the same way.", uk: "<select> працює так само." }, matches: 1 },
      { code: (t) => `page.get_by_label("${t.search}")`, note: { en: "aria-label counts as a label too.", uk: "aria-label теж вважається підписом." }, matches: 1 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "placeholder",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_placeholder", uk: "get_by_placeholder" },
    answer: [
      {
        en: "`get_by_placeholder` matches the hint text shown inside an empty field. Use it when a field has no visible label.",
        uk: "`get_by_placeholder` шукає підказку, яку видно в порожньому полі. Він доречний, коли поле не має видимого підпису.",
      },
      {
        en: "Watch the role: `<input type=\"search\">` is a `searchbox`, not a `textbox`, so `get_by_role(\"textbox\")` does not find it.",
        uk: "Зверніть увагу на роль: `<input type=\"search\">` — це `searchbox`, а не `textbox`, тому `get_by_role(\"textbox\")` його не знайде.",
      },
    ],
    examples: [
      { code: (t) => `page.get_by_placeholder("${t.searchPlaceholder}")`, note: { en: "The search field.", uk: "Поле пошуку." }, matches: 1 },
      { code: () => `page.get_by_role("textbox")`, note: { en: "Email and password only: the search field is a searchbox.", uk: "Лише ел. пошта й пароль: поле пошуку має роль searchbox." }, matches: 2 },
      { code: () => `page.get_by_role("searchbox")`, note: { en: "The search field by its role.", uk: "Поле пошуку за роллю." }, matches: 1 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "text",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_text: matching rules", uk: "get_by_text: правила збігу" },
    answer: [
      {
        en: "`get_by_text` matches a substring, ignores case and collapses whitespace. It returns the smallest element that contains the text, so a card with a matching heading gives you the heading, not the card.",
        uk: "`get_by_text` шукає частину рядка, не зважає на регістр і стискає пробіли. Він повертає найменший елемент, що містить текст, тож для картки зі збігом у заголовку ви отримаєте заголовок, а не картку.",
      },
      {
        en: "`exact=True` requires the whole text with matching case. Text locators suit non-interactive content; for buttons and links prefer roles. Hidden elements still match, unlike role locators.",
        uk: "`exact=True` вимагає повного тексту з тим самим регістром. Текстові локатори підходять для неінтерактивного вмісту; для кнопок і посилань краще ролі. На відміну від локаторів за роллю, приховані елементи теж збігаються.",
      },
    ],
    examples: [
      { code: (t) => `page.get_by_text("${t.textProbe}")`, note: { en: "The promo line and a footer link.", uk: "Рядок з акцією та посилання у футері." }, matches: 2 },
      { code: (t) => `page.get_by_text("${t.shipping}")`, note: { en: "The full sentence is unique.", uk: "Повне речення унікальне." }, matches: 1 },
      { code: (t) => `page.get_by_text("${t.items[1].name.split(" ")[0]}", exact=True)`, note: { en: "exact=True needs the whole text, so a single word matches nothing.", uk: "exact=True потребує всього тексту, тож одне слово нічого не знаходить." }, matches: 0 },
      { code: (t) => `page.get_by_text(re.compile(r"${t.pricePattern}"))`, note: { en: "A regular expression: every price.", uk: "Регулярний вираз: усі ціни." }, matches: 4 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "alt-text",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_alt_text: images", uk: "get_by_alt_text: зображення" },
    answer: [
      {
        en: "Images are found by their `alt` text, which is also their accessible name. An image with `alt=\"\"` is decorative: its role is `presentation`, so `get_by_role(\"img\")` skips it.",
        uk: "Зображення шукають за текстом `alt`, який водночас є їхнім доступним ім'ям. Зображення з `alt=\"\"` декоративне: його роль `presentation`, тож `get_by_role(\"img\")` його пропускає.",
      },
    ],
    examples: [
      { code: (t) => `page.get_by_alt_text("${t.items[1].name}")`, note: { en: "One product photo.", uk: "Одне фото товару." }, matches: 1 },
      { code: (t) => `page.get_by_role("img", name="${t.items[1].name}")`, note: { en: "The same image through its role.", uk: "Те саме зображення через роль." }, matches: 1 },
      { code: () => `page.get_by_role("img")`, note: { en: "All product photos.", uk: "Усі фото товарів." }, matches: 4 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "title",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_title and icon buttons", uk: "get_by_title і кнопки-іконки" },
    answer: [
      {
        en: "The round “?” button in the header has only an icon. With no text content, its accessible name falls back to the `title` attribute, so both `get_by_title` and a role locator with that name find it. The visible “?” is drawn by an SVG marked `aria-hidden` and is not part of the name.",
        uk: "Кругла кнопка «?» у шапці має лише іконку. Без текстового вмісту її доступне ім'я береться з атрибута `title`, тож її знаходять і `get_by_title`, і локатор за роллю з цим ім'ям. Видимий знак «?» малює SVG з `aria-hidden`, і до імені він не входить.",
      },
    ],
    examples: [
      { code: (t) => `page.get_by_title("${t.openHelp}")`, note: { en: "By the title attribute.", uk: "За атрибутом title." }, matches: 1 },
      { code: (t) => `page.get_by_role("button", name="${t.openHelp}")`, note: { en: "The title is the button's name.", uk: "title — це ім'я кнопки." }, matches: 1 },
      { code: () => `page.get_by_role("button", name="?")`, note: { en: "The glyph is not the name.", uk: "Символ на кнопці не є її ім'ям." }, matches: 0 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "test-id",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_test_id", uk: "get_by_test_id" },
    answer: [
      {
        en: "A test id is an explicit contract with developers. It survives redesigns and copy changes if the contract is preserved. Playwright reads `data-testid` by default (configurable with `selectors.set_test_id_attribute`) and matches strings exactly, including case.",
        uk: "Test id — явний контракт із розробниками. Він переживає редизайн і зміну текстів, якщо контракт зберігається. Playwright за замовчуванням читає `data-testid` (змінюється через `selectors.set_test_id_attribute`) і порівнює рядки точно, з урахуванням регістру.",
      },
      {
        en: "Use it when nothing user-facing identifies the element, like the cart counter, which is just a number.",
        uk: "Він доречний, коли елемент не має нічого видимого, за чим його можна знайти, як лічильник кошика, що є просто числом.",
      },
    ],
    examples: [
      { code: () => `page.get_by_test_id("cart-count")`, note: { en: "The cart counter.", uk: "Лічильник кошика." }, matches: 1 },
      { code: () => `page.get_by_test_id("Cart-Count")`, note: { en: "Test ids are case-sensitive.", uk: "Test id враховує регістр." }, matches: 0 },
      { code: () => `page.get_by_test_id(re.compile(r"-(count|status)$"))`, note: { en: "A regular expression over test ids.", uk: "Регулярний вираз за test id." }, matches: 2 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=test-ids`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "chaining",
    group: "locators",
    kind: "locator",
    title: { en: "Chaining: search inside another locator", uk: "Ланцюжки: пошук усередині іншого локатора" },
    answer: [
      {
        en: "Calling a locator method on a locator searches only inside the elements the first one found. Landmarks such as `navigation`, `main`, `banner` and `contentinfo` (the footer) make good scopes.",
        uk: "Метод локатора, викликаний на іншому локаторі, шукає лише всередині вже знайдених елементів. Орієнтири на кшталт `navigation`, `main`, `banner` і `contentinfo` (футер) добре підходять як область пошуку.",
      },
    ],
    examples: [
      { code: (t) => `page.get_by_role("link", name="${t.help}")`, note: { en: "Two Help links: header and footer.", uk: "Два посилання «Допомога»: у шапці й у футері." }, matches: 2 },
      { code: (t) => `page.get_by_role("navigation").get_by_role("link", name="${t.help}")`, note: { en: "Only the one in the top navigation.", uk: "Лише те, що у верхній навігації." }, matches: 1 },
      { code: (t) => `page.get_by_role("contentinfo").get_by_role("link", name="${t.help}")`, note: { en: "Only the footer one.", uk: "Лише те, що у футері." }, matches: 1 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=filtering-and-chaining`,
    technicalReference: `${LOCATORS_REFERENCE}&section=search-boundaries-and-collections`,
  },
  {
    id: "strictness",
    group: "locators",
    kind: "locator",
    title: { en: "Strict mode violation", uk: "Strict mode violation" },
    answer: [
      {
        en: "Locators are strict: an action such as `click()` or `fill()` fails when the locator matches more than one element, instead of guessing. The error lists every match together with a locator that would find just that one.",
        uk: "Локатори строгі: дія на кшталт `click()` чи `fill()` падає, якщо локатор знаходить більше одного елемента, а не вгадує. Помилка перелічує кожен збіг разом з локатором, який знайшов би саме його.",
      },
      {
        en: "Fix it by narrowing the locator (a name, a scope, `filter`), not with `first`, unless position is what the test checks. `count()` and `all_text_contents()` are not strict.",
        uk: "Виправляйте це звуженням локатора (ім'я, область пошуку, `filter`), а не через `first`, якщо тільки позиція не є предметом перевірки. `count()` і `all_text_contents()` не строгі.",
      },
    ],
    examples: [
      { code: (t) => `page.get_by_role("button", name="${t.addToCart}").click()`, note: { en: "Four buttons match, so click() refuses.", uk: "Збігаються чотири кнопки, тому click() відмовляється." }, matches: 4, error: "strict" },
      { code: (t) => `page.get_by_role("listitem").filter(has_text="${t.items[1].name}").get_by_role("button").click()`, note: { en: "Scoped to one card, the click goes through.", uk: "В межах однієї картки клік проходить." }, matches: 1 },
      { code: (t) => `page.get_by_role("button", name="${t.addToCart}").count()`, note: { en: "count() is not strict.", uk: "count() не строгий." }, matches: 4 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=strictness`,
    technicalReference: `${LOCATORS_REFERENCE}&section=strict-mode-violation`,
  },
  {
    id: "filter",
    group: "locators",
    kind: "locator",
    title: { en: "filter(): has_text, has, has_not", uk: "filter(): has_text, has, has_not" },
    answer: [
      {
        en: "`filter()` keeps some of the elements a locator found. `has_text` keeps elements whose text contains a string (case-insensitive) or matches a regular expression; `has_not_text` does the opposite.",
        uk: "`filter()` залишає частину знайдених локатором елементів. `has_text` залишає елементи, текст яких містить рядок (без урахування регістру) або відповідає регулярному виразу; `has_not_text` робить протилежне.",
      },
      {
        en: "`has` keeps elements that contain another locator, and `has_not` those that do not. The inner locator is searched inside each candidate, so write it as if the card were the whole page.",
        uk: "`has` залишає елементи, всередині яких є інший локатор, а `has_not` — ті, де його немає. Внутрішній локатор шукається в кожному кандидаті окремо, тож пишіть його так, ніби картка — це вся сторінка.",
      },
    ],
    examples: [
      { code: (t) => `page.get_by_role("listitem").filter(has_text="${t.searchTerm}")`, note: { en: "Cards whose text contains the word.", uk: "Картки, текст яких містить слово." }, matches: 2 },
      { code: () => `page.get_by_role("listitem").filter(has=page.get_by_role("button", disabled=True))`, note: { en: "The card with a disabled button.", uk: "Картка з вимкненою кнопкою." }, matches: 1 },
      { code: (t) => `page.get_by_role("listitem").filter(has=page.get_by_role("heading")).filter(has_not_text="${t.soldOut}")`, note: { en: "Product cards that are in stock.", uk: "Картки товарів, які є в наявності." }, matches: 3 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=filtering-and-chaining`,
    technicalReference: `${LOCATORS_REFERENCE}&section=search-boundaries-and-collections`,
  },
  {
    id: "rows",
    group: "locators",
    kind: "locator",
    title: { en: "Table rows and regular expressions", uk: "Рядки таблиці та регулярні вирази" },
    answer: [
      {
        en: "A table row's accessible name is the text of its cells joined with spaces, so a regular expression for the name selects a row by one cell. `filter(has_text=…)` on the rows does the same job and reads better for longer tables.",
        uk: "Доступне ім'я рядка таблиці — це текст його клітинок через пробіл, тож регулярний вираз для імені вибирає рядок за однією клітинкою. `filter(has_text=…)` на рядках робить те саме і краще читається для довших таблиць.",
      },
      {
        en: "In Python, pass `re.compile(r\"…\")`; in TypeScript, a `/…/` literal.",
        uk: "У Python передавайте `re.compile(r\"…\")`; у TypeScript — літерал `/…/`.",
      },
    ],
    examples: [
      { code: () => `page.get_by_role("row")`, note: { en: "The header row and three orders.", uk: "Рядок заголовків і три замовлення." }, matches: 4 },
      { code: () => `page.get_by_role("row", name=re.compile(r"#1042"))`, note: { en: "The row for one order.", uk: "Рядок одного замовлення." }, matches: 1 },
      { code: () => `page.get_by_role("row").filter(has_text="#1042").get_by_role("link")`, note: { en: "The link inside that row.", uk: "Посилання всередині цього рядка." }, matches: 1 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=filtering-and-chaining`,
    technicalReference: `${LOCATORS_REFERENCE}&section=search-boundaries-and-collections`,
  },
  {
    id: "nth",
    group: "locators",
    kind: "locator",
    title: { en: "first, last, nth", uk: "first, last, nth" },
    answer: [
      {
        en: "`first`, `last` and `nth(i)` pick by position, counted from zero; `nth(-1)` is the last one. Position is the most fragile thing to depend on: sort the catalog by price on the right and the same locator points at another product.",
        uk: "`first`, `last` і `nth(i)` вибирають за позицією, рахуючи з нуля; `nth(-1)` — останній. Позиція — найкрихкіша опора: відсортуйте каталог за ціною праворуч, і той самий локатор вкаже на інший товар.",
      },
      {
        en: "Use them when the order is what you test, for example “the newest order is on top”. In Python `first` and `last` are properties; in TypeScript they are methods.",
        uk: "Використовуйте їх, коли перевіряєте саме порядок, наприклад «найновіше замовлення вгорі». У Python `first` і `last` — властивості, у TypeScript — методи.",
      },
    ],
    examples: [
      { code: (t) => `${productCards(t)}.first`, note: { en: "The first product card.", uk: "Перша картка товару." }, matches: 1 },
      { code: (t) => `${productCards(t)}.nth(-1)`, note: { en: "The last one.", uk: "Остання." }, matches: 1 },
      { code: () => `page.get_by_role("listitem").first`, note: { en: "Not a product: the navigation has list items too.", uk: "Це не товар: у навігації теж є пункти списку." }, matches: 1 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=lists-and-frames`,
    technicalReference: `${LOCATORS_REFERENCE}&section=strict-mode-violation`,
  },
  {
    id: "css-xpath",
    group: "locators",
    kind: "locator",
    title: { en: "CSS and XPath with locator()", uk: "CSS і XPath через locator()" },
    answer: [
      {
        en: "`page.locator()` accepts CSS, and XPath when the string starts with `//`. Playwright adds pseudo-classes such as `:has-text()` and `:visible`. It is the way out for markup with no useful role, label or test id.",
        uk: "`page.locator()` приймає CSS, а якщо рядок починається з `//`, то XPath. Playwright додає псевдокласи на кшталт `:has-text()` і `:visible`. Це запасний вихід для розмітки без корисної ролі, підпису чи test id.",
      },
      {
        en: "CSS and XPath may depend on fragile structure, classes or position. A stable CSS attribute can be more resilient than a changing label. Choose the contract that identifies the intended element.",
        uk: "CSS і XPath можуть залежати від нестабільної структури, класів або позиції. Стабільний CSS-атрибут іноді надійніший за змінний підпис. Обирайте контракт, що ідентифікує потрібний елемент.",
      },
    ],
    examples: [
      { code: () => `page.locator("[data-testid=cart-count]")`, note: { en: "A CSS attribute selector.", uk: "CSS-селектор за атрибутом." }, matches: 1 },
      { code: (t) => `page.locator("button:has-text(\\"${t.addToCart}\\")")`, note: { en: "Playwright's :has-text() pseudo-class.", uk: "Псевдоклас :has-text() від Playwright." }, matches: 4 },
      { code: () => `page.locator("//table//td[text()='#1042']")`, note: { en: "XPath, because the string starts with //.", uk: "XPath, бо рядок починається з //." }, matches: 1 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
    technicalReference: `${LOCATORS_REFERENCE}&section=choose-the-contract`,
  },
  {
    id: "actions",
    group: "actions",
    kind: "locator",
    title: { en: "Actions: fill, check, click", uk: "Дії: fill, check, click" },
    answer: [
      {
        en: "The editor previews lines in order. In real Playwright, the required actionability checks depend on the action: a click needs pointer readiness and stability, while fill checks editability. `fill()` replaces text; `check()` verifies the resulting checked state.",
        uk: "Редактор послідовно демонструє рядки. У справжньому Playwright перевірки готовності залежать від дії: клік потребує доступності для вказівника й стабільності, а fill перевіряє можливість редагування. `fill()` замінює текст; `check()` перевіряє стан прапорця.",
      },
      {
        en: "Each run starts from a clean page; the preview reports the current blocker immediately without waiting. See Actionability for recorded browser runs and the real action-specific checks.",
        uk: "Кожен запуск починається з чистої сторінки; перегляд одразу показує поточну перешкоду без очікування. Справжні прогони й перевірки для різних дій — у темі Actionability.",
      },
    ],
    examples: [
      {
        code: (t) => [
          `page.get_by_label("${t.email}").fill("qa@example.com")`,
          `page.get_by_label("${t.password}").fill("secret")`,
          `page.get_by_label("${t.remember}").check()`,
          `page.get_by_role("button", name="${t.signIn}").click()`,
        ].join("\n"),
        note: { en: "Sign in. The form shows who signed in.", uk: "Вхід. Форма показує, хто увійшов." },
        matches: 1,
      },
      { code: (t) => `page.get_by_role("button", name="${t.addToCart}").nth(2).click()`, note: { en: "A disabled button: the click waits for it to become enabled.", uk: "Вимкнена кнопка: клік чекає, поки вона ввімкнеться." }, matches: 1, error: "timeout" },
      { code: (t) => `page.get_by_role("button", name="${t.signIn}").fill("text")`, note: { en: "fill() works only on inputs, textareas and contenteditable.", uk: "fill() працює лише з полями вводу, textarea та contenteditable." }, matches: 1, error: "unsupported" },
    ],
    learningPath: `${ACTIONABILITY_CHAPTER}&section=action-matrix`,
    technicalReference: `${LOCATORS_REFERENCE}&section=actions-and-state`,
  },
  {
    id: "expect",
    group: "actions",
    kind: "locator",
    title: { en: "expect(): web-first assertions", uk: "expect(): веб-перевірки" },
    answer: [
      {
        en: "Real `expect(locator)` retries until the condition holds or its own timeout expires. A plain `assert locator.text_content() == …` compares one value after the locator resolves. The editor checks the current state once; the Waiting demo shows the timing difference.",
        uk: "Справжній `expect(locator)` повторює перевірку до виконання умови або завершення власного таймауту. Звичайний `assert locator.text_content() == …` порівнює одне значення після знаходження елемента. Редактор перевіряє поточний стан один раз; демо очікувань показує різницю в часі.",
      },
      {
        en: "`to_have_text` compares the whole text after collapsing whitespace; `to_contain_text` accepts a substring. Negate with `not_to_…` in Python and `.not.` in TypeScript.",
        uk: "`to_have_text` порівнює весь текст після стискання пробілів; `to_contain_text` приймає частину рядка. Заперечення — `not_to_…` у Python і `.not.` у TypeScript.",
      },
    ],
    examples: [
      {
        code: (t) => [
          `page.get_by_role("listitem").filter(has_text="${t.items[0].name}").get_by_role("button").click()`,
          `expect(page.get_by_test_id("cart-count")).to_have_text("1")`,
        ].join("\n"),
        note: { en: "Add a product, then check the counter.", uk: "Додати товар і перевірити лічильник." },
        matches: 1,
      },
      { code: () => `expect(page.get_by_test_id("cart-count")).to_have_text("1")`, note: { en: "Without the click the assertion fails and shows the actual value.", uk: "Без кліку перевірка падає і показує фактичне значення." }, matches: 1, error: "assertion" },
      { code: (t) => `expect(page.get_by_role("button", name="${t.addToCart}")).to_have_count(4)`, note: { en: "to_have_count is not strict.", uk: "to_have_count не строгий." }, matches: 4 },
    ],
    learningPath: `${ASSERTIONS_CHAPTER}&section=assertions-you-will-use-most`,
    technicalReference: `${ASSERTIONS_REFERENCE}&section=collection-and-state-assertions`,
  },
  {
    id: "hidden",
    group: "actions",
    kind: "locator",
    title: { en: "Hidden elements and to_have_count", uk: "Приховані елементи й to_have_count" },
    answer: [
      {
        en: "Typing in the search box hides cards with the HTML hidden attribute. Those cards are excluded by default from role locators. ARIA exposure and CSS visibility are separate concepts: aria-hidden can exclude a visually visible element.",
        uk: "Введення в поле пошуку приховує картки атрибутом hidden. За замовчуванням локатори за роллю виключають такі картки. Семантична доступність і CSS-видимість — різні речі: aria-hidden може виключити візуально видимий елемент.",
      },
      {
        en: "`get_by_text` and `locator()` can still match hidden elements. Use `include_hidden=True` to include hidden elements in a role locator; use `filter(visible=True)` to keep only visible matches.",
        uk: "`get_by_text` і `locator()` можуть знаходити приховані елементи. `include_hidden=True` включає приховані елементи в локатор за роллю; `filter(visible=True)` залишає лише видимі збіги.",
      },
    ],
    examples: [
      {
        code: (t) => `page.get_by_placeholder("${t.searchPlaceholder}").fill("${t.searchTerm}")\nexpect(${productCards(t)}).to_have_count(2)`,
        note: { en: "Two cards stay visible.", uk: "Видимими залишаються дві картки." },
        matches: 2,
      },
      {
        code: (t) => `page.get_by_placeholder("${t.searchPlaceholder}").fill("${t.searchTerm}")\npage.locator(".card").count()`,
        note: { en: "CSS still counts all four, hidden ones included.", uk: "CSS і далі рахує всі чотири, разом із прихованими." },
        matches: 4,
      },
      { code: (t) => `page.get_by_role("button", name="${t.close}", include_hidden=True)`, note: { en: "The closed help dialog's button.", uk: "Кнопка закритого вікна довідки." }, matches: 1 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=roles-and-accessible-names`,
    technicalReference: `${LOCATORS_REFERENCE}&section=actions-and-state`,
  },
  {
    id: "actionability",
    group: "behaviour",
    kind: "actionability",
    title: { en: "Actionability: why a click waits", uk: "Готовність до дії: чому клік чекає" },
    answer: [
      {
        en: "Before `click()` Playwright waits until the target is visible, stable, enabled and actually receives the pointer event. `hover()` needs fewer checks. These are real Chromium runs recorded with traces.",
        uk: "Перед `click()` Playwright чекає, доки ціль стане видимою, стабільною, ввімкненою і справді отримуватиме подію вказівника. `hover()` потребує менше перевірок. Це справжні прогони в Chromium, записані з трейсами.",
      },
      {
        en: "Pick a button state, compare the two actions, then try the same button on the right.",
        uk: "Виберіть стан кнопки, порівняйте дві дії, а потім спробуйте ту саму кнопку праворуч.",
      },
    ],
    examples: [],
    learningPath: `${ACTIONABILITY_CHAPTER}&section=action-matrix`,
    technicalReference: `${LOCATORS_REFERENCE}&section=actions-and-state`,
  },
  {
    id: "locator-lifecycle",
    group: "locators",
    kind: "locator",
    title: { en: "Lazy locators and dynamic DOM", uk: "Ліниві локатори й динамічний DOM" },
    answer: [
      {
        en: "Creating a Locator records a query; it does not retrieve an element yet. Actions and assertions resolve that query again. The preview highlights a locator immediately so you can inspect its current matches.",
        uk: "Створення Locator зберігає запит, а не отримує елемент. Дії та перевірки знаходять елемент заново. Перегляд одразу підсвічує поточні збіги для наочності.",
      },
      {
        en: "Sort the products or filter them using the search field. A new resolution can return a different first product, while a locator tied to a named product remains specific.",
        uk: "Відсортуйте товари або відфільтруйте їх пошуком. Наступний пошук може повернути інший перший товар, а локатор за назвою залишиться прив'язаним до конкретного товару.",
      },
    ],
    examples: [
      { code: (t) => `products = ${productCards(t)}\npage.get_by_label("${t.sortBy}").select_option("price")\nexpect(products.first).to_contain_text("${t.items[2].name}")`, note: { en: "The saved locator resolves the new first card after sorting.", uk: "Збережений локатор знаходить нову першу картку після сортування." }, matches: 1 },
      { code: (t) => `products = ${productCards(t)}\npage.get_by_placeholder("${t.searchPlaceholder}").fill("${t.searchTerm}")\nexpect(products).to_have_count(2)`, note: { en: "The same query sees the filtered list.", uk: "Той самий запит бачить відфільтрований список." }, matches: 2 },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=a-locator-is-a-query-re-run-on-demand`,
    technicalReference: `${LOCATORS_REFERENCE}&section=search-boundaries-and-collections`,
  },
  {
    id: "combinations",
    group: "locators",
    kind: "locator",
    title: { en: "Combining locators: and, or", uk: "Комбінації локаторів: and, or" },
    answer: [
      { en: "Python `and_()` and TypeScript `and()` select the intersection of two locators. `or_()` / `or()` select their union. If both alternatives match, a single-target action can still fail strictness.", uk: "Python `and_()` і TypeScript `and()` визначають перетин локаторів. `or_()` / `or()` визначають їх об'єднання. Якщо збігаються обидві альтернативи, дія з однією ціллю все ще може порушити strict mode." },
      { en: "Use a combination for alternative or simultaneous conditions; use chaining and filter(has=…) for containment.", uk: "Комбінуйте локатори для альтернативних або одночасних умов; для пошуку всередині використовуйте ланцюжки й filter(has=…)." },
    ],
    examples: [
      { code: (t) => `page.get_by_role("button").and_(page.get_by_title("${t.openHelp}"))`, note: { en: "Intersection: the icon button.", uk: "Перетин: кнопка-іконка." }, matches: 1 },
      { code: (t) => `page.get_by_role("button", name="${t.signIn}").or_(page.get_by_title("${t.openHelp}"))`, note: { en: "Union: two distinct buttons.", uk: "Об'єднання: дві різні кнопки." }, matches: 2 },
      { code: (t) => `page.get_by_role("button", name="${t.signIn}").or_(page.get_by_title("${t.openHelp}")).click()`, note: { en: "Both alternatives exist: the click is ambiguous.", uk: "Обидві альтернативи є: клік неоднозначний." }, matches: 2, error: "strict" },
    ],
    learningPath: `${LOCATORS_CHAPTER}&section=filtering-and-chaining`,
    technicalReference: `${LOCATORS_REFERENCE}&section=search-boundaries-and-collections`,
  },
  {
    id: "reads",
    group: "actions",
    kind: "locator",
    title: { en: "Reading text, value and attributes", uk: "Читання тексту, значення й атрибутів" },
    answer: [
      { en: "`text_content()` reads DOM text, `inner_text()` reads rendered text, and `input_value()` reads the current value of a form control. An HTML value attribute may differ from the live input value.", uk: "`text_content()` читає текст DOM, `inner_text()` — відображений текст, а `input_value()` — поточне значення поля форми. HTML-атрибут value може відрізнятися від фактичного значення." },
      { en: "These getters return values rather than retrying an assertion until a specific future value appears. Use expect for checking a future application state.", uk: "Ці методи повертають значення, а не повторюють перевірку до появи потрібного значення. Для перевірки майбутнього стану застосунку використовуйте expect." },
    ],
    examples: [
      { code: () => `page.get_by_test_id("cart-count").text_content()`, note: { en: "The counter's text.", uk: "Текст лічильника." }, matches: 1 },
      { code: (t) => `page.get_by_label("${t.email}").fill("qa@example.com")\npage.get_by_label("${t.email}").input_value()`, note: { en: "Read the live field value.", uk: "Читання поточного значення поля." }, matches: 1 },
      { code: () => `page.get_by_test_id("cart-count").get_attribute("data-testid")`, note: { en: "Read a DOM attribute.", uk: "Читання атрибута DOM." }, matches: 1 },
    ],
    learningPath: `${ASSERTIONS_CHAPTER}&section=a-plain-assert-races-the-page`,
    technicalReference: `${ASSERTIONS_REFERENCE}&section=a-read-versus-a-retrying-assertion`,
  },
  {
    id: "form-controls",
    group: "actions",
    kind: "locator",
    title: { en: "Form controls: fill, check, select, type", uk: "Поля форм: fill, check, select, type" },
    answer: [
      { en: "`fill()` replaces a text value; `press_sequentially()` types into the current selection. Real sequential typing dispatches keyboard events per character; the editor previews the resulting text.", uk: "`fill()` замінює текст; `press_sequentially()` вводить текст у поточне виділення. Справжнє послідовне введення генерує події клавіатури для кожного символу; редактор демонструє підсумковий текст." },
      { en: "`check()` and `uncheck()` set checkbox state. `select_option()` selects a native option by value or label; custom dropdowns are interacted with differently.", uk: "`check()` і `uncheck()` встановлюють стан прапорця. `select_option()` обирає нативну опцію за значенням або підписом; власні dropdown-компоненти потребують інших дій." },
    ],
    examples: [
      { code: (t) => `page.get_by_label("${t.email}").fill("a")\npage.get_by_label("${t.email}").press_sequentially("b")\nexpect(page.get_by_label("${t.email}")).to_have_value("ab")`, note: { en: "Sequential typing preserves the already entered text.", uk: "Послідовне введення зберігає попередній текст." }, matches: 1 },
      { code: (t) => `page.get_by_label("${t.remember}").check()\nexpect(page.get_by_label("${t.remember}")).to_be_checked()`, note: { en: "Check the resulting state.", uk: "Перевірка отриманого стану." }, matches: 1 },
      { code: (t) => `page.get_by_label("${t.sortBy}").select_option("price")\nexpect(page.get_by_label("${t.sortBy}")).to_have_value("price")`, note: { en: "Selected option value.", uk: "Значення вибраної опції." }, matches: 1 },
    ],
    learningPath: `${ACTIONABILITY_CHAPTER}&section=action-matrix`,
    technicalReference: `${LOCATORS_REFERENCE}&section=actions-and-state`,
  },
  {
    id: "list-assertions",
    group: "actions",
    kind: "locator",
    title: { en: "List assertions: count, whole list, subset", uk: "Перевірки списків: кількість, весь список, підмножина" },
    answer: [
      { en: "`to_have_text([...])` matches the complete list in order. `to_contain_text([...])` matches an ordered subset: extra elements before, between or after expected matches are allowed.", uk: "`to_have_text([...])` перевіряє весь список у заданому порядку. `to_contain_text([...])` перевіряє впорядковану підмножину: інші елементи до, між або після збігів дозволені." },
      { en: "`count()` reads the current number once; the real `to_have_count()` retries. These collection APIs accept multiple matches.", uk: "`count()` читає поточну кількість один раз; справжній `to_have_count()` повторює перевірку. Ці API колекцій приймають декілька збігів." },
    ],
    examples: [
      { code: (t) => `expect(page.get_by_role("heading", level=3)).to_have_text([${t.items.map((item) => JSON.stringify(item.name)).join(", ")}])`, note: { en: "All four product names in order.", uk: "Усі чотири назви товарів у порядку." }, matches: 4 },
      { code: (t) => `expect(page.get_by_role("heading", level=3)).to_contain_text(["${t.items[0].name}", "${t.items[3].name}"])`, note: { en: "An ordered subset of the four headings.", uk: "Впорядкована підмножина чотирьох заголовків." }, matches: 4 },
      { code: (t) => `expect(page.get_by_role("heading", level=3)).to_contain_text(["${t.items[3].name}", "${t.items[0].name}"])`, note: { en: "The same names in reverse order do not match.", uk: "Ті самі назви у зворотному порядку не збігаються." }, matches: 4, error: "assertion" },
    ],
    learningPath: `${ASSERTIONS_CHAPTER}&section=what-to-have-text-compares`,
    technicalReference: `${ASSERTIONS_REFERENCE}&section=collection-and-state-assertions`,
  },
  {
    id: "visibility",
    group: "behaviour",
    kind: "locator",
    title: { en: "Visible, hidden, attached and enabled", uk: "Видимий, прихований, присутній у DOM і доступний" },
    answer: [
      { en: "Attached means an element exists in the DOM. Visible concerns layout and visibility, not whether the element is inside the viewport or clickable. Opacity zero can still be considered visible; an overlay can intercept an otherwise visible element.", uk: "Attached означає, що елемент існує у DOM. Visible стосується розмітки та видимості, а не перебування у viewport чи доступності для кліку. Нульова opacity може вважатися видимою; оверлей може перехопити подію на видимому елементі." },
      { en: "Enabled, editable and receiving pointer events are separate checks. A role locator also uses accessibility exposure; include_hidden does not make an element actionable.", uk: "Enabled, editable та отримання подій вказівника — окремі перевірки. Локатор за роллю враховує семантичну доступність; include_hidden не робить елемент готовим до дії." },
    ],
    examples: [
      { code: (t) => `expect(page.get_by_role("button", name="${t.close}", include_hidden=True)).to_be_attached()\nexpect(page.get_by_role("button", name="${t.close}", include_hidden=True)).to_be_hidden()`, note: { en: "The closed help dialog exists but is hidden.", uk: "Закритий діалог існує, але прихований." }, matches: 1 },
      { code: (t) => `expect(page.get_by_role("button", name="${t.addToCart}", disabled=True)).to_be_visible()\nexpect(page.get_by_role("button", name="${t.addToCart}", disabled=True)).to_be_disabled()`, note: { en: "Visible does not mean enabled.", uk: "Видимий не означає увімкнений." }, matches: 1 },
    ],
    learningPath: `${ACTIONABILITY_CHAPTER}&section=visibility`,
    technicalReference: `${LOCATORS_REFERENCE}&section=actions-and-state`,
  },
  {
    id: "waiting",
    group: "behaviour",
    kind: "waiting",
    title: { en: "Reading once vs. waiting", uk: "Одне читання чи очікування" },
    answer: [
      {
        en: "The app on the right switches from Pending to Paid after a delay. A single read sees whatever is on screen at that instant. `expect` keeps polling until the text matches or its timeout ends.",
        uk: "Застосунок праворуч перемикається з Pending на Paid із затримкою. Одноразове читання бачить те, що на екрані саме в цю мить. `expect` опитує сторінку, доки текст не збіжеться або не сплине таймаут.",
      },
      {
        en: "Change the delay and the wait budget, press Compare, and see which combination passes.",
        uk: "Змініть затримку й бюджет очікування, натисніть «Порівняти» і подивіться, яке поєднання проходить.",
      },
    ],
    examples: [],
    learningPath: `${ASSERTIONS_CHAPTER}&section=a-plain-assert-races-the-page`,
    technicalReference: `${ASSERTIONS_REFERENCE}&section=a-read-versus-a-retrying-assertion`,
  },
];

export const DEFAULT_TOPIC = TOPICS[0];

function normalizeTopicQuery(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Match API spellings in both languages (getByRole, get_by_role, get by role). */
export function matchesTopic(topic: Topic, query: string) {
  const needle = normalizeTopicQuery(query);
  return !needle || [topic.id, topic.title.en, topic.title.uk, ...topic.answer.flatMap((paragraph) => [paragraph.en, paragraph.uk])]
    .some((text) => normalizeTopicQuery(text).includes(needle));
}

export function findTopic(id: string | undefined): Topic | undefined {
  return TOPICS.find((topic) => topic.id === id);
}

/** Old query strings (?scene=…, ?demo=…) keep opening the matching topic. */
export function topicFromQuery(query: Readonly<{ topic?: string; scene?: string; action?: string; demo?: string }>): Topic {
  const direct = findTopic(query.topic);
  if (direct) return direct;
  if (query.demo === "assertions") return findTopic("waiting")!;
  if (query.demo === "locators") return findTopic("strictness")!;
  if (query.demo === "actionability" || query.scene || query.action) return findTopic("actionability")!;
  return DEFAULT_TOPIC;
}
