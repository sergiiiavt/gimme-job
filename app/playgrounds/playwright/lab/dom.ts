/**
 * DOM helpers that follow Playwright's locator rules closely enough for teaching:
 * implicit ARIA roles, accessible names, element text, and visibility.
 * Everything works on a Document from another frame, so no instanceof checks.
 */

export const OVERLAY_ATTRIBUTE = "data-lab-overlay";

const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD", "META", "LINK", "TITLE"]);

export const KNOWN_ROLES = new Set([
  "alert", "alertdialog", "application", "article", "banner", "blockquote", "button", "caption", "cell", "checkbox", "code",
  "columnheader", "combobox", "complementary", "contentinfo", "definition", "deletion", "dialog", "directory", "document",
  "emphasis", "feed", "figure", "form", "generic", "grid", "gridcell", "group", "heading", "img", "insertion", "link", "list",
  "listbox", "listitem", "log", "main", "mark", "marquee", "math", "meter", "menu", "menubar", "menuitem", "menuitemcheckbox",
  "menuitemradio", "navigation", "none", "note", "option", "paragraph", "presentation", "progressbar", "radio", "radiogroup",
  "region", "row", "rowgroup", "rowheader", "scrollbar", "search", "searchbox", "separator", "slider", "spinbutton", "status",
  "strong", "subscript", "superscript", "switch", "tab", "table", "tablist", "tabpanel", "term", "textbox", "time", "timer",
  "toolbar", "tooltip", "tree", "treegrid", "treeitem",
]);

const NAME_FROM_CONTENT = new Set([
  "button", "cell", "checkbox", "columnheader", "gridcell", "heading", "link", "menuitem", "menuitemcheckbox", "menuitemradio",
  "option", "radio", "row", "rowheader", "switch", "tab", "tooltip", "treeitem",
]);

export function isOverlay(element: Element) {
  return Boolean(element.closest(`[${OVERLAY_ATTRIBUTE}]`));
}

export function normalizeWhitespace(text: string) {
  return text.replace(/[\u200b\u00ad]/g, "").replace(/\s+/g, " ").trim();
}

function view(element: Element) {
  return element.ownerDocument.defaultView;
}

function style(element: Element) {
  return view(element)?.getComputedStyle(element);
}

/** Every element in the document (or inside one scope element), in document order, without lab overlays. */
export function elementsWithin(scope: Element | Document): Element[] {
  const root = "documentElement" in scope ? scope.documentElement : scope;
  const all = Array.from(root.querySelectorAll("*"));
  const list = "documentElement" in scope ? [root, ...all] : all;
  return list.filter((element) => !SKIPPED_TAGS.has(element.tagName) && !isOverlay(element));
}

export function sortInDocumentOrder(elements: Iterable<Element>) {
  const unique = Array.from(new Set(elements));
  return unique.sort((left, right) => {
    if (left === right) return 0;
    // 4 = DOCUMENT_POSITION_FOLLOWING
    return left.compareDocumentPosition(right) & 4 ? -1 : 1;
  });
}

function hasDisplayNone(element: Element) {
  const computed = style(element);
  if (computed?.display === "none") return true;
  return element.hasAttribute("hidden") && !(element as HTMLElement).style?.display;
}

function layoutAvailable(element: Element) {
  const rect = element.ownerDocument.documentElement.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/** Playwright: a non-empty bounding box and no visibility:hidden. opacity:0 still counts as visible. */
export function isVisible(element: Element) {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (hasDisplayNone(node)) return false;
  }
  const computed = style(element);
  if (computed && (computed.visibility === "hidden" || computed.visibility === "collapse")) return false;
  if (layoutAvailable(element)) {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return computed?.display === "contents";
  }
  return true;
}

/** Hidden from the accessibility tree: role locators skip these unless include_hidden=True. */
export function isHiddenForAria(element: Element) {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.getAttribute("aria-hidden") === "true") return true;
    if (hasDisplayNone(node)) return true;
  }
  const computed = style(element);
  return computed?.visibility === "hidden" || computed?.visibility === "collapse";
}

function hasExplicitName(element: Element) {
  return Boolean(element.getAttribute("aria-label")?.trim() || element.getAttribute("aria-labelledby")?.trim() || element.getAttribute("title")?.trim());
}

function isInsideSectioning(element: Element) {
  return Boolean(element.parentElement?.closest("article, aside, main, nav, section"));
}

function implicitRole(element: Element): string | null {
  const tag = element.tagName;
  switch (tag) {
    case "A":
    case "AREA":
      return element.hasAttribute("href") ? "link" : null;
    case "ARTICLE": return "article";
    case "ASIDE": return "complementary";
    case "BLOCKQUOTE": return "blockquote";
    case "BUTTON": return "button";
    case "CAPTION": return "caption";
    case "CODE": return "code";
    case "DD": return "definition";
    case "DT": return "term";
    case "DEL": return "deletion";
    case "DETAILS": return "group";
    case "DIALOG": return "dialog";
    case "EM": return "emphasis";
    case "FIELDSET": return "group";
    case "FIGURE": return "figure";
    case "FOOTER": return isInsideSectioning(element) ? null : "contentinfo";
    case "HEADER": return isInsideSectioning(element) ? null : "banner";
    case "FORM": return hasExplicitName(element) ? "form" : null;
    case "H1": case "H2": case "H3": case "H4": case "H5": case "H6": return "heading";
    case "HR": return "separator";
    case "IMG": return element.getAttribute("alt") === "" && !element.getAttribute("title") ? "presentation" : "img";
    case "INPUT": return inputRole(element as HTMLInputElement);
    case "INS": return "insertion";
    case "LI": return "listitem";
    case "MAIN": return "main";
    case "MARK": return "mark";
    case "MENU": case "OL": case "UL": return "list";
    case "METER": return "meter";
    case "NAV": return "navigation";
    case "OPTGROUP": return "group";
    case "OPTION": return "option";
    case "OUTPUT": return "status";
    case "P": return "paragraph";
    case "PROGRESS": return "progressbar";
    case "SEARCH": return "search";
    case "SECTION": return hasExplicitName(element) ? "region" : null;
    case "SELECT": {
      const select = element as HTMLSelectElement;
      return select.multiple || select.size > 1 ? "listbox" : "combobox";
    }
    case "STRONG": return "strong";
    case "SUB": return "subscript";
    case "SUP": return "superscript";
    case "TABLE": return "table";
    case "TBODY": case "THEAD": case "TFOOT": return "rowgroup";
    case "TD": return element.closest("table")?.getAttribute("role") === "grid" ? "gridcell" : "cell";
    case "TH": return element.getAttribute("scope") === "row" ? "rowheader" : "columnheader";
    case "TR": return "row";
    case "TEXTAREA": return "textbox";
    case "TIME": return "time";
    case "HTML": case "BODY": case "LABEL": case "LEGEND": case "SUMMARY": return null;
    case "DIV": case "SPAN": case "B": case "I": case "SMALL": case "U": case "S": return "generic";
    default: return null;
  }
}

function inputRole(input: HTMLInputElement): string | null {
  const type = (input.getAttribute("type") ?? "text").toLowerCase();
  if (type === "search") return input.hasAttribute("list") ? "combobox" : "searchbox";
  if (["email", "tel", "text", "url", ""].includes(type)) return input.hasAttribute("list") ? "combobox" : "textbox";
  if (type === "hidden") return null;
  if (type === "file") return "button";
  return ({ button: "button", checkbox: "checkbox", image: "button", number: "spinbutton", radio: "radio", range: "slider", reset: "button", submit: "button" } as Record<string, string>)[type] ?? "textbox";
}

export function ariaRole(element: Element): string | null {
  const explicit = element.getAttribute("role")?.split(/\s+/).find((role) => KNOWN_ROLES.has(role));
  if (explicit) return explicit;
  return implicitRole(element);
}

function inputType(element: Element) {
  return (element.getAttribute("type") ?? "text").toLowerCase();
}

/** Playwright's element text: text nodes, plus the value of button-like inputs. Hidden content counts. */
export function elementText(element: Element): string {
  if (element.tagName === "INPUT" && ["button", "submit", "reset"].includes(inputType(element))) {
    return (element as HTMLInputElement).value;
  }
  let text = "";
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3) text += child.nodeValue ?? "";
    else if (child.nodeType === 1 && !SKIPPED_TAGS.has((child as Element).tagName) && !isOverlay(child as Element)) text += elementText(child as Element);
  }
  return text;
}

export function labelsFor(element: Element): Element[] {
  const labels: Element[] = [];
  const id = element.getAttribute("id");
  const document = element.ownerDocument;
  if (id) labels.push(...Array.from(document.querySelectorAll("label")).filter((label) => label.getAttribute("for") === id));
  const wrapping = element.closest("label");
  if (wrapping && !wrapping.getAttribute("for")) labels.push(wrapping);
  return Array.from(new Set(labels));
}

function labelledByElements(element: Element): Element[] {
  const ids = element.getAttribute("aria-labelledby")?.split(/\s+/).filter(Boolean) ?? [];
  return ids.map((id) => element.ownerDocument.getElementById(id)).filter((node): node is HTMLElement => Boolean(node));
}

const BLOCK_TAGS = new Set(["ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DIV", "DL", "DT", "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "TABLE", "TD", "TH", "TR", "UL"]);

function isBlock(element: Element) {
  const display = style(element)?.display ?? "";
  if (!display) return BLOCK_TAGS.has(element.tagName);
  return !display.startsWith("inline") && display !== "contents";
}

type NameState = { visited: Set<Element>; fromLabelledBy: boolean };

function controlValue(element: Element) {
  if (element.tagName === "SELECT") {
    const select = element as HTMLSelectElement;
    return select.options[select.selectedIndex]?.textContent ?? "";
  }
  if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") return (element as HTMLInputElement).value ?? "";
  return null;
}

function nameFromContent(element: Element, state: NameState): string {
  let text = "";
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3) {
      text += child.nodeValue ?? "";
      continue;
    }
    if (child.nodeType !== 1) continue;
    const childElement = child as Element;
    if (SKIPPED_TAGS.has(childElement.tagName) || isOverlay(childElement)) continue;
    if (!state.fromLabelledBy && isHiddenForAria(childElement)) continue;
    const embedded = controlValue(childElement);
    const part = embedded !== null && !["checkbox", "radio"].includes(inputType(childElement)) && childElement.tagName !== "BUTTON"
      ? embedded
      : nameOf(childElement, state, false);
    text += isBlock(childElement) ? ` ${part} ` : part;
  }
  return text;
}

function nameOf(element: Element, state: NameState, isRoot: boolean): string {
  if (state.visited.has(element)) return "";
  state.visited.add(element);

  if (!state.fromLabelledBy) {
    const references = labelledByElements(element);
    if (references.length) {
      const joined = references.map((reference) => {
        const nested: NameState = { visited: state.visited, fromLabelledBy: true };
        return nameOf(reference, nested, false) || nameFromContent(reference, nested);
      }).join(" ");
      if (normalizeWhitespace(joined)) return joined;
    }
  }

  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel?.trim()) return ariaLabel;

  const tag = element.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    const type = inputType(element);
    if (tag === "INPUT" && ["button", "submit", "reset"].includes(type)) {
      const value = (element as HTMLInputElement).getAttribute("value");
      if (value?.trim()) return value;
      if (type === "submit") return "Submit";
      if (type === "reset") return "Reset";
    }
    if (tag === "INPUT" && type === "image") return element.getAttribute("alt") || element.getAttribute("title") || "Submit";
    const labels = labelsFor(element).map((label) => nameFromContent(label, state)).join(" ");
    if (normalizeWhitespace(labels)) return labels;
    const title = element.getAttribute("title");
    if (title?.trim()) return title;
    const placeholder = element.getAttribute("placeholder");
    if (placeholder?.trim()) return placeholder;
    return "";
  }
  if (tag === "IMG" || tag === "AREA") {
    const alt = element.getAttribute("alt");
    if (alt?.trim()) return alt;
  }
  if (tag === "FIELDSET" || tag === "TABLE" || tag === "FIGURE") {
    const captionTag = { FIELDSET: "LEGEND", TABLE: "CAPTION", FIGURE: "FIGCAPTION" }[tag];
    const caption = Array.from(element.children).find((child) => child.tagName === captionTag);
    if (caption) {
      const text = nameFromContent(caption, state);
      if (normalizeWhitespace(text)) return text;
    }
  }
  if (tag === "BUTTON" || tag === "A" || !isRoot || NAME_FROM_CONTENT.has(ariaRole(element) ?? "")) {
    const content = nameFromContent(element, state);
    if (normalizeWhitespace(content)) return content;
  }
  const title = element.getAttribute("title");
  if (title?.trim()) return title;
  return "";
}

export function accessibleName(element: Element) {
  return normalizeWhitespace(nameOf(element, { visited: new Set(), fromLabelledBy: false }, true));
}

export function headingLevel(element: Element): number | undefined {
  const match = /^H([1-6])$/.exec(element.tagName);
  if (match) return Number(match[1]);
  const level = Number(element.getAttribute("aria-level"));
  return Number.isFinite(level) && level > 0 ? level : undefined;
}

export function isChecked(element: Element): boolean | "mixed" | undefined {
  const aria = element.getAttribute("aria-checked");
  if (aria === "mixed") return "mixed";
  if (element.tagName === "INPUT" && ["checkbox", "radio"].includes(inputType(element))) return (element as HTMLInputElement).checked;
  if (aria === "true") return true;
  if (aria === "false") return false;
  return undefined;
}

export function isDisabled(element: Element) {
  const native = ["BUTTON", "INPUT", "SELECT", "TEXTAREA", "OPTION", "OPTGROUP", "FIELDSET"];
  if (native.includes(element.tagName) && element.hasAttribute("disabled")) return true;
  const fieldset = element.parentElement?.closest("fieldset[disabled]");
  if (fieldset && native.includes(element.tagName)) {
    const legend = Array.from(fieldset.children).find((child) => child.tagName === "LEGEND");
    if (!legend?.contains(element)) return true;
  }
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.getAttribute("aria-disabled") === "true") return true;
  }
  return false;
}

export function isEditable(element: Element) {
  if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") return !element.hasAttribute("readonly") && !isDisabled(element);
  return element.getAttribute("contenteditable") === "true" || element.getAttribute("contenteditable") === "";
}

export function boolAttribute(element: Element, name: string) {
  const value = element.getAttribute(name);
  return value === null ? undefined : value === "true";
}

/** Short HTML preview like the ones in Playwright's strict-mode errors. */
export function previewElement(element: Element) {
  const tag = element.tagName.toLowerCase();
  const attributes = Array.from(element.attributes)
    .filter((attribute) => attribute.name !== "style" && attribute.name !== "class")
    .map((attribute) => attribute.value === "" ? attribute.name : `${attribute.name}="${attribute.value.length > 40 ? `${attribute.value.slice(0, 39)}…` : attribute.value}"`);
  const open = `<${tag}${attributes.length ? ` ${attributes.join(" ")}` : ""}>`;
  if (["input", "img", "br", "hr", "meta"].includes(tag)) return open;
  const text = normalizeWhitespace(elementText(element));
  const inner = element.children.length > 0 && text.length > 0 ? `${text.slice(0, 30)}${text.length > 30 ? "…" : ""}` : text.slice(0, 40);
  return `${open}${inner}</${tag}>`;
}

/** A stable address for an element, used to compare results across re-renders. */
export function elementPath(element: Element) {
  const parts: number[] = [];
  for (let node: Element | null = element; node?.parentElement; node = node.parentElement) {
    parts.unshift(Array.from(node.parentElement.children).indexOf(node));
  }
  return parts.join(".");
}
