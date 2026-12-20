import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { register } from "tsx/esm/api";

register();

const { runProgram, suggestLocator, evaluateLocator, isReadOnlyProgram } = await import("../app/playgrounds/playwright/lab/engine.ts");
const { ariaTree } = await import("../app/playgrounds/playwright/lab/aria-tree.ts");
const { storeFixtureHtml, installStoreBehaviour, storeStrings } = await import("../app/playgrounds/playwright/lab/store-fixture.ts");
const { convertProgram, parseProgram, printChain } = await import("../app/playgrounds/playwright/lab/syntax.ts");

function store(language = "en") {
  const window = new Window({ url: "https://playwright-lab.test" });
  window.document.write(storeFixtureHtml(language));
  const behaviour = installStoreBehaviour(window, language);
  return { doc: window.document, reset: behaviour.reset, strings: storeStrings(language) };
}

function run(doc, source, syntax = "python") {
  return runProgram(doc, source, syntax);
}

function only(doc, source, syntax) {
  const results = run(doc, source, syntax);
  assert.equal(results.length, 1, source);
  return results[0];
}

test("Python and TypeScript spellings parse to the same program", () => {
  const python = `page.get_by_role("listitem").filter(has_text="Desk lamp").get_by_role("button", name=re.compile(r"add", re.IGNORECASE)).first.click()`;
  const typescript = `await page.getByRole('listitem').filter({ hasText: 'Desk lamp' }).getByRole('button', { name: /add/i }).first().click();`;
  const strip = (units) => JSON.stringify(units.map((unit) => unit.statement), (key, value) => key === "start" || key === "end" ? undefined : value);
  assert.equal(strip(parseProgram(python)), strip(parseProgram(typescript)));
  assert.equal(convertProgram(python, "ts"), typescript);
  assert.equal(convertProgram(typescript, "python"), python);
});

test("a syntax error is reported on its own line and the other lines still run", () => {
  const { doc } = store();
  const results = run(doc, `page.get_by_role("button", name="Sign in"\npage.get_by_test_id("cart-count")`);
  assert.equal(results[0].outcome.kind, "error");
  assert.equal(results[0].outcome.errorKind, "syntax");
  assert.deepEqual(results[1].outcome, { kind: "locator", count: 1 });
});

test("role locators follow implicit roles and accessible names", () => {
  const { doc } = store();
  assert.equal(only(doc, `page.get_by_role("button")`).outcome.count, 6);
  assert.equal(only(doc, `page.get_by_role("textbox")`).outcome.count, 2, "type=search is a searchbox, not a textbox");
  assert.equal(only(doc, `page.get_by_role("searchbox", name="Search")`).outcome.count, 1);
  assert.equal(only(doc, `page.get_by_role("button", name="Open help")`).outcome.count, 1, "an icon button is named by its title");
  assert.equal(only(doc, `page.get_by_role("listitem", name="Desk lamp")`).outcome.count, 0, "list items do not take their name from content");
  assert.equal(only(doc, `page.get_by_role("heading", level=3)`).outcome.count, 4);
  assert.equal(only(doc, `page.get_by_role("button", name="Add to cart", disabled=True)`).outcome.count, 1);
  assert.equal(only(doc, `page.get_by_role("row", name=re.compile(r"#104[12]"))`).outcome.count, 2);
});

test("hidden elements drop out of role locators but not out of text and CSS locators", () => {
  const { doc } = store();
  assert.equal(only(doc, `page.get_by_role("button", name="Close")`).outcome.count, 0);
  assert.equal(only(doc, `page.get_by_role("button", name="Close", include_hidden=True)`).outcome.count, 1);
  assert.equal(only(doc, `page.get_by_text("Close")`).outcome.count, 1);
  const [, cards, text] = run(doc, `page.get_by_placeholder("Search products").fill("desk")\npage.get_by_role("list", name="Products").get_by_role("listitem")\npage.locator(".card")`);
  assert.equal(cards.outcome.count, 2);
  assert.equal(text.outcome.count, 4);
});

test("text locators match a substring case-insensitively unless exact is set", () => {
  const { doc } = store();
  assert.equal(only(doc, `page.get_by_text("shipping")`).outcome.count, 2);
  assert.equal(only(doc, `page.get_by_text("Free shipping on orders over $50.")`).outcome.count, 1);
  assert.equal(only(doc, `page.get_by_text("free shipping on orders over $50.", exact=True)`).outcome.count, 0);
  assert.equal(only(doc, `page.get_by_test_id("Cart-Count")`).outcome.count, 0, "test ids are exact and case-sensitive");
  assert.equal(only(doc, `page.get_by_label("Remember me")`).outcome.count, 1);
});

test("an action on several matches fails with Playwright's strict mode violation", () => {
  const { doc } = store();
  const result = only(doc, `page.get_by_role("button", name="Add to cart").click()`);
  assert.equal(result.outcome.kind, "error");
  assert.equal(result.outcome.errorKind, "strict");
  assert.match(result.outcome.message, /strict mode violation: get_by_role\("button", name="Add to cart"\) resolved to 4 elements/);
  assert.match(result.outcome.message, /aka get_by_role\("listitem"\)\.filter\(has_text="Desk lamp"\)\.get_by_role\("button", name="Add to cart"\)/);
  assert.equal(result.elements.length, 4);
  const typescript = only(doc, `await page.getByRole('button', { name: 'Add to cart' }).click();`, "ts");
  assert.match(typescript.outcome.message, /getByRole\('button', \{ name: 'Add to cart' \}\) resolved to 4 elements/);
});

test("actions preview current readiness without claiming a timeout elapsed", () => {
  const { doc } = store();
  const disabled = only(doc, `page.get_by_role("button", name="Add to cart").nth(2).click()`);
  assert.equal(disabled.outcome.errorKind, "timeout");
  assert.match(disabled.outcome.message, /element is not enabled/);
  const missing = only(doc, `page.get_by_role("button", name="Checkout").click()`);
  assert.match(missing.outcome.message, /Would wait[\s\S]*waiting for get_by_role\("button", name="Checkout"\)/);
});

test("unsupported options, invalid argument counts and invalid regexes are reported rather than ignored", () => {
  const { doc } = store();
  const invalid = [
    'page.get_by_role("button", typo=True)',
    'page.get_by_test_id("cart-count", exact=False)',
    'page.get_by_label("Email", "extra")',
    'page.get_by_role("button").first.click(trial=True)',
    'page.get_by_label("Email").fill()',
    'page.get_by_test_id("cart-count").input_value()',
    'page.get_by_label("Remember me").set_checked("true")',
    'page.get_by_label("Email").press("Tab")',
    'expect(page.get_by_test_id("cart-count")).to_have_text("0", ignore_case=True)',
    'expect(page.get_by_test_id("cart-count")).to_have_text("0", timeout=-1)',
    'expect(page.get_by_test_id("cart-count")).to_have_value("")',
  ];
  for (const source of invalid) assert.equal(only(doc, source).outcome.errorKind, "unsupported", source);
  const results = run(doc, 'page.get_by_role("button", name=re.compile(r"["))\npage.get_by_test_id("cart-count")');
  assert.equal(results[0].outcome.errorKind, "syntax");
  assert.equal(results[1].outcome.count, 1);
  assert.match(only(doc, 'expect(page.get_by_test_id("cart-count")).to_have_text("1", timeout=1200)').outcome.message, /1200ms/);
});

test("sequential typing appends and list assertions accept only ordered subsets", () => {
  const { doc } = store();
  const results = run(doc, [
    'page.get_by_label("Email").fill("a")',
    'page.get_by_label("Email").press_sequentially("b")',
    'expect(page.get_by_label("Email")).to_have_value("ab")',
    'expect(page.get_by_role("heading", level=3)).to_contain_text(["Wireless mouse", "Desk mat"])',
    'expect(page.get_by_role("heading", level=3)).to_contain_text(["Desk mat", "Wireless mouse"])',
    'expect(page.get_by_role("heading", level=3)).to_have_text(["Wireless mouse", "Desk mat"])',
  ].join("\n"));
  assert.deepEqual(results.map((result) => result.outcome.kind), ["action", "action", "assertion", "assertion", "error", "error"]);
});

test("locators capture a lazy query before variable rebinding", () => {
  const { doc } = store();
  const results = run(doc, [
    'cards = page.get_by_role("list", name="Products").get_by_role("listitem")',
    'original = cards',
    'cards = cards.filter(has_text="Desk lamp")',
    'expect(original).to_have_count(4)',
    'expect(cards).to_have_count(1)',
    'page.get_by_role("button").filter(has=missing)',
  ].join("\n"));
  assert.deepEqual(results.map((result) => result.outcome.kind), ["locator", "locator", "locator", "assertion", "assertion", "error"]);
  assert.equal(only(doc, 'x = x').outcome.errorKind, "reference");
});

test("manual page changes can refresh read-only code but never replay an action", () => {
  assert.equal(isReadOnlyProgram('x = page.get_by_role("button")\nexpect(x).to_have_count(6)\nx.count()'), true);
  assert.equal(isReadOnlyProgram('x = page.get_by_label("Email")\nx.fill("a")'), false);
});

test("actions change the page and expect() checks the result", () => {
  const { doc, reset } = store();
  const results = run(doc, [
    `cards = page.get_by_role("listitem")`,
    `cards.filter(has_text="Wireless mouse").get_by_role("button").click()`,
    `expect(page.get_by_test_id("cart-count")).to_have_text("1")`,
    `expect(page.get_by_role("status")).to_contain_text("added")`,
    `expect(page.get_by_test_id("cart-count")).not_to_have_text("1")`,
  ].join("\n"));
  assert.deepEqual(results.map((result) => result.outcome.kind), ["locator", "action", "assertion", "assertion", "error"]);
  assert.match(results[4].outcome.message, /Locator expected not to have text "1"\nActual value: "1"/);
  reset();
  assert.equal(doc.querySelector("[data-testid=cart-count]").textContent, "0");
});

test("the picker's suggestion for every visible element finds exactly that element", () => {
  for (const language of ["en", "uk"]) {
    const { doc } = store(language);
    const elements = [...doc.querySelectorAll("a, button, input, select, h1, h2, h3, img, td, th, li, p")]
      .filter((element) => !element.closest("[hidden]"));
    for (const element of elements) {
      const chain = suggestLocator(doc, element, "python");
      const found = evaluateLocator(doc, chain);
      assert.deepEqual(found, [element], `${language}: ${printChain(chain, "python")}`);
    }
  }
});

test("the picker prefers a test id over text that changes, as Playwright's picker does", () => {
  const { doc } = store();
  const cart = doc.querySelector('[data-testid="cart-count"]');
  assert.equal(printChain(suggestLocator(doc, cart), "python"), 'page.get_by_test_id("cart-count")');
  assert.equal(printChain(suggestLocator(doc, cart, "ts"), "ts"), "page.getByTestId('cart-count')");
});

test("the accessibility tree reads like a Playwright ARIA snapshot", () => {
  const { doc } = store();
  const text = ariaTree(doc).map((line) => `${"  ".repeat(line.depth)}${line.text}`).join("\n");
  assert.match(text, /^- banner:\n {2}- link "Tidy Desk"\n {2}- navigation:/);
  assert.match(text, /- heading "Desk accessories" \[level=1\]/);
  assert.match(text, /- button "Add to cart" \[disabled\]/);
  assert.match(text, /- row "Order Date Status Details":/);
  assert.doesNotMatch(text, /Close/, "the hidden help dialog is not in the tree");
});
