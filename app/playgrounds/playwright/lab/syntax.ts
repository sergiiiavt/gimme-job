/**
 * A small parser for the subset of Playwright code the locator lab runs.
 * It accepts Python (sync API) and TypeScript spellings in the same source,
 * normalises names to the TypeScript camelCase API, and prints either syntax back.
 */

export type Syntax = "python" | "ts";

export type RegexValue = { kind: "regex"; source: string; flags: string };
export type Chain = { kind: "chain"; root: string; steps: Step[]; start: number; end: number };
export type ObjectValue = { kind: "object"; entries: Options };
export type Value = string | number | boolean | null | RegexValue | Chain | ObjectValue | Value[];
export type Options = Record<string, Value>;
export type Step =
  | { kind: "call"; name: string; args: Value[]; options: Options; start: number; end: number }
  | { kind: "prop"; name: string; start: number; end: number };

export type Statement =
  | { kind: "assign"; name: string; value: Chain }
  | { kind: "expr"; value: Chain }
  | { kind: "expect"; subject: Chain; negated: boolean; matcher: string; args: Value[]; options: Options };

export type ProgramUnit =
  | { kind: "statement"; statement: Statement; start: number; end: number }
  | { kind: "comment"; text: string; start: number; end: number }
  | { kind: "error"; message: string; start: number; end: number };

type TokenType = "ident" | "string" | "number" | "regex" | "punct" | "newline" | "comment" | "eof";
type Token = { type: TokenType; value: string; start: number; end: number; flags?: string };

export class LabSyntaxError extends Error {
  constructor(message: string, readonly start: number, readonly end: number) {
    super(message);
  }
}

const PUNCTUATION = new Set(["(", ")", "{", "}", "[", "]", ",", ".", ":", "=", ";", "|", "-"]);
const REGEX_PRECEDERS = new Set(["(", ",", ":", "=", "[", "|"]);

function readString(source: string, index: number, raw: boolean): { value: string; end: number } {
  const quote = source[index];
  let value = "";
  let cursor = index + 1;
  while (cursor < source.length) {
    const char = source[cursor];
    if (char === quote) return { value, end: cursor + 1 };
    if (char === "\n" && quote !== "`") break;
    if (char === "\\" && cursor + 1 < source.length) {
      const next = source[cursor + 1];
      if (raw) {
        value += next === quote ? next : `\\${next}`;
      } else if (next === "n") value += "\n";
      else if (next === "t") value += "\t";
      else value += next;
      cursor += 2;
      continue;
    }
    value += char;
    cursor += 1;
  }
  throw new LabSyntaxError("Unterminated string", index, cursor);
}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  const previousSignificant = () => {
    for (let position = tokens.length - 1; position >= 0; position -= 1) {
      if (tokens[position].type !== "comment") return tokens[position];
    }
    return undefined;
  };
  while (index < source.length) {
    const char = source[index];
    if (char === "\n") {
      tokens.push({ type: "newline", value: "\n", start: index, end: index + 1 });
      index += 1;
      continue;
    }
    if (char === " " || char === "\t" || char === "\r") {
      index += 1;
      continue;
    }
    if (char === "#" || (char === "/" && source[index + 1] === "/")) {
      const end = source.indexOf("\n", index) === -1 ? source.length : source.indexOf("\n", index);
      tokens.push({ type: "comment", value: source.slice(index, end), start: index, end });
      index = end;
      continue;
    }
    if (char === "/") {
      const previous = previousSignificant();
      if (!previous || previous.type === "newline" || (previous.type === "punct" && REGEX_PRECEDERS.has(previous.value))) {
        let cursor = index + 1;
        let body = "";
        let inClass = false;
        while (cursor < source.length && source[cursor] !== "\n") {
          const current = source[cursor];
          if (current === "\\") {
            body += current + (source[cursor + 1] ?? "");
            cursor += 2;
            continue;
          }
          if (current === "[") inClass = true;
          if (current === "]") inClass = false;
          if (current === "/" && !inClass) break;
          body += current;
          cursor += 1;
        }
        if (source[cursor] !== "/") throw new LabSyntaxError("Unterminated regular expression", index, cursor);
        cursor += 1;
        let flags = "";
        while (/[a-z]/i.test(source[cursor] ?? "")) {
          flags += source[cursor];
          cursor += 1;
        }
        tokens.push({ type: "regex", value: body, flags, start: index, end: cursor });
        index = cursor;
        continue;
      }
    }
    if ((char === "r" || char === "R") && (source[index + 1] === "\"" || source[index + 1] === "'")) {
      const { value, end } = readString(source, index + 1, true);
      tokens.push({ type: "string", value, start: index, end });
      index = end;
      continue;
    }
    if (char === "\"" || char === "'" || char === "`") {
      const { value, end } = readString(source, index, false);
      if (char === "`" && value.includes("${")) throw new LabSyntaxError("Template literals with ${…} are not supported here", index, end);
      tokens.push({ type: "string", value, start: index, end });
      index = end;
      continue;
    }
    if (/[0-9]/.test(char)) {
      let end = index;
      while (/[0-9_]/.test(source[end] ?? "")) end += 1;
      tokens.push({ type: "number", value: source.slice(index, end).replaceAll("_", ""), start: index, end });
      index = end;
      continue;
    }
    if (/[A-Za-z_$]/.test(char)) {
      let end = index;
      while (/[A-Za-z0-9_$]/.test(source[end] ?? "")) end += 1;
      tokens.push({ type: "ident", value: source.slice(index, end), start: index, end });
      index = end;
      continue;
    }
    if (PUNCTUATION.has(char)) {
      tokens.push({ type: "punct", value: char, start: index, end: index + 1 });
      index += 1;
      continue;
    }
    throw new LabSyntaxError(`Unexpected character "${char}"`, index, index + 1);
  }
  tokens.push({ type: "eof", value: "", start: source.length, end: source.length });
  return tokens;
}

/** snake_case → camelCase, with Python's reserved-word suffixes (and_, or_) removed. */
export function canonicalName(name: string) {
  const trimmed = name.endsWith("_") ? name.slice(0, -1) : name;
  return trimmed.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

export function pythonName(name: string) {
  if (name === "and" || name === "or" || name === "not") return `${name}_`;
  return name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

const PYTHON_REGEX_FLAGS: Record<string, string> = { IGNORECASE: "i", I: "i", MULTILINE: "m", M: "m", DOTALL: "s", S: "s" };

class Parser {
  private position = 0;
  private depth = 0;

  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token {
    let index = this.position;
    let remaining = offset;
    for (;;) {
      const token = this.tokens[Math.min(index, this.tokens.length - 1)];
      if (token.type === "comment" || (token.type === "newline" && this.depth > 0)) {
        index += 1;
        continue;
      }
      if (remaining === 0) return token;
      remaining -= 1;
      index += 1;
    }
  }

  private next(): Token {
    for (;;) {
      const token = this.tokens[Math.min(this.position, this.tokens.length - 1)];
      if (token.type !== "eof") this.position += 1;
      if (token.type === "comment" || (token.type === "newline" && this.depth > 0)) continue;
      return token;
    }
  }

  private isPunct(value: string, offset = 0) {
    const token = this.peek(offset);
    return token.type === "punct" && token.value === value;
  }

  private expectPunct(value: string): Token {
    const token = this.next();
    if (token.type !== "punct" || token.value !== value) {
      throw new LabSyntaxError(`Expected "${value}"${token.type === "eof" ? " before the end of the line" : ` but found "${token.value || token.type}"`}`, token.start, token.end);
    }
    if (value === "(" || value === "{" || value === "[") this.depth += 1;
    if (value === ")" || value === "}" || value === "]") this.depth -= 1;
    return token;
  }

  private open(value: string) {
    return this.expectPunct(value);
  }

  private close(value: string) {
    return this.expectPunct(value);
  }

  /** A newline followed by ".method" continues the chain (TypeScript style). */
  private continuesWithDot() {
    if (this.isPunct(".")) return true;
    let index = this.position;
    while (index < this.tokens.length && (this.tokens[index].type === "newline" || this.tokens[index].type === "comment")) index += 1;
    const token = this.tokens[index];
    if (token && token.type === "punct" && token.value === ".") {
      this.position = index;
      return true;
    }
    return false;
  }

  skipBlank() {
    while (this.tokens[this.position] && (this.tokens[this.position].type === "newline" || this.tokens[this.position].type === "punct" && this.tokens[this.position].value === ";")) {
      this.position += 1;
    }
  }

  atEnd() {
    return this.tokens[this.position]?.type === "eof";
  }

  current() {
    return this.tokens[Math.min(this.position, this.tokens.length - 1)];
  }

  /** Comment directly at the cursor (a whole-line comment). */
  takeComment(): Token | undefined {
    const token = this.tokens[this.position];
    if (token?.type === "comment") {
      this.position += 1;
      return token;
    }
    return undefined;
  }

  mark() {
    return this.position;
  }

  /** After an error, resume at the line after the one where the statement started. */
  recoverFrom(mark: number) {
    this.depth = 0;
    let index = mark;
    while (this.tokens[index] && this.tokens[index].type !== "newline" && this.tokens[index].type !== "eof") index += 1;
    this.position = index;
  }

  statement(): Statement {
    let token = this.peek();
    if (token.type === "ident" && token.value === "await") {
      this.next();
      token = this.peek();
    }
    if (token.type === "ident" && token.value === "assert") {
      throw new LabSyntaxError("Use expect(locator)… instead of assert: expect retries until the page catches up", token.start, token.end);
    }
    if (token.type === "ident" && token.value === "expect" && this.isPunct("(", 1)) return this.expectStatement();
    if (token.type === "ident" && ["const", "let", "var"].includes(token.value)) {
      this.next();
      const name = this.next();
      if (name.type !== "ident") throw new LabSyntaxError("Expected a variable name", name.start, name.end);
      this.expectPunct("=");
      return { kind: "assign", name: name.value, value: this.chainAfterAwait() };
    }
    if (token.type === "ident" && this.isPunct("=", 1)) {
      this.next();
      this.next();
      return { kind: "assign", name: token.value, value: this.chainAfterAwait() };
    }
    return { kind: "expr", value: this.chain() };
  }

  private chainAfterAwait(): Chain {
    const token = this.peek();
    if (token.type === "ident" && token.value === "await") this.next();
    return this.chain();
  }

  private expectStatement(): Statement {
    this.next();
    this.open("(");
    const subject = this.chain();
    if (this.isPunct(",")) {
      this.next();
      this.value();
    }
    this.close(")");
    let negated = false;
    this.expectPunct(".");
    let matcherToken = this.next();
    if (matcherToken.type === "ident" && matcherToken.value === "not") {
      negated = true;
      this.expectPunct(".");
      matcherToken = this.next();
    }
    if (matcherToken.type !== "ident") throw new LabSyntaxError("Expected an assertion such as to_be_visible()", matcherToken.start, matcherToken.end);
    let matcher = matcherToken.value;
    if (matcher.startsWith("not_")) {
      negated = true;
      matcher = matcher.slice(4);
    }
    const { args, options } = this.callArguments();
    return { kind: "expect", subject, negated, matcher: canonicalName(matcher), args, options };
  }

  chain(): Chain {
    const rootToken = this.next();
    if (rootToken.type !== "ident") {
      throw new LabSyntaxError(rootToken.type === "eof" ? "Expected a locator, for example page.get_by_role(…)" : `Unexpected "${rootToken.value}"`, rootToken.start, rootToken.end);
    }
    const chain: Chain = { kind: "chain", root: rootToken.value, steps: [], start: rootToken.start, end: rootToken.end };
    while (this.continuesWithDot()) {
      this.next();
      const nameToken = this.next();
      if (nameToken.type !== "ident") throw new LabSyntaxError("Expected a method name after \".\"", nameToken.start, nameToken.end);
      if (this.isPunct("(")) {
        const { args, options, end } = this.callArguments();
        const name = canonicalName(nameToken.value);
        if ((name === "first" || name === "last") && !args.length && !Object.keys(options).length) {
          chain.steps.push({ kind: "prop", name, start: nameToken.start, end });
          chain.end = end;
          continue;
        }
        chain.steps.push({ kind: "call", name: canonicalName(nameToken.value), args, options, start: nameToken.start, end });
        chain.end = end;
      } else {
        chain.steps.push({ kind: "prop", name: canonicalName(nameToken.value), start: nameToken.start, end: nameToken.end });
        chain.end = nameToken.end;
      }
    }
    return chain;
  }

  private callArguments(): { args: Value[]; options: Options; end: number } {
    this.open("(");
    const args: Value[] = [];
    const options: Options = {};
    while (!this.isPunct(")")) {
      const token = this.peek();
      if (token.type === "ident" && this.isPunct("=", 1)) {
        this.next();
        this.next();
        options[canonicalName(token.value)] = this.value();
      } else {
        args.push(this.value());
      }
      if (!this.isPunct(",")) break;
      this.next();
    }
    const end = this.close(")").end;
    const last = args.at(-1);
    if (last && typeof last === "object" && !Array.isArray(last) && last.kind === "object") {
      args.pop();
      Object.assign(options, last.entries);
    }
    return { args, options, end };
  }

  private value(): Value {
    const token = this.peek();
    if (token.type === "string") {
      this.next();
      return token.value;
    }
    if (token.type === "number" || (token.type === "punct" && token.value === "-" && this.peek(1).type === "number")) {
      if (token.value === "-") {
        this.next();
        return -Number(this.next().value);
      }
      this.next();
      return Number(token.value);
    }
    if (token.type === "regex") {
      this.next();
      return { kind: "regex", source: token.value, flags: token.flags ?? "" };
    }
    if (token.type === "punct" && token.value === "{") return this.objectLiteral();
    if (token.type === "punct" && token.value === "[") {
      this.open("[");
      const items: Value[] = [];
      while (!this.isPunct("]")) {
        items.push(this.value());
        if (!this.isPunct(",")) break;
        this.next();
      }
      this.close("]");
      return items;
    }
    if (token.type === "ident") {
      if (token.value === "True" || token.value === "true") { this.next(); return true; }
      if (token.value === "False" || token.value === "false") { this.next(); return false; }
      if (token.value === "None" || token.value === "null" || token.value === "undefined") { this.next(); return null; }
      if (token.value === "re" && this.isPunct(".", 1)) return this.pythonRegex();
      return this.chain();
    }
    throw new LabSyntaxError(token.type === "eof" ? "The call is not closed" : `Unexpected "${token.value}"`, token.start, token.end);
  }

  private objectLiteral(): Value {
    this.open("{");
    const entries: Options = {};
    while (!this.isPunct("}")) {
      const key = this.next();
      if (key.type !== "ident" && key.type !== "string") throw new LabSyntaxError("Expected an option name", key.start, key.end);
      this.expectPunct(":");
      entries[canonicalName(key.value)] = this.value();
      if (!this.isPunct(",")) break;
      this.next();
    }
    this.close("}");
    return { kind: "object", entries };
  }

  private pythonRegex(): Value {
    const start = this.next();
    this.expectPunct(".");
    const method = this.next();
    if (method.value !== "compile") throw new LabSyntaxError("Only re.compile(…) is supported", start.start, method.end);
    this.open("(");
    const pattern = this.next();
    if (pattern.type !== "string") throw new LabSyntaxError("re.compile expects a string pattern", pattern.start, pattern.end);
    let flags = "";
    if (this.isPunct(",")) {
      this.next();
      for (;;) {
        const namespace = this.next();
        this.expectPunct(".");
        const flag = this.next();
        if (namespace.value !== "re" || !PYTHON_REGEX_FLAGS[flag.value]) throw new LabSyntaxError("Supported flags: re.IGNORECASE, re.MULTILINE, re.DOTALL", namespace.start, flag.end);
        if (!flags.includes(PYTHON_REGEX_FLAGS[flag.value])) flags += PYTHON_REGEX_FLAGS[flag.value];
        if (!this.isPunct("|")) break;
        this.next();
      }
    }
    this.close(")");
    return { kind: "regex", source: pattern.value, flags };
  }

  /** Statements end at a newline or ";" outside brackets. */
  endStatement() {
    const token = this.tokens[this.position];
    if (!token || token.type === "eof" || token.type === "newline" || token.type === "comment") return;
    if (token.type === "punct" && token.value === ";") return;
    throw new LabSyntaxError(`Unexpected "${token.value}"`, token.start, token.end);
  }
}

export function parseProgram(source: string): ProgramUnit[] {
  let tokens: Token[];
  try {
    tokens = tokenize(source);
  } catch (error) {
    if (error instanceof LabSyntaxError) {
      return parseLinesSeparately(source, error);
    }
    throw error;
  }
  const parser = new Parser(tokens);
  const units: ProgramUnit[] = [];
  for (;;) {
    parser.skipBlank();
    if (parser.atEnd()) break;
    const comment = parser.takeComment();
    if (comment) {
      units.push({ kind: "comment", text: comment.value.replace(/^(#|\/\/)\s?/, ""), start: comment.start, end: comment.end });
      continue;
    }
    const start = parser.current().start;
    const mark = parser.mark();
    try {
      const statement = parser.statement();
      parser.endStatement();
      const end = lastEnd(tokens, start, parser.current().start);
      units.push({ kind: "statement", statement, start, end });
    } catch (error) {
      if (!(error instanceof LabSyntaxError)) throw error;
      parser.recoverFrom(mark);
      const end = Math.max(start + 1, lastEnd(tokens, start, parser.current().start));
      units.push({ kind: "error", message: error.message, start: Math.min(error.start, end), end });
    }
  }
  return units;
}

function lastEnd(tokens: Token[], start: number, before: number) {
  let end = start;
  for (const token of tokens) {
    if (token.start >= before) break;
    if (token.start >= start && token.type !== "newline" && token.type !== "comment" && !(token.type === "punct" && token.value === ";")) end = token.end;
  }
  return end;
}

/** A tokenizer error (e.g. an unclosed string) affects one line; keep the others. */
function parseLinesSeparately(source: string, error: LabSyntaxError): ProgramUnit[] {
  const lineStart = source.lastIndexOf("\n", error.start - 1) + 1;
  const lineEndIndex = source.indexOf("\n", error.start);
  const lineEnd = lineEndIndex === -1 ? source.length : lineEndIndex;
  const before = parseProgram(source.slice(0, lineStart));
  const afterSource = source.slice(lineEnd);
  const after = parseProgram(afterSource).map((unit) => ({ ...unit, start: unit.start + lineEnd, end: unit.end + lineEnd }));
  const startOfCode = lineStart + (source.slice(lineStart, lineEnd).length - source.slice(lineStart, lineEnd).trimStart().length);
  return [...before, { kind: "error", message: error.message, start: startOfCode, end: lineEnd }, ...after];
}

export function parseChain(source: string): Chain {
  const units = parseProgram(source).filter((unit) => unit.kind !== "comment");
  const unit = units[0];
  if (units.length !== 1 || unit.kind !== "statement" || unit.statement.kind !== "expr") {
    throw new Error(`Not a single locator expression: ${source}`);
  }
  return unit.statement.value;
}

// ---------------------------------------------------------------- printing

const PROPERTY_STEPS = new Set(["first", "last"]);
const ASYNC_TERMINALS = new Set([
  "click", "dblclick", "hover", "fill", "check", "uncheck", "press", "focus", "selectOption", "clear", "setChecked",
  "textContent", "innerText", "inputValue", "getAttribute", "isVisible", "isHidden", "isEnabled", "isDisabled", "isChecked",
  "count", "allTextContents", "allInnerTexts", "tap", "blur", "isEditable", "pressSequentially",
]);

function quote(value: string, syntax: Syntax) {
  const mark = syntax === "python" ? "\"" : "'";
  return mark + value.replaceAll("\\", "\\\\").replaceAll(mark, `\\${mark}`).replaceAll("\n", "\\n") + mark;
}

function printRegex(value: RegexValue, syntax: Syntax) {
  if (syntax === "ts") return `/${value.source}/${value.flags}`;
  const flags = [...value.flags].map((flag) => ({ i: "re.IGNORECASE", m: "re.MULTILINE", s: "re.DOTALL" })[flag]).filter(Boolean);
  const pattern = value.source.includes("\"") ? quote(value.source, syntax) : `r"${value.source}"`;
  return `re.compile(${pattern}${flags.length ? `, ${flags.join(" | ")}` : ""})`;
}

export function printValue(value: Value, syntax: Syntax): string {
  if (value === null) return syntax === "python" ? "None" : "null";
  if (typeof value === "string") return quote(value, syntax);
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return syntax === "python" ? (value ? "True" : "False") : String(value);
  if (Array.isArray(value)) return `[${value.map((item) => printValue(item, syntax)).join(", ")}]`;
  if (value.kind === "regex") return printRegex(value, syntax);
  if (value.kind === "object") return `{ ${Object.entries(value.entries).map(([key, item]) => `${key}: ${printValue(item, syntax)}`).join(", ")} }`;
  return printChain(value, syntax);
}

function printArguments(args: Value[], options: Options, syntax: Syntax) {
  const parts = args.map((arg) => printValue(arg, syntax));
  const entries = Object.entries(options);
  if (entries.length) {
    if (syntax === "python") parts.push(...entries.map(([key, item]) => `${pythonName(key)}=${printValue(item, syntax)}`));
    else parts.push(`{ ${entries.map(([key, item]) => `${key}: ${printValue(item, syntax)}`).join(", ")} }`);
  }
  return `(${parts.join(", ")})`;
}

export function printSteps(steps: Step[], syntax: Syntax) {
  return steps.map((step) => {
    const name = syntax === "python" ? pythonName(step.name) : step.name;
    if (step.kind === "prop" || (syntax === "python" && PROPERTY_STEPS.has(step.name) && step.kind === "call" && !step.args.length)) {
      return syntax === "python" ? `.${name}` : `.${name}()`;
    }
    return `.${name}${printArguments(step.args, step.options, syntax)}`;
  }).join("");
}

export function printChain(chain: Chain, syntax: Syntax) {
  return chain.root + printSteps(chain.steps, syntax);
}

/** Locator description in Playwright's error style: the chain without the leading `page`. */
export function describeChain(chain: Chain, syntax: Syntax) {
  const steps = printSteps(chain.steps, syntax);
  return chain.root === "page" ? steps.slice(1) : chain.root + steps;
}

function isAsyncChain(chain: Chain) {
  const last = chain.steps.at(-1);
  return Boolean(last && ASYNC_TERMINALS.has(last.name));
}

export function printStatement(statement: Statement, syntax: Syntax) {
  if (statement.kind === "expect") {
    const matcher = syntax === "python"
      ? `${statement.negated ? "not_" : ""}${pythonName(statement.matcher)}`
      : `${statement.negated ? "not." : ""}${statement.matcher}`;
    const code = `expect(${printChain(statement.subject, syntax)}).${matcher}${printArguments(statement.args, statement.options, syntax)}`;
    return syntax === "python" ? code : `await ${code};`;
  }
  const chain = printChain(statement.value, syntax);
  const value = syntax === "ts" && isAsyncChain(statement.value) ? `await ${chain}` : chain;
  if (statement.kind === "assign") return syntax === "python" ? `${statement.name} = ${value}` : `const ${statement.name} = ${value};`;
  return syntax === "python" ? value : `${value};`;
}

/** Converts a program to another syntax. Returns null when a line cannot be parsed. */
export function convertProgram(source: string, syntax: Syntax): string | null {
  const units = parseProgram(source);
  if (units.some((unit) => unit.kind === "error")) return null;
  const marker = syntax === "python" ? "#" : "//";
  return units.map((unit) => unit.kind === "comment" ? `${marker} ${unit.text}` : unit.kind === "statement" ? printStatement(unit.statement, syntax) : "").join("\n");
}
