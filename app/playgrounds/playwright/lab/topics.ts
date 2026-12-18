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
  /** Where to read more, without the lang parameter. */
  reference: string;
}>;

export const TOPIC_GROUPS: Readonly<Record<TopicGroup, Copy>> = {
  locators: { en: "Locators", uk: "Локатори" },
  actions: { en: "Actions and assertions", uk: "Дії та перевірки" },
  behaviour: { en: "How Playwright waits", uk: "Як Playwright чекає" },
};

const LOCATORS_CHAPTER = "/learn/automation?topic=playwright-locators&track=playwright";
const ASSERTIONS_CHAPTER = "/learn/automation?topic=playwright-assertions&track=playwright";

const productCards = (t: StoreStrings) => `page.get_by_role("list", name="${t.products}").get_by_role("listitem")`;

export const TOPICS: readonly Topic[] = [
  {
    id: "role",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_role: role and accessible name", uk: "get_by_role: роль і доступне ім'я" },
    answer: [
      {
        en: "`get_by_role` queries the accessibility tree, the same structure a screen reader uses. It matches the element's role (button, link, textbox, heading…) and, optionally, its accessible name.",
        uk: "`get_by_role` шукає в дереві доступності, тій самій структурі, з якою працює скрінрідер. Він порівнює роль елемента (button, link, textbox, heading…) і, за потреби, його доступне ім'я.",
      },
      {
        en: "The name comes from the content for buttons, links and headings, from the label for form fields, from `alt` for images, and from `title` as a last resort. `name=` matches a case-insensitive substring by default; `exact=True` requires the whole name with matching case; a regular expression is also accepted.",
        uk: "Ім'я береться з вмісту для кнопок, посилань і заголовків, з підпису для полів форми, з `alt` для зображень і з `title` в останню чергу. За замовчуванням `name=` шукає частину рядка без урахування регістру; `exact=True` вимагає повного імені з тим самим регістром; також можна передати регулярний вираз.",
      },
      {
        en: "Role locators are the first choice because they break only when users would notice the change too.",
        uk: "Локатори за роллю — перший вибір, бо ламаються лише тоді, коли зміну помітив би й користувач.",
      },
    ],
    examples: [
      { code: () => `page.get_by_role("button")`, note: { en: "Every button, including the disabled one and the icon button.", uk: "Усі кнопки, разом з вимкненою та кнопкою-іконкою." }, matches: 6 },
      { code: (t) => `page.get_by_role("button", name="${t.signIn}")`, note: { en: "The name narrows it to one button.", uk: "Ім'я звужує пошук до однієї кнопки." }, matches: 1 },
      { code: (t) => `page.get_by_role("button", name="${t.signIn.toLowerCase()}", exact=True)`, note: { en: "exact=True is case-sensitive, so nothing matches.", uk: "exact=True враховує регістр, тому збігів немає." }, matches: 0 },
      { code: (t) => `page.get_by_role("button", name=re.compile(r"^${t.addToCart.split(" ")[0].toLowerCase()}", re.IGNORECASE))`, note: { en: "A regular expression for the name.", uk: "Регулярний вираз для імені." }, matches: 4 },
    ],
    reference: `${LOCATORS_CHAPTER}&section=roles-and-accessible-names`,
  },
  {
    id: "role-options",
    group: "locators",
    kind: "locator",
    title: { en: "Role options: level, checked, disabled, expanded", uk: "Опції ролі: level, checked, disabled, expanded" },
    answer: [
      {
        en: "Besides `name`, a role locator can filter by ARIA state: `level` for headings, `checked`, `disabled`, `expanded`, `pressed` and `selected`. The state is read from the accessibility tree, so it reflects what the user sees, not a CSS class.",
        uk: "Крім `name`, локатор за роллю фільтрує за станом ARIA: `level` для заголовків, `checked`, `disabled`, `expanded`, `pressed` і `selected`. Стан читається з дерева доступності, тож відображає побачене користувачем, а не CSS-клас.",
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
    reference: `${LOCATORS_CHAPTER}&section=roles-and-accessible-names`,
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
    reference: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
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
    reference: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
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
    reference: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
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
    reference: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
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
    reference: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
  },
  {
    id: "test-id",
    group: "locators",
    kind: "locator",
    title: { en: "get_by_test_id", uk: "get_by_test_id" },
    answer: [
      {
        en: "A test id is an agreement with the developers: an attribute that exists only for tests and survives redesigns and copy changes. Playwright reads `data-testid` by default (configurable with `selectors.set_test_id_attribute`) and compares it exactly, case included.",
        uk: "Test id — це домовленість з розробниками: атрибут лише для тестів, який переживає редизайн і зміну текстів. Playwright за замовчуванням читає `data-testid` (змінюється через `selectors.set_test_id_attribute`) і порівнює його точно, з урахуванням регістру.",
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
    reference: `${LOCATORS_CHAPTER}&section=test-ids`,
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
    reference: `${LOCATORS_CHAPTER}&section=filtering-and-chaining`,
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
    reference: `${LOCATORS_CHAPTER}&section=strictness`,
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
    reference: `${LOCATORS_CHAPTER}&section=filtering-and-chaining`,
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
    reference: `${LOCATORS_CHAPTER}&section=roles-and-accessible-names`,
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
    reference: `${LOCATORS_CHAPTER}&section=lists-and-frames`,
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
        en: "CSS and XPath tie the test to classes and structure, which change with every redesign. Prefer attributes the team promises to keep.",
        uk: "CSS і XPath прив'язують тест до класів і структури, які змінюються з кожним редизайном. Краще спиратися на атрибути, які команда обіцяє зберігати.",
      },
    ],
    examples: [
      { code: () => `page.locator("[data-testid=cart-count]")`, note: { en: "A CSS attribute selector.", uk: "CSS-селектор за атрибутом." }, matches: 1 },
      { code: (t) => `page.locator("button:has-text(\\"${t.addToCart}\\")")`, note: { en: "Playwright's :has-text() pseudo-class.", uk: "Псевдоклас :has-text() від Playwright." }, matches: 4 },
      { code: () => `page.locator("//table//td[text()='#1042']")`, note: { en: "XPath, because the string starts with //.", uk: "XPath, бо рядок починається з //." }, matches: 1 },
    ],
    reference: `${LOCATORS_CHAPTER}&section=which-locator-to-choose`,
  },
  {
    id: "actions",
    group: "actions",
    kind: "locator",
    title: { en: "Actions: fill, check, click", uk: "Дії: fill, check, click" },
    answer: [
      {
        en: "Lines run in order against the page, like a test body. Before an action, Playwright waits until the element is visible, enabled and stable, then acts on it. `fill()` replaces the value of an input; `check()` ticks a checkbox and verifies the new state.",
        uk: "Рядки виконуються по черзі, як тіло тесту. Перед дією Playwright чекає, доки елемент стане видимим, увімкненим і стабільним, і лише тоді діє. `fill()` замінює значення поля; `check()` ставить позначку і перевіряє новий стан.",
      },
      {
        en: "Each run here starts from a fresh page. When an element never becomes ready, the lab shows the failed wait at once instead of after 5 seconds.",
        uk: "Кожен запуск тут починається з чистої сторінки. Коли елемент так і не стає готовим, лабораторія показує невдале очікування одразу, а не через 5 секунд.",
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
    reference: ASSERTIONS_CHAPTER,
  },
  {
    id: "expect",
    group: "actions",
    kind: "locator",
    title: { en: "expect(): web-first assertions", uk: "expect(): веб-перевірки" },
    answer: [
      {
        en: "`expect(locator)` retries until the page matches or the timeout runs out. A plain `assert locator.text_content() == …` reads once and races the page.",
        uk: "`expect(locator)` повторює перевірку, доки сторінка не відповідатиме очікуванню або не сплине таймаут. Звичайний `assert locator.text_content() == …` читає один раз і змагається зі сторінкою.",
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
    reference: `${ASSERTIONS_CHAPTER}&section=assertions-you-will-use-most`,
  },
  {
    id: "hidden",
    group: "actions",
    kind: "locator",
    title: { en: "Hidden elements and to_have_count", uk: "Приховані елементи й to_have_count" },
    answer: [
      {
        en: "Typing in the search box hides the cards that do not match. Hidden elements drop out of role locators, so a count assertion on roles sees what the user sees.",
        uk: "Введення в поле пошуку приховує картки, які не підходять. Приховані елементи випадають з локаторів за роллю, тож перевірка кількості за роллю бачить те саме, що й користувач.",
      },
      {
        en: "`get_by_text` and `locator()` still match hidden elements. Pass `include_hidden=True` to a role locator, or `filter(visible=True)` to any locator, to change that.",
        uk: "`get_by_text` і `locator()` знаходять і приховані елементи. Щоб змінити це, передайте `include_hidden=True` у локатор за роллю або `filter(visible=True)` у будь-який локатор.",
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
    reference: `${ASSERTIONS_CHAPTER}&section=assertions-you-will-use-most`,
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
    reference: "/learn/automation?topic=playwright-actionability&track=playwright",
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
    reference: "/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference",
  },
];

export const DEFAULT_TOPIC = TOPICS[0];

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
