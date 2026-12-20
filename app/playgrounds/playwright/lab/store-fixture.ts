/** The practice page every locator example runs against: a small, fictional desk-accessories shop. */

export type LabLanguage = "en" | "uk";

type Product = { sku: string; name: string; price: string; priceValue: number; soldOut?: boolean };

const STRINGS = {
  en: {
    brand: "Tidy Desk",
    catalog: "Catalog",
    orders: "Orders",
    help: "Help",
    openHelp: "Open help",
    cart: "Cart",
    heading: "Desk accessories",
    shipping: "Free shipping on orders over $50.",
    search: "Search",
    searchPlaceholder: "Search products",
    sortBy: "Sort by",
    featured: "Featured",
    priceLow: "Price: low to high",
    products: "Products",
    addToCart: "Add to cart",
    soldOut: "Sold out",
    signIn: "Sign in",
    email: "Email",
    password: "Password",
    remember: "Remember me",
    recentOrders: "Recent orders",
    order: "Order",
    date: "Date",
    status: "Status",
    details: "Details",
    view: "View",
    delivered: "Delivered",
    shipped: "Shipped",
    processing: "Processing",
    shippingReturns: "Shipping & returns",
    helpText: "Questions about an order? Write to support and we reply within a day.",
    close: "Close",
    added: (name: string) => `${name} added to cart`,
    signedIn: (email: string) => `Signed in as ${email}`,
    enterEmail: "Enter your email",
    searchTerm: "desk",
    textProbe: "shipping",
    pricePattern: "^\\$\\d+$",
    items: [
      { sku: "mouse", name: "Wireless mouse", price: "$24", priceValue: 24 },
      { sku: "lamp", name: "Desk lamp", price: "$39", priceValue: 39 },
      { sku: "notebooks", name: "Notebook set", price: "$12", priceValue: 12, soldOut: true },
      { sku: "mat", name: "Desk mat", price: "$18", priceValue: 18 },
    ] as Product[],
  },
  uk: {
    brand: "Tidy Desk",
    catalog: "Каталог",
    orders: "Замовлення",
    help: "Допомога",
    openHelp: "Відкрити довідку",
    cart: "Кошик",
    heading: "Аксесуари для робочого столу",
    shipping: "Безкоштовна доставка від 2000 ₴.",
    search: "Пошук",
    searchPlaceholder: "Шукати товари",
    sortBy: "Сортувати",
    featured: "Рекомендовані",
    priceLow: "Від дешевих до дорогих",
    products: "Товари",
    addToCart: "Додати в кошик",
    soldOut: "Немає в наявності",
    signIn: "Увійти",
    email: "Ел. пошта",
    password: "Пароль",
    remember: "Запам'ятати мене",
    recentOrders: "Останні замовлення",
    order: "Замовлення",
    date: "Дата",
    status: "Статус",
    details: "Деталі",
    view: "Переглянути",
    delivered: "Доставлено",
    shipped: "Відправлено",
    processing: "Обробляється",
    shippingReturns: "Доставка й повернення",
    helpText: "Є питання щодо замовлення? Напишіть у підтримку, ми відповідаємо протягом доби.",
    close: "Закрити",
    added: (name: string) => `${name}: додано в кошик`,
    signedIn: (email: string) => `Ви увійшли як ${email}`,
    enterEmail: "Введіть ел. пошту",
    searchTerm: "для столу",
    textProbe: "доставка",
    pricePattern: "^\\d+ ₴$",
    items: [
      { sku: "mouse", name: "Бездротова миша", price: "990 ₴", priceValue: 990 },
      { sku: "lamp", name: "Лампа для столу", price: "1550 ₴", priceValue: 1550 },
      { sku: "notebooks", name: "Набір блокнотів", price: "480 ₴", priceValue: 480, soldOut: true },
      { sku: "mat", name: "Килимок для столу", price: "720 ₴", priceValue: 720 },
    ] as Product[],
  },
} as const;

export type StoreStrings = (typeof STRINGS)[LabLanguage];

export function storeStrings(language: LabLanguage): StoreStrings {
  return STRINGS[language];
}

const ORDERS = [
  { id: "#1041", date: "2026-11-02", status: "delivered" },
  { id: "#1042", date: "2026-11-19", status: "shipped" },
  { id: "#1043", date: "2026-12-01", status: "processing" },
] as const;

const CSS = `
*{box-sizing:border-box}
:root{color-scheme:light;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1d232b;background:#f3f1ec}
body{margin:0}
a{color:#2b4f86}
button,input,select{font:inherit}
.top{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 16px;background:#1f2a37;color:#fff}
.brand{color:#fff;font-weight:750;text-decoration:none;letter-spacing:-.01em}
.top nav ul{display:flex;gap:12px;list-style:none;margin:0;padding:0}
.top nav a{color:#dbe4ef;text-decoration:none}
.top .tools{display:flex;align-items:center;gap:8px;margin-left:auto}
.icon{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;border:1px solid #4c5a6b;background:transparent;color:#fff;cursor:pointer}
.cart{color:#fff;text-decoration:none;border:1px solid #4c5a6b;border-radius:999px;padding:3px 10px}
.cart span{display:inline-block;min-width:16px;margin-left:4px;padding:0 5px;border-radius:999px;background:#f2c14e;color:#1f2a37;font-weight:700;text-align:center}
main{padding:16px;display:grid;gap:18px;max-width:760px;margin:0 auto}
h1{font-size:21px;margin:0}
h2{font-size:16px;margin:0 0 8px}
h3{font-size:14px;margin:6px 0 2px}
.promo{margin:4px 0 0;color:#5c4a1a;background:#fbf0d2;border-radius:6px;padding:5px 9px;display:inline-block}
.filters{display:flex;flex-wrap:wrap;gap:10px;align-items:end}
.filters input,.filters select,form input[type=email],form input[type=password]{border:1px solid #c9ccd2;border-radius:6px;padding:6px 9px;background:#fff;min-width:0}
.filters input{flex:1 1 180px}
.filters label{display:grid;gap:2px;font-size:12px;color:#555c66}
.products{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.card{background:#fff;border:1px solid #e1ddd3;border-radius:10px;padding:10px;display:grid;gap:4px;align-content:start}
.card[hidden]{display:none}
.card img{width:100%;height:64px;object-fit:contain;background:#f7f5f0;border-radius:6px}
.price{margin:0;color:#3a4150;font-weight:650}
.badge{justify-self:start;font-size:11px;background:#f6dede;color:#8a2727;border-radius:4px;padding:1px 6px}
.add{border:0;border-radius:6px;background:#2b4f86;color:#fff;padding:6px 8px;cursor:pointer;font-weight:600}
.add:disabled{background:#d6d9de;color:#6b717b;cursor:not-allowed}
.panel{background:#fff;border:1px solid #e1ddd3;border-radius:10px;padding:12px}
form{display:grid;gap:8px;max-width:340px}
form label{display:grid;gap:2px;font-size:12px;color:#555c66}
form .check{display:flex;align-items:center;gap:6px;font-size:13px;color:#1d232b}
.submit{justify-self:start;border:1px solid #2b4f86;background:#fff;color:#2b4f86;border-radius:6px;padding:6px 14px;font-weight:650;cursor:pointer}
table{border-collapse:collapse;width:100%;font-size:13px}
caption{text-align:left;font-weight:700;padding-bottom:6px}
th,td{border-bottom:1px solid #ece8df;padding:6px 4px;text-align:left}
.toast{min-height:20px;margin:0;color:#1f5f3a;font-weight:600}
footer{display:flex;flex-wrap:wrap;gap:14px;align-items:center;padding:14px 16px;color:#5f6670;border-top:1px solid #e1ddd3}
footer p{margin:0 auto 0 0}
.dialog{position:fixed;inset:auto 16px 16px auto;max-width:280px;background:#fff;border:1px solid #c9ccd2;border-radius:10px;padding:12px;box-shadow:0 10px 30px #0002}
.dialog[hidden]{display:none}
.dialog p{margin:6px 0 10px}
`;

const PRODUCT_ART: Record<string, string> = {
  mouse: "<ellipse cx='40' cy='22' rx='13' ry='17' fill='#2b4f86'/><line x1='40' y1='6' x2='40' y2='18' stroke='#fff' stroke-width='2'/>",
  lamp: "<path d='M28 10h24l6 16H22z' fill='#f2c14e'/><rect x='38' y='26' width='4' height='12' fill='#555'/><rect x='30' y='38' width='20' height='3' fill='#555'/>",
  notebooks: "<rect x='24' y='8' width='22' height='30' rx='2' fill='#c1543f'/><rect x='34' y='6' width='22' height='30' rx='2' fill='#6a8f5a'/>",
  mat: "<rect x='14' y='12' width='52' height='22' rx='4' fill='#3a4150'/><rect x='18' y='16' width='44' height='14' rx='3' fill='#59606e'/>",
};

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}

function productImage(product: Product) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 44'>${PRODUCT_ART[product.sku]}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function storeFixtureHtml(language: LabLanguage): string {
  const t = STRINGS[language];
  const e = escapeHtml;
  const cards = t.items.map((product, index) => `
        <li class="card" data-price="${product.priceValue}" data-order="${index}">
          <img src="${productImage(product)}" alt="${e(product.name)}">
          <h3>${e(product.name)}</h3>
          <p class="price">${e(product.price)}</p>
          ${product.soldOut ? `<span class="badge">${e(t.soldOut)}</span>` : ""}
          <button type="button" class="add" data-sku="${product.sku}"${product.soldOut ? " disabled" : ""}>${e(t.addToCart)}</button>
        </li>`).join("");
  const rows = ORDERS.map((order) => `
            <tr>
              <td>${order.id}</td>
              <td>${order.date}</td>
              <td>${e(t[order.status])}</td>
              <td><a href="#order-${order.id.slice(1)}">${e(t.view)}</a></td>
            </tr>`).join("");
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(t.brand)}</title>
<style>${CSS}</style>
</head>
<body>
  <header class="top">
    <a class="brand" href="#home">${e(t.brand)}</a>
    <nav>
      <ul>
        <li><a href="#catalog">${e(t.catalog)}</a></li>
        <li><a href="#orders">${e(t.orders)}</a></li>
        <li><a href="#help">${e(t.help)}</a></li>
      </ul>
    </nav>
    <div class="tools">
      <button type="button" class="icon" title="${e(t.openHelp)}" data-action="help" aria-expanded="false"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="none" stroke="currentColor"/><text x="7" y="10.5" text-anchor="middle" font-size="9" fill="currentColor">?</text></svg></button>
      <a class="cart" href="#cart">${e(t.cart)} <span data-testid="cart-count">0</span></a>
    </div>
  </header>
  <main>
    <section>
      <h1>${e(t.heading)}</h1>
      <p class="promo">${e(t.shipping)}</p>
    </section>
    <div class="filters">
      <input type="search" aria-label="${e(t.search)}" placeholder="${e(t.searchPlaceholder)}">
      <label for="sort">${e(t.sortBy)}</label>
      <select id="sort">
        <option value="featured">${e(t.featured)}</option>
        <option value="price">${e(t.priceLow)}</option>
      </select>
    </div>
    <ul class="products" aria-label="${e(t.products)}">${cards}
    </ul>
    <p class="toast" role="status"></p>
    <div class="panel">
      <form aria-label="${e(t.signIn)}" novalidate>
        <h2>${e(t.signIn)}</h2>
        <label for="email">${e(t.email)}</label>
        <input id="email" type="email" autocomplete="off">
        <label for="password">${e(t.password)}</label>
        <input id="password" type="password" autocomplete="off">
        <label class="check"><input type="checkbox" name="remember"> ${e(t.remember)}</label>
        <button type="submit" class="submit">${e(t.signIn)}</button>
        <p class="toast" data-testid="signin-status"></p>
      </form>
    </div>
    <div class="panel">
      <table>
        <caption>${e(t.recentOrders)}</caption>
        <thead>
          <tr><th>${e(t.order)}</th><th>${e(t.date)}</th><th>${e(t.status)}</th><th>${e(t.details)}</th></tr>
        </thead>
        <tbody>${rows}
        </tbody>
      </table>
    </div>
  </main>
  <footer>
    <p>© 2026 ${e(t.brand)}</p>
    <a href="#shipping">${e(t.shippingReturns)}</a>
    <a href="#help">${e(t.help)}</a>
  </footer>
  <div class="dialog" role="dialog" aria-labelledby="help-title" hidden>
    <h2 id="help-title">${e(t.help)}</h2>
    <p>${e(t.helpText)}</p>
    <button type="button" class="submit" data-action="close-help">${e(t.close)}</button>
  </div>
</body>
</html>`;
}

type StoreWindow = Window & { __tidyDeskStore?: { reset(): void } };

/**
 * Wires the shop's behaviour into a frame's window. The parent page owns the script so tests
 * can run it in a DOM without script evaluation. Returns a reset that restores the initial page.
 */
export function installStoreBehaviour(win: Window, language: LabLanguage): { reset(): void } {
  const storeWindow = win as StoreWindow;
  if (storeWindow.__tidyDeskStore) return storeWindow.__tidyDeskStore;
  const t = STRINGS[language];
  const doc = win.document;
  const initial = doc.body.innerHTML;
  let cart = 0;

  const toast = (text: string) => {
    const status = doc.querySelector(".toast[role=status]");
    if (status) status.textContent = text;
  };

  doc.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    if (!target?.closest) return;
    const link = target.closest("a");
    if (link) event.preventDefault();
    const add = target.closest("button[data-sku]") as HTMLButtonElement | null;
    if (add && !add.disabled) {
      cart += 1;
      const count = doc.querySelector("[data-testid=cart-count]");
      if (count) count.textContent = String(cart);
      const product = t.items.find((item) => item.sku === add.dataset.sku);
      if (product) toast(t.added(product.name));
    }
    const action = target.closest("[data-action]")?.getAttribute("data-action");
    const dialog = doc.querySelector("[role=dialog]") as HTMLElement | null;
    if (action === "help" && dialog) {
      dialog.hidden = false;
      doc.querySelector("[data-action=help]")?.setAttribute("aria-expanded", "true");
    }
    if (action === "close-help" && dialog) {
      dialog.hidden = true;
      doc.querySelector("[data-action=help]")?.setAttribute("aria-expanded", "false");
    }
  });

  doc.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const email = (form.querySelector("#email") as HTMLInputElement | null)?.value.trim() ?? "";
    const status = form.querySelector("[data-testid=signin-status]");
    if (status) status.textContent = email ? t.signedIn(email) : t.enterEmail;
  });

  doc.addEventListener("input", (event) => {
    const input = event.target as HTMLInputElement;
    if (input.getAttribute?.("type") !== "search") return;
    const query = input.value.trim().toLowerCase();
    doc.querySelectorAll<HTMLElement>(".products .card").forEach((card) => {
      const name = card.querySelector("h3")?.textContent?.toLowerCase() ?? "";
      card.hidden = Boolean(query) && !name.includes(query);
    });
  });

  doc.addEventListener("change", (event) => {
    const select = event.target as HTMLSelectElement;
    if (select.id !== "sort") return;
    const list = doc.querySelector(".products");
    if (!list) return;
    const cards = Array.from(list.querySelectorAll<HTMLElement>(".card"));
    const key = select.value === "price" ? "price" : "order";
    cards.sort((left, right) => Number(left.dataset[key]) - Number(right.dataset[key]));
    // Re-render the list to demonstrate that a locator stores a query, not a node.
    list.replaceChildren(...cards.map((card) => card.cloneNode(true)));
  });

  const store = {
    reset() {
      doc.body.innerHTML = initial;
      cart = 0;
    },
  };
  storeWindow.__tidyDeskStore = store;
  return store;
}
