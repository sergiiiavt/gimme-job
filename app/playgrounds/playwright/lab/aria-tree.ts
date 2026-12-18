import { accessibleName, ariaRole, boolAttribute, headingLevel, isChecked, isDisabled, isHiddenForAria, isOverlay, normalizeWhitespace } from "./dom";

export type AriaLine = { depth: number; text: string; element?: Element };

const FLATTENED = new Set(["generic", "presentation", "none"]);
const SKIPPED = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD"]);

function attributes(element: Element, role: string) {
  const parts: string[] = [];
  const checked = ["checkbox", "radio", "switch", "menuitemcheckbox", "menuitemradio"].includes(role) ? isChecked(element) : undefined;
  if (checked === true) parts.push("checked");
  if (checked === "mixed") parts.push("checked=mixed");
  if (isDisabled(element)) parts.push("disabled");
  if (boolAttribute(element, "aria-expanded") === true) parts.push("expanded");
  if (boolAttribute(element, "aria-pressed") === true) parts.push("pressed");
  if (boolAttribute(element, "aria-selected") === true) parts.push("selected");
  const level = role === "heading" ? headingLevel(element) : undefined;
  if (level) parts.push(`level=${level}`);
  return parts.map((part) => ` [${part}]`).join("");
}

function quote(text: string) {
  return `"${text.replaceAll("\"", "\\\"")}"`;
}

type Child = { kind: "text"; text: string } | { kind: "node"; lines: AriaLine[] };

function collect(parent: Element | Document, depth: number): Child[] {
  const children: Child[] = [];
  let buffer = "";
  const flush = () => {
    const text = normalizeWhitespace(buffer);
    if (text) children.push({ kind: "text", text });
    buffer = "";
  };
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === 3) {
      buffer += ` ${node.nodeValue ?? ""} `;
      continue;
    }
    if (node.nodeType !== 1) continue;
    const element = node as Element;
    if (SKIPPED.has(element.tagName) || isOverlay(element) || isHiddenForAria(element)) continue;
    const role = ariaRole(element);
    if (!role || FLATTENED.has(role)) {
      const nested = collect(element, depth);
      for (const child of nested) {
        if (child.kind === "text") buffer += ` ${child.text} `;
        else {
          flush();
          children.push(child);
        }
      }
      continue;
    }
    flush();
    children.push({ kind: "node", lines: describe(element, role, depth) });
  }
  flush();
  return children;
}

function describe(element: Element, role: string, depth: number): AriaLine[] {
  const name = accessibleName(element);
  let head = `- ${role}${name ? ` ${quote(name)}` : ""}${attributes(element, role)}`;
  if (["textbox", "searchbox", "combobox", "spinbutton"].includes(role)) {
    const value = element.tagName === "SELECT"
      ? (element as HTMLSelectElement).options[(element as HTMLSelectElement).selectedIndex]?.textContent ?? ""
      : (element as HTMLInputElement).value ?? "";
    return [{ depth, text: value ? `${head}: ${normalizeWhitespace(value)}` : head, element }];
  }
  const children = collect(element, depth + 1);
  const texts = children.filter((child) => child.kind === "text");
  if (children.length === texts.length) {
    const text = texts.map((child) => child.text).join(" ");
    if (!text || text === name) return [{ depth, text: head, element }];
    head += `: ${text}`;
    return [{ depth, text: head, element }];
  }
  const lines: AriaLine[] = [{ depth, text: `${head}:`, element }];
  for (const child of children) {
    if (child.kind === "text") lines.push({ depth: depth + 1, text: `- text: ${child.text}` });
    else lines.push(...child.lines);
  }
  return lines;
}

/** Playwright-style ARIA snapshot of the page, one line per accessible node. */
export function ariaTree(doc: Document): AriaLine[] {
  const lines: AriaLine[] = [];
  for (const child of collect(doc.body ?? doc, 0)) {
    if (child.kind === "text") lines.push({ depth: 0, text: `- text: ${child.text}` });
    else lines.push(...child.lines);
  }
  return lines;
}
