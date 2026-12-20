"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ariaTree, type AriaLine } from "../lab/aria-tree";
import { accessibleName, ariaRole, isOverlay, previewElement } from "../lab/dom";
import { isReadOnlyProgram, runProgram, suggestLocator, type StatementResult } from "../lab/engine";
import { installStoreBehaviour, storeFixtureHtml, storeStrings, type LabLanguage } from "../lab/store-fixture";
import { convertProgram, printChain, printStatement, type Syntax } from "../lab/syntax";
import type { Example, Topic } from "../lab/topics";
import styles from "../playwright-playground.module.css";
import { CodeEditor } from "./code-editor";
import { UI_COPY } from "./copy";
import { drawHighlights, type Highlight } from "./frame-overlay";
import { InlineText } from "./inline-text";

function setCursor(doc: Document, cursor: string) {
  doc.documentElement.style.cursor = cursor;
}

export function inSyntax(python: string, syntax: Syntax) {
  if (syntax === "python") return python;
  return convertProgram(python, "ts") ?? python;
}

function elementLabel(element: Element) {
  const role = ariaRole(element);
  const name = accessibleName(element);
  if (role && role !== "generic" && role !== "presentation" && role !== "none") return `${role}${name ? ` "${name.length > 36 ? `${name.slice(0, 35)}…` : name}"` : ""}`;
  return previewElement(element);
}

function scrollFrameTo(element: Element) {
  const win = element.ownerDocument.defaultView;
  if (!win) return;
  const rect = element.getBoundingClientRect();
  if (rect.top >= 0 && rect.bottom <= win.innerHeight) return;
  win.scrollTo({ top: Math.max(0, win.scrollY + rect.top - win.innerHeight / 3), behavior: "smooth" });
}

function activeResultIndex(results: readonly StatementResult[], caret: number | null) {
  if (!results.length) return -1;
  if (caret === null) return results.length - 1;
  const containing = results.findIndex((result) => caret >= result.start && caret <= result.end);
  if (containing >= 0) return containing;
  let before = -1;
  results.forEach((result, index) => {
    if (result.start <= caret) before = index;
  });
  return before >= 0 ? before : 0;
}

function lineOf(source: string, offset: number) {
  return source.slice(0, offset).split("\n").length;
}

function rememberExample(index: number) {
  const url = new URL(globalThis.location.href);
  if (index > 0) url.searchParams.set("example", String(index + 1));
  else url.searchParams.delete("example");
  globalThis.history.replaceState(globalThis.history.state, "", url);
}

export function LocatorWorkspace({ topic, language, syntax, onSyntaxChange, intro, initialExample, onExampleChange }: Readonly<{
  topic: Topic;
  language: LabLanguage;
  syntax: Syntax;
  onSyntaxChange: (syntax: Syntax) => void;
  intro: ReactNode;
  initialExample: number;
  onExampleChange: (index: number) => void;
}>) {
  const copy = UI_COPY[language];
  const strings = storeStrings(language);
  const exampleCode = useCallback((example: Example | undefined) => inSyntax(example?.code(strings) ?? "", syntax), [strings, syntax]);
  const topicKey = `${topic.id}:${language}:${initialExample}`;
  const startIndex = Math.min(Math.max(initialExample, 0), Math.max(topic.examples.length - 1, 0));

  const [shownKey, setShownKey] = useState(topicKey);
  const [shownSyntax, setShownSyntax] = useState(syntax);
  const [exampleIndex, setExampleIndex] = useState(startIndex);
  const [code, setCode] = useState(() => exampleCode(topic.examples[startIndex]));
  const [caret, setCaret] = useState<number | null>(null);
  const [activeOverride, setActiveOverride] = useState<number | null>(null);
  const [results, setResults] = useState<StatementResult[]>([]);
  const [notice, setNotice] = useState("");
  const [runRequest, setRunRequest] = useState(0);
  const [frameDoc, setFrameDoc] = useState<Document | null>(null);
  const [tab, setTab] = useState<"page" | "tree">("page");
  const [pickMode, setPickMode] = useState(false);
  const [pickElement, setPickElement] = useState<Element | null>(null);
  const [focusElement, setFocusElement] = useState<Element | null>(null);
  const [redraw, setRedraw] = useState(0);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const storeRef = useRef<{ reset(): void } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const html = useMemo(() => storeFixtureHtml(language), [language]);

  // Keep deep links and the stored syntax preference consistent after hydration.
  if (shownKey !== topicKey) {
    setShownKey(topicKey);
    setShownSyntax(syntax);
    setExampleIndex(startIndex);
    setCode(exampleCode(topic.examples[startIndex]));
    setCaret(null);
    setActiveOverride(null);
    setPickMode(false);
  } else if (shownSyntax !== syntax) {
    setShownSyntax(syntax);
    setCode(convertProgram(code, syntax) ?? exampleCode(topic.examples[exampleIndex]));
  }

  const selectedCode = exampleCode(topic.examples[exampleIndex]);

  const loadExample = (index: number) => {
    setExampleIndex(index);
    setCode(exampleCode(topic.examples[index]));
    setCaret(null);
    setActiveOverride(null);
    rememberExample(index);
    onExampleChange(index);
  };

  const updateCode = (next: string) => {
    setCode(next);
    setActiveOverride(null);
  };

  const changeSyntax = (next: Syntax) => {
    if (next === syntax) return;
    const converted = convertProgram(code, next);
    if (converted === null) {
      setNotice(copy.conversionError);
      return;
    }
    setShownSyntax(next);
    setCode(converted);
    setCaret(null);
    onSyntaxChange(next);
  };

  const runPreview = useCallback((doc: Document, source: string, mode: Syntax) => {
    setNotice("");
    setActiveOverride(null);
    setFocusElement(null);
    try {
      setResults(runProgram(doc, source, mode));
    } catch {
      setResults([]);
      setNotice(copy.previewError);
    }
  }, [copy.previewError]);

  const resetPage = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    storeRef.current?.reset();
    setResults([]);
    setActiveOverride(null);
    setFocusElement(null);
    setPickMode(false);
    setNotice(copy.pageReset);
    setRedraw((value) => value + 1);
  };

  // Attach to the practice page once its document is ready.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const attach = () => {
      const win = frame.contentWindow;
      const doc = frame.contentDocument;
      if (!win || !doc?.body?.querySelector("main")) return;
      storeRef.current = installStoreBehaviour(win, language);
      setFrameDoc(doc);
    };
    attach();
    frame.addEventListener("load", attach);
    return () => frame.removeEventListener("load", attach);
  }, [language, html]);

  // Run the code on a fresh page whenever it changes.
  useEffect(() => {
    if (!frameDoc || !storeRef.current) return;
    const store = storeRef.current;
    setResults([]);
    setNotice("");
    const timer = setTimeout(() => {
      store.reset();
      runPreview(frameDoc, code, syntax);
    }, 200);
    timerRef.current = timer;
    return () => clearTimeout(timer);
  }, [frameDoc, code, syntax, runRequest, runPreview]);

  const activeIndex = activeOverride ?? activeResultIndex(results, caret);
  const active = results[activeIndex];

  // Keep highlights in step with the page: redraw on resize and after manual interaction.
  useEffect(() => {
    if (!frameDoc) return;
    const win = frameDoc.defaultView;
    const bump = () => setTimeout(() => setRedraw((value) => value + 1), 0);
    const manual = (event: Event) => {
      bump();
      if (!event.isTrusted) return;
      // A manual interaction must never replay actions as a side effect.
      setTimeout(() => {
        if (isReadOnlyProgram(code)) runPreview(frameDoc, code, syntax);
        else {
          setResults([]);
          setActiveOverride(null);
          setNotice(copy.pageChanged);
        }
      }, 0);
    };
    win?.addEventListener("resize", bump);
    frameDoc.addEventListener("click", manual);
    frameDoc.addEventListener("input", manual);
    frameDoc.addEventListener("change", manual);
    return () => {
      win?.removeEventListener("resize", bump);
      frameDoc.removeEventListener("click", manual);
      frameDoc.removeEventListener("input", manual);
      frameDoc.removeEventListener("change", manual);
    };
  }, [frameDoc, code, syntax, runPreview, copy.pageChanged]);

  useEffect(() => {
    if (!frameDoc) return;
    const highlights: Highlight[] = [];
    const elements = active?.elements ?? [];
    elements.forEach((element, index) => highlights.push({ element, kind: "match", label: elements.length > 1 ? String(index + 1) : undefined }));
    if (focusElement) highlights.push({ element: focusElement, kind: "focus" });
    let tooltip: { element: Element; text: string } | undefined;
    if (pickMode && pickElement) {
      highlights.push({ element: pickElement, kind: "pick" });
      const chain = suggestLocator(frameDoc, pickElement, syntax);
      if (chain) tooltip = { element: pickElement, text: printChain(chain, syntax) };
    }
    drawHighlights(frameDoc, highlights, tooltip);
  }, [frameDoc, results, active, focusElement, pickMode, pickElement, syntax, redraw, tab]);

  // Bring the first match into view when the selection changes.
  const firstElement = active?.elements[0];
  useEffect(() => {
    if (firstElement) scrollFrameTo(firstElement);
  }, [firstElement]);

  const addLocatorFor = useCallback((element: Element) => {
    if (!frameDoc) return;
    const chain = suggestLocator(frameDoc, element, syntax);
    if (!chain) return;
    const line = printStatement({ kind: "expr", value: chain }, syntax);
    const base = code.trimEnd();
    const next = base ? `${base}\n${line}` : line;
    setCode(next);
    setCaret(next.length);
    setActiveOverride(null);
  }, [frameDoc, syntax, code]);

  // Pick mode: hover shows the suggested locator, a click adds it to the editor.
  useEffect(() => {
    if (!pickMode || !frameDoc) return;
    const move = (event: Event) => {
      const target = event.target as Element | null;
      if (target && target.nodeType === 1 && !isOverlay(target) && target !== frameDoc.body && target !== frameDoc.documentElement) {
        setPickElement((current) => current === target ? current : target);
      }
    };
    const click = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      const target = event.target as Element | null;
      if (target && target.nodeType === 1 && !isOverlay(target)) addLocatorFor(target);
      setPickMode(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickMode(false);
    };
    setCursor(frameDoc, "crosshair");
    frameDoc.addEventListener("mousemove", move, true);
    frameDoc.addEventListener("click", click, true);
    frameDoc.addEventListener("keydown", key, true);
    document.addEventListener("keydown", key);
    return () => {
      setCursor(frameDoc, "");
      frameDoc.removeEventListener("mousemove", move, true);
      frameDoc.removeEventListener("click", click, true);
      frameDoc.removeEventListener("keydown", key, true);
      document.removeEventListener("keydown", key);
      setPickElement(null);
    };
  }, [pickMode, frameDoc, addLocatorFor]);

  // The tree is read from the live page, so it also depends on the latest run and redraw tick.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const treeLines: AriaLine[] = useMemo(() => tab === "tree" && frameDoc ? ariaTree(frameDoc) : [], [tab, frameDoc, results, redraw]);

  const errorRanges = results.filter((result) => result.outcome.kind === "error").map(({ start, end }) => ({ start, end }));
  const hasTimeout = results.some((result) => result.outcome.kind === "error" && result.outcome.errorKind === "timeout");
  const activeElements = new Set(active?.elements ?? []);

  return (
    <div className={styles.workspace}>
      <section className={`${styles.pane} ${styles.topicPane}`} aria-label={copy.topicPane}>
        {intro}
        {topic.examples.length > 0 && (
          <div className={styles.examples}>
            <h3>{copy.examples}</h3>
            <p className={styles.muted}>{copy.examplesHint}</p>
            <ol>
              {topic.examples.map((example, index) => (
                <li key={index}>
                  <button type="button" aria-pressed={index === exampleIndex} onClick={() => loadExample(index)}>
                    <code>{exampleCode(example)}</code>
                    <span className={styles.exampleNote}>
                      <ExpectedBadge example={example} language={language}/>
                      <InlineText text={example.note[language]}/>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
        <p className={styles.readMore}><Link href={`${topic.reference}&lang=${language}`}>{copy.readMore}</Link></p>
      </section>

      <section className={`${styles.pane} ${styles.codePane}`} aria-label={copy.codePane}>
        <header className={styles.paneHeading}>
          <h2>{copy.codePane}</h2>
          <div className={styles.segmented} role="group" aria-label={copy.syntax}>
            {(["python", "ts"] as const).map((option) => (
              <button key={option} type="button" aria-pressed={syntax === option} onClick={() => changeSyntax(option)}>
                {option === "python" ? "Python" : "TypeScript"}
              </button>
            ))}
          </div>
          <button type="button" className={styles.ghostButton} onClick={() => loadExample(exampleIndex)} disabled={code === selectedCode}>{copy.resetCode}</button>
          <button type="button" className={styles.runButton} onClick={() => setRunRequest((value) => value + 1)} title={copy.runShortcut}>▶ {copy.run}</button>
        </header>
        <CodeEditor
          value={code}
          syntax={syntax}
          label={copy.editorLabel}
          activeRange={active ? { start: active.start, end: active.end } : undefined}
          errorRanges={errorRanges}
          onChange={updateCode}
          onCaret={(offset) => {
            setCaret(offset);
            setActiveOverride(null);
          }}
          onRun={() => setRunRequest((value) => value + 1)}
        />
        <div className={styles.results} aria-live="polite">
          <h3>{copy.results}</h3>
          <p className={styles.muted}>{copy.previewNote}</p>
          {notice && <p className={styles.note}>{notice}</p>}
          {!results.length && !notice && <p className={styles.muted}>{copy.noResults}</p>}
          <ol>
            {results.map((result, index) => (
              <li key={`${result.start}:${index}`} data-active={index === activeIndex ? "true" : undefined}>
                <button type="button" className={styles.resultRow} onClick={() => setActiveOverride(index)} aria-pressed={index === activeIndex}>
                  <span className={styles.lineNumber}>{copy.line(lineOf(code, result.start))}</span>
                  <OutcomeBadge result={result} language={language}/>
                  <code className={styles.resultCode}>{code.slice(result.start, result.end).replace(/\s+/g, " ")}</code>
                </button>
                {index === activeIndex && <ResultDetails result={result} language={language} onFocus={setFocusElement}/>}
              </li>
            ))}
          </ol>
          {hasTimeout && <p className={styles.note}>{copy.timeoutNote}</p>}
        </div>
      </section>

      <section className={`${styles.pane} ${styles.pagePane}`} aria-label={copy.pagePane}>
        <header className={styles.paneHeading}>
          <div className={styles.tabs} role="tablist" aria-label={copy.pageTabs}>
            <button type="button" role="tab" id="lab-tab-page" aria-controls="lab-panel-page" aria-selected={tab === "page"} onClick={() => setTab("page")}>{copy.pageTab}</button>
            <button type="button" role="tab" id="lab-tab-tree" aria-controls="lab-panel-tree" aria-selected={tab === "tree"} onClick={() => setTab("tree")}>{copy.treeTab}</button>
          </div>
          <div className={styles.pageTools}>
            <button type="button" aria-pressed={pickMode} onClick={() => {
              setTab("page");
              setPickMode(!pickMode);
            }}>⌖ {pickMode ? copy.picking : copy.pick}</button>
            <button type="button" onClick={resetPage}>{copy.resetPage}</button>
          </div>
        </header>
        <div id="lab-panel-page" role="tabpanel" aria-labelledby="lab-tab-page" className={styles.framePanel} hidden={tab !== "page"}>
          <iframe ref={frameRef} key={language} srcDoc={html} title={copy.frameTitle}/>
        </div>
        <div id="lab-panel-tree" role="tabpanel" aria-labelledby="lab-tab-tree" className={styles.treePanel} hidden={tab !== "tree"}>
          <p className={styles.muted}>{copy.treeHint}</p>
          <ul>
            {treeLines.map((line, index) => (
              <li key={index} style={{ paddingLeft: `${line.depth * 14}px` }} data-match={line.element && activeElements.has(line.element) ? "true" : undefined}>
                {line.element
                  ? <button type="button" onClick={() => addLocatorFor(line.element!)}>{line.text}</button>
                  : <span>{line.text}</span>}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function ExpectedBadge({ example, language }: Readonly<{ example: Example; language: LabLanguage }>) {
  const copy = UI_COPY[language];
  if (example.error) return <span className={styles.badge} data-tone="error">{copy.errorKinds[example.error]}</span>;
  if (example.matches === undefined) return null;
  const tone = example.matches === 0 ? "warn" : example.matches === 1 ? "ok" : "info";
  return <span className={styles.badge} data-tone={tone}>{copy.matches(example.matches)}</span>;
}

function OutcomeBadge({ result, language }: Readonly<{ result: StatementResult; language: LabLanguage }>) {
  const copy = UI_COPY[language];
  const { outcome } = result;
  if (outcome.kind === "error") return <span className={styles.badge} data-tone="error">{copy.errorKinds[outcome.errorKind]}</span>;
  if (outcome.kind === "locator") return <span className={styles.badge} data-tone={outcome.count === 0 ? "warn" : outcome.count === 1 ? "ok" : "info"}>{copy.matches(outcome.count)}</span>;
  return <span className={styles.badge} data-tone="ok">✓</span>;
}

function ResultDetails({ result, language, onFocus }: Readonly<{ result: StatementResult; language: LabLanguage; onFocus: (element: Element | null) => void }>) {
  const copy = UI_COPY[language];
  const { outcome, elements } = result;
  return (
    <div className={styles.resultDetails}>
      {outcome.kind === "error" && <pre className={styles.errorLog}><code>{outcome.message}</code></pre>}
      {(outcome.kind === "action" || outcome.kind === "assertion") && <pre className={styles.okLog}><code>{outcome.message}</code></pre>}
      {elements.length > 0 && (
        <>
          <p className={styles.muted}>{copy.elementsHeading} · {copy.elementHint}</p>
          <ol className={styles.elementList}>
            {elements.slice(0, 30).map((element, index) => (
              <li key={index}>
                <button
                  type="button"
                  onMouseEnter={() => onFocus(element)}
                  onMouseLeave={() => onFocus(null)}
                  onFocus={() => onFocus(element)}
                  onBlur={() => onFocus(null)}
                  onClick={() => scrollFrameTo(element)}
                >
                  <span>{index + 1}</span><code>{elementLabel(element)}</code>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
