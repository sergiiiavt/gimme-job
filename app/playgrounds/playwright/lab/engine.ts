import {
  accessibleName, ariaRole, boolAttribute, elementText, elementsWithin, headingLevel, isChecked, isDisabled, isEditable,
  isHiddenForAria, isVisible, KNOWN_ROLES, labelsFor, normalizeWhitespace, previewElement, sortInDocumentOrder,
} from "./dom";
import {
  describeChain, parseProgram, printValue, pythonName,
  type Chain, type Options, type RegexValue, type Statement, type Step, type Syntax, type Value,
} from "./syntax";

export type ErrorKind = "syntax" | "strict" | "timeout" | "assertion" | "unsupported" | "reference";

export type Outcome =
  | { kind: "locator"; count: number }
  | { kind: "action"; message: string; value?: string }
  | { kind: "assertion"; message: string }
  | { kind: "error"; errorKind: ErrorKind; message: string };

export type StatementResult = {
  start: number;
  end: number;
  outcome: Outcome;
  /** Elements the statement's locator resolved to (before any action ran). */
  elements: Element[];
  /** Canonical API names used in this statement, e.g. getByRole, filter, toHaveText. */
  apis: string[];
  subject?: Chain;
};

export class LabRuntimeError extends Error {
  constructor(readonly errorKind: ErrorKind, message: string, readonly elements: Element[] = []) {
    super(message);
  }
}

const ASSERTION_TIMEOUT = 5000;
const ACTIONS = new Set(["click", "dblclick", "tap", "hover", "fill", "clear", "check", "uncheck", "setChecked", "press", "focus", "blur", "selectOption", "pressSequentially"]);
const STRICT_GETTERS = new Set(["textContent", "innerText", "inputValue", "getAttribute", "isVisible", "isHidden", "isEnabled", "isDisabled", "isChecked", "isEditable"]);
const MULTI_GETTERS = new Set(["count", "allTextContents", "allInnerTexts"]);
export const TERMINALS = new Set([...ACTIONS, ...STRICT_GETTERS, ...MULTI_GETTERS]);

type Scope = Document | Element;
type Context = { doc: Document; syntax: Syntax; variables: Map<string, Chain> };

function isRegex(value: Value | undefined): value is RegexValue {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && value.kind === "regex");
}

function isChain(value: Value | undefined): value is Chain {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && value.kind === "chain");
}

function toRegExp(value: RegexValue) {
  try {
    return new RegExp(value.source, value.flags.replace(/[gy]/g, ""));
  } catch {
    throw new LabRuntimeError("syntax", `Invalid regular expression: ${value.source}`);
  }
}

// Unsupported options must not appear to work in the local simulator.
function validateOptions(options: Options, supported: readonly string[], method: string) {
  for (const key of Object.keys(options)) {
    if (!supported.includes(key)) throw new LabRuntimeError("unsupported", `${method}: option ${key} is not supported in this preview`);
  }
}

const FILTER_OPTIONS = ["hasText", "hasNotText", "has", "hasNot", "visible"];
const ROLE_OPTIONS = ["name", "exact", "includeHidden", "checked", "disabled", "expanded", "pressed", "selected", "level"];

function validateLocatorStep(step: Step, args: Value[], options: Options) {
  if (step.name === "getByRole") validateOptions(options, ROLE_OPTIONS, step.name);
  else if (step.name === "getByTestId") validateOptions(options, [], step.name);
  else if (step.name.startsWith("getBy")) validateOptions(options, ["exact"], step.name);
  else if (["locator", "filter"].includes(step.name)) validateOptions(options, FILTER_OPTIONS, step.name);
  else validateOptions(options, [], step.name);
  const expected = step.name.startsWith("getBy") || ["locator", "nth", "and", "or"].includes(step.name) ? 1 : 0;
  if (args.length !== expected) throw new LabRuntimeError("unsupported", `${step.name} expects ${expected} positional argument(s)`);
}

export function textMatcher(value: Value | undefined, exact: boolean, label: string): (text: string) => boolean {
  if (isRegex(value)) {
    const pattern = toRegExp(value);
    return (text) => pattern.test(normalizeWhitespace(text));
  }
  if (typeof value !== "string") throw new LabRuntimeError("unsupported", `${label} expects a string or a regular expression`);
  const expected = normalizeWhitespace(value);
  if (exact) return (text) => normalizeWhitespace(text) === expected;
  const lower = expected.toLowerCase();
  return (text) => normalizeWhitespace(text).toLowerCase().includes(lower);
}

function optionBool(options: Options, key: string): boolean | undefined {
  const value = options[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "boolean") throw new LabRuntimeError("unsupported", `${key} must be ${"True or False"}`);
  return value;
}

function descendants(scopes: Scope[]): Element[] {
  return sortInDocumentOrder(scopes.flatMap((scope) => elementsWithin(scope)));
}

function byRole(scopes: Scope[], args: Value[], options: Options): Element[] {
  const role = args[0];
  if (typeof role !== "string") throw new LabRuntimeError("unsupported", "get_by_role expects a role name, for example \"button\"");
  if (!KNOWN_ROLES.has(role)) throw new LabRuntimeError("unsupported", `Unknown ARIA role "${role}"`);
  const includeHidden = optionBool(options, "includeHidden") ?? false;
  const exact = optionBool(options, "exact") ?? false;
  const nameMatches = options.name === undefined ? undefined : textMatcher(options.name, exact, "name");
  const checked = optionBool(options, "checked");
  const disabled = optionBool(options, "disabled");
  const expanded = optionBool(options, "expanded");
  const pressed = optionBool(options, "pressed");
  const selected = optionBool(options, "selected");
  const level = options.level;
  if (level !== undefined && typeof level !== "number") throw new LabRuntimeError("unsupported", "level must be a number");
  return descendants(scopes).filter((element) => {
    if (ariaRole(element) !== role) return false;
    if (!includeHidden && isHiddenForAria(element)) return false;
    if (checked !== undefined && isChecked(element) !== checked) return false;
    if (disabled !== undefined && isDisabled(element) !== disabled) return false;
    if (expanded !== undefined && boolAttribute(element, "aria-expanded") !== expanded) return false;
    if (pressed !== undefined && (boolAttribute(element, "aria-pressed") ?? false) !== pressed) return false;
    if (selected !== undefined && (boolAttribute(element, "aria-selected") ?? (element.tagName === "OPTION" && (element as HTMLOptionElement).selected)) !== selected) return false;
    if (level !== undefined && headingLevel(element) !== level) return false;
    return !nameMatches || nameMatches(accessibleName(element));
  });
}

function byText(scopes: Scope[], args: Value[], options: Options): Element[] {
  const matches = textMatcher(args[0], optionBool(options, "exact") ?? false, "get_by_text");
  return descendants(scopes).filter((element) => {
    if (element.tagName === "HTML" || !matches(elementText(element))) return false;
    return !Array.from(element.children).some((child) => matches(elementText(child)));
  });
}

function byLabel(scopes: Scope[], args: Value[], options: Options): Element[] {
  const matches = textMatcher(args[0], optionBool(options, "exact") ?? false, "get_by_label");
  const doc = scopes[0] && "documentElement" in scopes[0] ? scopes[0] : (scopes[0] as Element | undefined)?.ownerDocument;
  return descendants(scopes).filter((element) => {
    const ariaLabel = element.getAttribute("aria-label");
    if (ariaLabel !== null && matches(ariaLabel)) return true;
    const labelledBy = element.getAttribute("aria-labelledby")?.split(/\s+/).filter(Boolean) ?? [];
    if (labelledBy.some((id) => {
      const reference = doc?.getElementById(id);
      return reference ? matches(elementText(reference)) : false;
    })) return true;
    if (!["INPUT", "TEXTAREA", "SELECT", "BUTTON", "METER", "OUTPUT", "PROGRESS"].includes(element.tagName)) return false;
    if (element.tagName === "INPUT" && element.getAttribute("type") === "hidden") return false;
    return labelsFor(element).some((label) => matches(elementText(label)));
  });
}

function byAttribute(attribute: string, label: string, exactByDefault = false) {
  return (scopes: Scope[], args: Value[], options: Options) => {
    const matches = textMatcher(args[0], exactByDefault || (optionBool(options, "exact") ?? false), label);
    return descendants(scopes).filter((element) => {
      const value = element.getAttribute(attribute);
      return value !== null && matches(value);
    });
  };
}

function bySelector(ctx: Context, scopes: Scope[], args: Value[], options: Options): Element[] {
  const selector = args[0];
  if (isChain(selector)) throw new LabRuntimeError("unsupported", "Pass a selector string to locator(). To combine locators, use filter(has=…) or and_().");
  if (typeof selector !== "string" || !selector.trim()) throw new LabRuntimeError("unsupported", "locator() expects a CSS or XPath selector");
  let elements: Element[];
  const trimmed = selector.trim();
  if (trimmed.startsWith("//") || trimmed.startsWith("xpath=") || trimmed.startsWith("..") || trimmed.startsWith("(")) {
    const expression = trimmed.replace(/^xpath=/, "");
    elements = [];
    for (const scope of scopes) {
      let result: XPathResult;
      try {
        const relative = "documentElement" in scope || !expression.startsWith("//") ? expression : `.${expression}`;
        result = ctx.doc.evaluate(relative, scope, null, 7, null);
      } catch {
        throw new LabRuntimeError("unsupported", `Invalid XPath: ${expression}`);
      }
      for (let index = 0; index < result.snapshotLength; index += 1) {
        const node = result.snapshotItem(index);
        if (node && node.nodeType === 1) elements.push(node as Element);
      }
    }
  } else {
    let css = trimmed.replace(/^css=/, "");
    let visibleOnly = false;
    let hasText: string | undefined;
    css = css.replace(/:visible\s*$/, () => { visibleOnly = true; return ""; });
    css = css.replace(/:has-text\((["'])(.*?)\1\)\s*$/, (_, __, text: string) => { hasText = text; return ""; });
    css = css.replace(/:visible\s*$/, () => { visibleOnly = true; return ""; });
    if (/:has-text\(|:text\(|>>|:nth-match\(/.test(css)) {
      throw new LabRuntimeError("unsupported", "This lab supports standard CSS plus a trailing :has-text(\"…\") or :visible. Prefer get_by_* locators.");
    }
    try {
      elements = scopes.flatMap((scope) => Array.from(scope.querySelectorAll(css || "*")));
    } catch {
      throw new LabRuntimeError("unsupported", `Invalid CSS selector: ${css}`);
    }
    if (visibleOnly) elements = elements.filter(isVisible);
    if (hasText !== undefined) {
      const matches = textMatcher(hasText, false, ":has-text");
      elements = elements.filter((element) => matches(elementText(element)));
    }
  }
  const result = sortInDocumentOrder(elements.filter((element) => !element.closest("[data-lab-overlay]")));
  return applyFilter(ctx, result, options);
}

function applyFilter(ctx: Context, elements: Element[], options: Options): Element[] {
  let result = elements;
  if (options.hasText !== undefined) {
    const matches = textMatcher(options.hasText, false, "has_text");
    result = result.filter((element) => matches(elementText(element)));
  }
  if (options.hasNotText !== undefined) {
    const matches = textMatcher(options.hasNotText, false, "has_not_text");
    result = result.filter((element) => !matches(elementText(element)));
  }
  if (options.has !== undefined) {
    const inner = options.has;
    if (!isChain(inner)) throw new LabRuntimeError("unsupported", "has= expects a locator");
    result = result.filter((element) => resolveRelative(ctx, inner, [element]).length > 0);
  }
  if (options.hasNot !== undefined) {
    const inner = options.hasNot;
    if (!isChain(inner)) throw new LabRuntimeError("unsupported", "has_not= expects a locator");
    result = result.filter((element) => resolveRelative(ctx, inner, [element]).length === 0);
  }
  const visible = optionBool(options, "visible");
  if (visible !== undefined) result = result.filter((element) => isVisible(element) === visible);
  return result;
}

/** Inner locators (has=, has_not=) are queried inside each outer element. */
function resolveRelative(ctx: Context, chain: Chain, scopes: Element[]): Element[] {
  return resolveSteps(ctx, locatorSteps(ctx, chain), scopes);
}

function variableChain(ctx: Context, name: string): Chain {
  const chain = ctx.variables.get(name);
  if (!chain) {
    throw new LabRuntimeError("reference", ctx.syntax === "python" ? `NameError: name '${name}' is not defined` : `ReferenceError: ${name} is not defined`);
  }
  return chain;
}

export function locatorSteps(ctx: Context, chain: Chain): Step[] {
  if (chain.root === "page") return chain.steps;
  return [...locatorSteps(ctx, variableChain(ctx, chain.root)), ...chain.steps];
}

function resolveSteps(ctx: Context, steps: Step[], initial: Scope[]): Element[] {
  let current: Scope[] = initial;
  let resolved = false;
  for (const step of steps) {
    const args = step.kind === "call" ? step.args : [];
    const options = step.kind === "call" ? step.options : {};
    validateLocatorStep(step, args, options);
    let next: Element[];
    switch (step.name) {
      case "getByRole": next = byRole(current, args, options); break;
      case "getByText": next = byText(current, args, options); break;
      case "getByLabel": next = byLabel(current, args, options); break;
      case "getByPlaceholder": next = byAttribute("placeholder", "get_by_placeholder")(current, args, options); break;
      case "getByAltText": next = byAttribute("alt", "get_by_alt_text")(current, args, options); break;
      case "getByTitle": next = byAttribute("title", "get_by_title")(current, args, options); break;
      case "getByTestId": next = byAttribute("data-testid", "get_by_test_id", true)(current, args, options); break;
      case "locator": next = bySelector(ctx, current, args, options); break;
      case "filter":
        if (!resolved) throw new LabRuntimeError("unsupported", "filter() narrows an existing locator, e.g. page.get_by_role(\"listitem\").filter(…)");
        next = applyFilter(ctx, current as Element[], options);
        break;
      case "first": next = (current as Element[]).slice(0, 1); break;
      case "last": next = (current as Element[]).slice(-1); break;
      case "nth": {
        const index = args[0];
        if (typeof index !== "number") throw new LabRuntimeError("unsupported", "nth() expects a number");
        const list = current as Element[];
        const element = index < 0 ? list[list.length + index] : list[index];
        next = element ? [element] : [];
        break;
      }
      case "and":
      case "or": {
        const other = args[0];
        if (!isChain(other)) throw new LabRuntimeError("unsupported", `${step.name}() expects another locator`);
        const otherElements = resolveSteps(ctx, locatorSteps(ctx, other), [ctx.doc]);
        next = step.name === "and"
          ? (current as Element[]).filter((element) => otherElements.includes(element))
          : sortInDocumentOrder([...(current as Element[]), ...otherElements]);
        break;
      }
      default:
        throw new LabRuntimeError("unsupported", unsupportedMessage(step.name, ctx.syntax));
    }
    if (!resolved && (step.name === "first" || step.name === "last" || step.name === "nth" || step.name === "and" || step.name === "or")) {
      throw new LabRuntimeError("unsupported", `Start with a locator such as get_by_role() before ${step.name}`);
    }
    current = next;
    resolved = true;
  }
  return resolved ? current as Element[] : [];
}

function unsupportedMessage(name: string, syntax: Syntax) {
  const shown = syntax === "python" ? pythonName(name) : name;
  if (["waitFor", "screenshot", "evaluate", "boundingBox", "dragTo", "frameLocator", "contentFrame", "all", "highlight", "scrollIntoViewIfNeeded"].includes(name)) {
    return `${shown}() works in Playwright, but this lab does not run it`;
  }
  return `"${shown}" is not a locator method this lab knows`;
}

export function resolveChain(ctx: Context, chain: Chain): Element[] {
  const steps = locatorSteps(ctx, chain);
  if (!steps.length) throw new LabRuntimeError("unsupported", "Add a locator, for example page.get_by_role(\"button\")");
  return resolveSteps(ctx, steps, [ctx.doc]);
}

// ---------------------------------------------------------------- actions

function event(element: Element, type: string, init: EventInit = { bubbles: true, cancelable: true }) {
  const win = element.ownerDocument.defaultView as (Window & typeof globalThis) | null;
  const EventConstructor = win?.Event ?? Event;
  element.dispatchEvent(new EventConstructor(type, init));
}

function mouse(element: Element, type: string) {
  const win = element.ownerDocument.defaultView as (Window & typeof globalThis) | null;
  const MouseConstructor = win?.MouseEvent ?? MouseEvent;
  element.dispatchEvent(new MouseConstructor(type, { bubbles: type !== "mouseenter", cancelable: true, view: win as Window }));
}

function callLog(ctx: Context, chain: Chain, element: Element, action: string, problem: string) {
  return [
    "Preview log:",
    `  - waiting for ${describeChain(chain, ctx.syntax)}`,
    `    - locator resolved to ${previewElement(element)}`,
    `  - checking ${action} action`,
    `    - element is ${problem}`,
    "  - real Playwright may wait and retry",
  ].join("\n");
}

function methodLabel(name: string, syntax: Syntax) {
  return `Locator.${syntax === "python" ? pythonName(name) : name}`;
}

function strictError(ctx: Context, chain: Chain, elements: Element[], method: string) {
  const lines = elements.slice(0, 10).map((element, index) => {
    const aka = suggestLocator(ctx.doc, element, ctx.syntax);
    return `    ${index + 1}) ${previewElement(element)}${aka ? ` aka ${describeChain(aka, ctx.syntax)}` : ""}`;
  });
  if (elements.length > 10) lines.push(`    …and ${elements.length - 10} more`);
  return new LabRuntimeError("strict", `Error: ${methodLabel(method, ctx.syntax)}: strict mode violation: ${describeChain(chain, ctx.syntax)} resolved to ${elements.length} elements:\n${lines.join("\n")}`, elements);
}

function timeoutError(ctx: Context, chain: Chain, method: string, detail?: string, elements: Element[] = []) {
  return new LabRuntimeError("timeout", `Would wait: ${methodLabel(method, ctx.syntax)} (instant preview, no elapsed timeout).\n${detail ?? `Preview log:\n  - waiting for ${describeChain(chain, ctx.syntax)}`}`, elements);
}

function single(ctx: Context, chain: Chain, elements: Element[], method: string) {
  if (elements.length > 1) throw strictError(ctx, chain, elements, method);
  if (!elements.length) throw timeoutError(ctx, chain, method);
  return elements[0];
}

function readText(element: Element, inner: boolean) {
  if (!inner) return element.textContent ?? "";
  const rendered = (element as HTMLElement).innerText;
  return typeof rendered === "string" ? rendered : normalizeWhitespace(element.textContent ?? "");
}

function runTerminal(ctx: Context, chain: Chain, elements: Element[], step: Step): Outcome {
  const method = step.name;
  const args = step.kind === "call" ? step.args : [];
  const options = step.kind === "call" ? step.options : {};
  // Timing, force, trial and event options require actual browser automation.
  validateOptions(options, [], method);
  const oneArgument = ["fill", "pressSequentially", "setChecked", "press", "selectOption", "getAttribute"].includes(method);
  if (args.length !== (oneArgument ? 1 : 0)) throw new LabRuntimeError("unsupported", `${method}: incorrect number of arguments`);
  const show = (value: Value) => printValue(value, ctx.syntax);
  if (method === "count") return { kind: "action", message: `count() → ${elements.length}`, value: String(elements.length) };
  if (method === "allTextContents" || method === "allInnerTexts") {
    const values = elements.map((element) => readText(element, method === "allInnerTexts"));
    return { kind: "action", message: `${ctx.syntax === "python" ? pythonName(method) : method}() → ${show(values)}`, value: JSON.stringify(values) };
  }
  if (method === "isVisible" || method === "isHidden") {
    if (elements.length > 1) throw strictError(ctx, chain, elements, method);
    const visible = elements.length === 1 && isVisible(elements[0]);
    return { kind: "action", message: `${ctx.syntax === "python" ? pythonName(method) : method}() → ${show(method === "isVisible" ? visible : !visible)}` };
  }
  const element = single(ctx, chain, elements, method);
  const label = ctx.syntax === "python" ? pythonName(method) : method;
  switch (method) {
    case "textContent": return { kind: "action", message: `${label}() → ${show(readText(element, false))}` };
    case "innerText": return { kind: "action", message: `${label}() → ${show(readText(element, true))}` };
    case "inputValue": {
      if (!["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)) throw new LabRuntimeError("unsupported", "input_value() requires an input, textarea or select", [element]);
      return { kind: "action", message: `${label}() → ${show((element as HTMLInputElement).value)}` };
    }
    case "getAttribute": {
      const name = args[0];
      if (typeof name !== "string") throw new LabRuntimeError("unsupported", "get_attribute expects an attribute name");
      return { kind: "action", message: `${label}(${show(name)}) → ${show(element.getAttribute(name))}` };
    }
    case "isEnabled": return { kind: "action", message: `${label}() → ${show(!isDisabled(element))}` };
    case "isDisabled": return { kind: "action", message: `${label}() → ${show(isDisabled(element))}` };
    case "isEditable": return { kind: "action", message: `${label}() → ${show(isEditable(element))}` };
    case "isChecked": {
      const checked = isChecked(element);
      if (checked === undefined) throw new LabRuntimeError("unsupported", "Error: Not a checkbox or radio button");
      return { kind: "action", message: `${label}() → ${show(checked === true)}` };
    }
    default: break;
  }

  // Snapshot only: no animation sampling or waiting. Keyboard/focus actions
  // do not use the pointer actionability checks.
  if (!["focus", "blur", "press", "pressSequentially"].includes(method) && !isVisible(element)) {
    throw timeoutError(ctx, chain, method, callLog(ctx, chain, element, label, "not visible"), [element]);
  }
  const needsEnabled = !["hover", "focus", "blur", "press", "pressSequentially"].includes(method);
  if (needsEnabled && isDisabled(element)) {
    throw timeoutError(ctx, chain, method, callLog(ctx, chain, element, label, "not enabled"), [element]);
  }
  if (["click", "dblclick", "tap", "hover", "check", "uncheck", "setChecked"].includes(method)) {
    if (element.closest("[inert]")) throw timeoutError(ctx, chain, method, callLog(ctx, chain, element, label, "inert"), [element]);
    const doc = element.ownerDocument;
    // Real layout is available in the iframe, but not in the unit-test DOM.
    if (doc.documentElement.getBoundingClientRect().width > 0 && typeof doc.elementFromPoint === "function") {
      element.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      const bounds = element.getBoundingClientRect();
      const hit = doc.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
      if (hit && !element.contains(hit)) throw timeoutError(ctx, chain, method, callLog(ctx, chain, element, label, "covered by another element"), [element]);
    }
  }
  const htmlElement = element as HTMLElement;
  switch (method) {
    case "click":
    case "tap":
      htmlElement.focus?.();
      mouse(element, "mousedown");
      mouse(element, "mouseup");
      htmlElement.click();
      return { kind: "action", message: `${label}() → ${previewElement(element)}` };
    case "dblclick":
      htmlElement.click();
      htmlElement.click();
      mouse(element, "dblclick");
      return { kind: "action", message: `${label}() → ${previewElement(element)}` };
    case "hover":
      mouse(element, "mouseover");
      mouse(element, "mouseenter");
      return { kind: "action", message: `${label}() → ${previewElement(element)}` };
    case "focus":
      htmlElement.focus?.();
      return { kind: "action", message: `${label}()` };
    case "blur":
      htmlElement.blur?.();
      return { kind: "action", message: `${label}()` };
    case "fill":
    case "clear":
    case "pressSequentially": {
      const value = method === "clear" ? "" : args[0];
      if (typeof value !== "string") throw new LabRuntimeError("unsupported", `${label}() expects a string value`);
      if (!["INPUT", "TEXTAREA"].includes(element.tagName) && !isEditable(element)) {
        throw new LabRuntimeError("unsupported", `Error: ${methodLabel(method, ctx.syntax)}: Error: Element is not an <input>, <textarea> or [contenteditable] element\nCall log:\n  - waiting for ${describeChain(chain, ctx.syntax)}\n    - locator resolved to ${previewElement(element)}`, [element]);
      }
      if (!isEditable(element)) throw timeoutError(ctx, chain, method, callLog(ctx, chain, element, label, "not editable"), [element]);
      const type = (element.getAttribute("type") ?? "text").toLowerCase();
      if (["checkbox", "radio", "button", "submit", "reset", "file"].includes(type)) {
        throw new LabRuntimeError("unsupported", `Error: ${methodLabel(method, ctx.syntax)}: Error: Input of type "${type}" cannot be filled`, [element]);
      }
      htmlElement.focus?.();
      if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
        const input = element as HTMLInputElement;
        if (method === "pressSequentially") {
          const start = input.selectionStart ?? input.value.length;
          const end = input.selectionEnd ?? start;
          input.value = input.value.slice(0, start) + value + input.value.slice(end);
          if (input.selectionStart !== null) input.setSelectionRange(start + value.length, start + value.length);
        } else input.value = value;
      } else element.textContent = method === "pressSequentially" ? (element.textContent ?? "") + value : value;
      event(element, "input");
      event(element, "change");
      return { kind: "action", message: `${label}(${method === "clear" ? "" : show(value)})` };
    }
    case "check":
    case "uncheck":
    case "setChecked": {
      if (method === "setChecked" && typeof args[0] !== "boolean") throw new LabRuntimeError("unsupported", "set_checked() expects a boolean");
      const target = method === "setChecked" ? args[0] === true : method === "check";
      const state = isChecked(element);
      if (state === undefined) throw new LabRuntimeError("unsupported", `Error: ${methodLabel(method, ctx.syntax)}: Error: Not a checkbox or radio button`, [element]);
      if (state !== target) htmlElement.click();
      if (isChecked(element) !== target) throw new LabRuntimeError("unsupported", `Error: ${methodLabel(method, ctx.syntax)}: Clicking the checkbox did not change its state`, [element]);
      return { kind: "action", message: `${label}() → ${previewElement(element)}` };
    }
    case "press": {
      const key = args[0];
      if (typeof key !== "string") throw new LabRuntimeError("unsupported", "press() expects a key name such as \"Enter\"");
      if (key !== "Enter") throw new LabRuntimeError("unsupported", "The preview supports press(\"Enter\"); other keyboard actions require real Playwright");
      htmlElement.focus?.();
      const win = element.ownerDocument.defaultView as (Window & typeof globalThis) | null;
      const KeyboardConstructor = win?.KeyboardEvent ?? KeyboardEvent;
      element.dispatchEvent(new KeyboardConstructor("keydown", { key, bubbles: true, cancelable: true }));
      if (key === "Enter") {
        const form = element.closest("form") as HTMLFormElement | null;
        if (form && element.tagName === "INPUT") form.requestSubmit?.();
        else if (element.tagName === "BUTTON" || element.tagName === "A") htmlElement.click();
      }
      element.dispatchEvent(new KeyboardConstructor("keyup", { key, bubbles: true, cancelable: true }));
      return { kind: "action", message: `${label}(${show(key)})` };
    }
    case "selectOption": {
      if (element.tagName !== "SELECT") throw new LabRuntimeError("unsupported", "Error: Element is not a <select> element", [element]);
      const select = element as HTMLSelectElement;
      const wanted = args[0];
      if (typeof wanted !== "string") throw new LabRuntimeError("unsupported", "select_option() expects an option value or label");
      const option = Array.from(select.options).find((candidate) => candidate.value === wanted || normalizeWhitespace(candidate.textContent ?? "") === wanted);
      if (!option) throw timeoutError(ctx, chain, method, `Call log:\n  - waiting for ${describeChain(chain, ctx.syntax)}\n    - locator resolved to ${previewElement(element)}\n  - did not find some options`, [element]);
      select.value = option.value;
      event(element, "input");
      event(element, "change");
      return { kind: "action", message: `${label}(${show(wanted)}) → ${show([option.value])}` };
    }
    default:
      throw new LabRuntimeError("unsupported", unsupportedMessage(method, ctx.syntax));
  }
}

// ---------------------------------------------------------------- assertions

function assertionName(matcher: string, negated: boolean, syntax: Syntax) {
  return syntax === "python" ? `${negated ? "not_" : ""}${pythonName(matcher)}` : `${negated ? "not." : ""}${matcher}`;
}

function runExpect(ctx: Context, statement: Extract<Statement, { kind: "expect" }>, elements: Element[]): Outcome {
  const { matcher, negated, args, options } = statement;
  validateOptions(options, ["timeout"], matcher);
  const timeout = options.timeout ?? ASSERTION_TIMEOUT;
  if (typeof timeout !== "number" || timeout < 0) throw new LabRuntimeError("unsupported", "timeout must be a non-negative number");
  const name = assertionName(matcher, negated, ctx.syntax);
  const show = (value: Value) => printValue(value, ctx.syntax);
  const describe = describeChain(statement.subject, ctx.syntax);
  const fail = (expectation: string, actual: string): never => {
    throw new LabRuntimeError("assertion", `Assertion mismatch (instant preview): Locator expected ${negated ? "not " : ""}${expectation}\nActual value: ${actual}\nPreview log:\n  - Real expect would retry with timeout ${timeout}ms\n  - waiting for ${describe}`, elements);
  };
  const pass = (message: string): Outcome => ({ kind: "assertion", message: `✓ ${name}(${args.map(show).join(", ")})${message ? ` · ${message}` : ""}` });
  const check = (condition: boolean, expectation: string, actual: string) => {
    if (condition === negated) fail(expectation, actual);
    return pass(actual);
  };
  const needOne = () => {
    if (elements.length > 1) throw strictError(ctx, statement.subject, elements, `expect.${matcher}`);
    return elements[0];
  };

  switch (matcher) {
    case "toHaveCount": {
      const expected = args[0];
      if (typeof expected !== "number") throw new LabRuntimeError("unsupported", "to_have_count expects a number");
      return check(elements.length === expected, `to have count ${expected}`, String(elements.length));
    }
    case "toBeVisible":
    case "toBeHidden": {
      const element = needOne();
      const visible = Boolean(element && isVisible(element));
      const wantVisible = matcher === "toBeVisible";
      return check(visible === wantVisible, `to be ${wantVisible ? "visible" : "hidden"}`, element ? (visible ? "visible" : "hidden") : "<element(s) not found>");
    }
    case "toBeAttached": {
      const element = needOne();
      return check(Boolean(element), "to be attached", element ? "attached" : "<element(s) not found>");
    }
    case "toHaveText":
    case "toContainText": {
      const expected = args[0];
      const contains = matcher === "toContainText";
      const compare = (text: string, wanted: Value) => {
        if (isRegex(wanted)) return toRegExp(wanted).test(normalizeWhitespace(text));
        if (typeof wanted !== "string") throw new LabRuntimeError("unsupported", `${name} expects a string, a regular expression or a list`);
        return contains ? normalizeWhitespace(text).includes(normalizeWhitespace(wanted)) : normalizeWhitespace(text) === normalizeWhitespace(wanted);
      };
      if (Array.isArray(expected)) {
        const texts = elements.map((element) => elementText(element));
        let matched = 0;
        // toContainText matches an ordered subset, toHaveText the whole list.
        if (contains) for (const text of texts) {
          if (matched < expected.length && compare(text, expected[matched])) matched += 1;
        }
        const ok = contains ? matched === expected.length
          : texts.length === expected.length && texts.every((text, index) => compare(text, expected[index]));
        return check(ok, `${contains ? "to contain" : "to have"} texts ${show(expected)}`, show(texts.map(normalizeWhitespace)));
      }
      const element = needOne();
      if (!element) return check(false, `${contains ? "to contain" : "to have"} text ${show(expected)}`, "<element(s) not found>");
      const text = elementText(element);
      return check(compare(text, expected), `${contains ? "to contain" : "to have"} text ${show(expected)}`, show(normalizeWhitespace(text)));
    }
    case "toHaveValue": {
      const element = needOne();
      if (element && !["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)) throw new LabRuntimeError("unsupported", "to_have_value() requires an input, textarea or select", [element]);
      const value = element ? (element as HTMLInputElement).value ?? "" : "<element(s) not found>";
      const expected = args[0];
      const ok = Boolean(element) && (isRegex(expected) ? toRegExp(expected).test(value) : value === expected);
      return check(ok, `to have value ${show(expected)}`, show(value));
    }
    case "toHaveAttribute": {
      const element = needOne();
      const [attribute, expected] = args;
      if (typeof attribute !== "string") throw new LabRuntimeError("unsupported", "to_have_attribute expects an attribute name");
      const actual = element?.getAttribute(attribute) ?? null;
      const ok = actual !== null && (expected === undefined || (isRegex(expected) ? toRegExp(expected).test(actual) : actual === expected));
      return check(ok, `to have attribute ${show(attribute)}${expected === undefined ? "" : ` = ${show(expected)}`}`, show(actual));
    }
    case "toBeChecked": {
      const element = needOne();
      return check(Boolean(element && isChecked(element) === true), "to be checked", element ? String(isChecked(element) === true) : "<element(s) not found>");
    }
    case "toBeEnabled":
    case "toBeDisabled": {
      const element = needOne();
      const disabled = Boolean(element && isDisabled(element));
      const wantDisabled = matcher === "toBeDisabled";
      return check(Boolean(element) && disabled === wantDisabled, `to be ${wantDisabled ? "disabled" : "enabled"}`, element ? (disabled ? "disabled" : "enabled") : "<element(s) not found>");
    }
    case "toBeEditable": {
      const element = needOne();
      return check(Boolean(element && isEditable(element)), "to be editable", element ? String(isEditable(element)) : "<element(s) not found>");
    }
    case "toBeEmpty": {
      const element = needOne();
      const empty = Boolean(element) && (["INPUT", "TEXTAREA"].includes(element!.tagName) ? !(element as HTMLInputElement).value : !normalizeWhitespace(element!.textContent ?? ""));
      return check(empty, "to be empty", element ? "not empty" : "<element(s) not found>");
    }
    default:
      throw new LabRuntimeError("unsupported", `${name}() is not an assertion this lab runs. Try to_be_visible, to_have_text, to_contain_text, to_have_count, to_have_value, to_be_checked, to_be_enabled.`);
  }
}

// ---------------------------------------------------------------- programs

function collectApis(value: Value | undefined, into: Set<string>) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item) => collectApis(item, into));
    return;
  }
  if (value.kind === "chain") {
    for (const step of value.steps) {
      into.add(step.name);
      if (step.kind === "call") {
        step.args.forEach((arg) => collectApis(arg, into));
        Object.entries(step.options).forEach(([key, option]) => {
          into.add(`${step.name}.${key}`);
          collectApis(option, into);
        });
      }
    }
  } else if (value.kind === "object") {
    Object.values(value.entries).forEach((entry) => collectApis(entry, into));
  }
}

function splitTerminal(chain: Chain): { locator: Chain; terminal?: Step } {
  const index = chain.steps.findIndex((step) => TERMINALS.has(step.name));
  if (index === -1) return { locator: chain };
  if (index !== chain.steps.length - 1) {
    throw new LabRuntimeError("unsupported", "Nothing can follow an action or a getter in the same chain");
  }
  return { locator: { ...chain, steps: chain.steps.slice(0, index) }, terminal: chain.steps[index] };
}

export function runProgram(doc: Document, source: string, syntax: Syntax): StatementResult[] {
  const ctx: Context = { doc, syntax, variables: new Map() };
  const results: StatementResult[] = [];
  for (const unit of parseProgram(source)) {
    if (unit.kind === "comment") continue;
    if (unit.kind === "error") {
      results.push({ start: unit.start, end: unit.end, outcome: { kind: "error", errorKind: "syntax", message: `SyntaxError: ${unit.message}` }, elements: [], apis: [] });
      continue;
    }
    const { statement } = unit;
    const apis = new Set<string>();
    let elements: Element[] = [];
    let subject: Chain | undefined;
    try {
      if (statement.kind === "expect") {
        collectApis(statement.subject, apis);
        apis.add("expect");
        apis.add(statement.matcher);
        statement.args.forEach((arg) => collectApis(arg, apis));
        subject = statement.subject;
        if (splitTerminal(statement.subject).terminal) throw new LabRuntimeError("unsupported", "expect() takes a locator, not the result of an action");
        elements = resolveChain(ctx, statement.subject);
        results.push({ start: unit.start, end: unit.end, outcome: runExpect(ctx, statement, elements), elements, apis: [...apis], subject });
        continue;
      }
      collectApis(statement.value, apis);
      const { locator, terminal } = splitTerminal(statement.value);
      subject = locator;
      // Capture the lazy query before rebinding a variable (x = x.filter(...)).
      const captured = { ...locator, root: "page", steps: locatorSteps(ctx, locator) };
      if (!locatorSteps(ctx, locator).length && locator.root === "page") {
        throw new LabRuntimeError("unsupported", terminal ? `Call ${syntax === "python" ? pythonName(terminal.name) : terminal.name}() on a locator, for example page.get_by_role("button").click()` : "Add a locator, for example page.get_by_role(\"button\")");
      }
      elements = resolveChain(ctx, locator);
      if (statement.kind === "assign" && !terminal) ctx.variables.set(statement.name, captured);
      const outcome: Outcome = terminal ? runTerminal(ctx, locator, elements, terminal) : { kind: "locator", count: elements.length };
      results.push({ start: unit.start, end: unit.end, outcome, elements, apis: [...apis], subject });
    } catch (error) {
      if (!(error instanceof LabRuntimeError)) throw error;
      results.push({
        start: unit.start,
        end: unit.end,
        outcome: { kind: "error", errorKind: error.errorKind, message: error.message },
        elements: elements.length ? elements : error.elements,
        apis: [...apis],
        subject,
      });
    }
  }
  return results;
}

/** Manual page interactions can safely refresh pure locator/read/assertion previews. */
export function isReadOnlyProgram(source: string) {
  return parseProgram(source).every((unit) => unit.kind !== "statement" || unit.statement.kind === "expect" ||
    !unit.statement.value.steps.some((step) => ACTIONS.has(step.name)));
}

export function evaluateLocator(doc: Document, chain: Chain, syntax: Syntax = "python") {
  return resolveChain({ doc, syntax, variables: new Map() }, chain);
}

// ---------------------------------------------------------------- suggestions

function call(name: string, args: Value[], options: Options = {}): Step {
  return { kind: "call", name, args, options, start: 0, end: 0 };
}

function pageChain(steps: Step[]): Chain {
  return { kind: "chain", root: "page", steps, start: 0, end: 0 };
}

const CONTAINER_ROLES = new Set(["listitem", "row", "article", "dialog", "form", "navigation", "banner", "contentinfo", "complementary", "region", "group", "table", "list"]);
const UNIQUE_LANDMARKS = new Set(["navigation", "banner", "contentinfo", "complementary", "main"]);

function shortText(text: string) {
  const normalized = normalizeWhitespace(text);
  return normalized.length > 40 ? "" : normalized;
}

const KEYED_ROLES = new Set(["listitem", "row", "article"]);

/** The text that identifies a card or a row: its heading, first cell, or short own text. */
function keyText(element: Element) {
  const heading = element.querySelector("h1, h2, h3, h4, h5, h6, th, td, legend");
  return shortText(elementText(heading ?? element));
}

function ownCandidates(element: Element): Step[][] {
  const candidates: Step[][] = [];
  const role = ariaRole(element);
  const name = accessibleName(element);
  const testId = element.getAttribute("data-testid");
  // Like Playwright's own picker: an explicit test id beats anything derived from the content.
  if (testId) candidates.push([call("getByTestId", [testId])]);
  if (role && KEYED_ROLES.has(role) && !isHiddenForAria(element)) {
    const key = keyText(element);
    if (key) candidates.push([call("getByRole", [role]), call("filter", [], { hasText: key })]);
  }
  if (role && role !== "generic" && role !== "presentation" && role !== "none" && !isHiddenForAria(element)) {
    if (name && name.length <= 40) {
      candidates.push([call("getByRole", [role], { name })]);
      candidates.push([call("getByRole", [role], { name, exact: true })]);
    }
    if (role === "heading" && !name) candidates.push([call("getByRole", [role], { level: headingLevel(element) ?? 1 })]);
  }
  const label = labelsFor(element).map((node) => normalizeWhitespace(elementText(node))).find(Boolean) ?? element.getAttribute("aria-label");
  if (label && ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)) candidates.push([call("getByLabel", [label])]);
  const placeholder = element.getAttribute("placeholder");
  if (placeholder) candidates.push([call("getByPlaceholder", [placeholder])]);
  const alt = element.getAttribute("alt");
  if (alt) candidates.push([call("getByAltText", [alt])]);
  const text = shortText(elementText(element));
  if (text && !["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)) {
    candidates.push([call("getByText", [text])]);
    candidates.push([call("getByText", [text], { exact: true })]);
  }
  const title = element.getAttribute("title");
  if (title) candidates.push([call("getByTitle", [title])]);
  if (role && role !== "generic" && role !== "presentation" && role !== "none" && !isHiddenForAria(element)) candidates.push([call("getByRole", [role])]);
  return candidates;
}

function containerSteps(ctx: Context, container: Element): Step[] | undefined {
  const role = ariaRole(container);
  if (!role) return undefined;
  const name = accessibleName(container);
  const options: Step[][] = [];
  const text = keyText(container);
  if (KEYED_ROLES.has(role) && text) options.push([call("getByRole", [role]), call("filter", [], { hasText: text })]);
  if (name && name.length <= 40) options.push([call("getByRole", [role], { name })]);
  if (UNIQUE_LANDMARKS.has(role)) options.push([call("getByRole", [role])]);
  const testId = container.getAttribute("data-testid");
  if (testId) options.push([call("getByTestId", [testId])]);
  return options.find((steps) => {
    const found = resolveSteps(ctx, steps, [ctx.doc]);
    return found.length === 1 && found[0] === container;
  });
}

function cssPath(element: Element): string {
  if (element.id) return `#${element.id}`;
  const parts: string[] = [];
  for (let node: Element | null = element; node && node.tagName !== "HTML"; node = node.parentElement) {
    if (node.id) {
      parts.unshift(`#${node.id}`);
      break;
    }
    const parent: Element | null = node.parentElement;
    const tag = node.tagName.toLowerCase();
    const siblings = parent ? Array.from(parent.children).filter((child) => child.tagName === node!.tagName) : [];
    parts.unshift(siblings.length > 1 ? `${tag}:nth-of-type(${siblings.indexOf(node) + 1})` : tag);
  }
  return parts.join(" > ");
}

/** The locator Playwright's picker would offer, preferring user-facing attributes. */
export function suggestLocator(doc: Document, element: Element, syntax: Syntax = "python"): Chain | undefined {
  const ctx: Context = { doc, syntax, variables: new Map() };
  const unique = (steps: Step[], scopes: Scope[] = [doc]) => {
    const found = resolveSteps(ctx, steps, scopes);
    return found.length === 1 && found[0] === element;
  };
  const own = ownCandidates(element);
  const direct = own.find((steps) => unique(steps));
  if (direct) return pageChain(direct);

  for (let container = element.parentElement; container && container.tagName !== "BODY"; container = container.parentElement) {
    if (!CONTAINER_ROLES.has(ariaRole(container) ?? "") || isHiddenForAria(container)) continue;
    // A list item that only wraps this element adds nothing; a landmark further up reads better.
    if (normalizeWhitespace(elementText(container)) === normalizeWhitespace(elementText(element))) continue;
    const inner = own.find((steps) => unique(steps, [container!]));
    if (!inner) continue;
    const outer = containerSteps(ctx, container);
    if (outer) return pageChain([...outer, ...inner]);
  }

  const first = own[0];
  if (first) {
    const all = resolveSteps(ctx, first, [doc]);
    const index = all.indexOf(element);
    if (index >= 0) return pageChain([...first, call("nth", [index])]);
  }
  return pageChain([call("locator", [cssPath(element)])]);
}
