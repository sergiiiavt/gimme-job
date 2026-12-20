"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import captures from "../../../../public/playwright-lab/captures/index.json";
import type { LabLanguage } from "../lab/store-fixture";
import type { Syntax } from "../lab/syntax";
import styles from "../playwright-playground.module.css";
import { CodeEditor } from "./code-editor";
import { UI_COPY } from "./copy";

export const ACTIONABILITY_SCENES = [
  { id: "ready", section: "action-matrix" },
  { id: "overlay", section: "pointer-events" },
  { id: "disabled", section: "enabled" },
  { id: "hidden", section: "visibility" },
] as const;
export const ACTIONABILITY_ACTIONS = ["click", "hover"] as const;

export type ActionabilityScene = (typeof ACTIONABILITY_SCENES)[number]["id"];
export type ActionabilityAction = (typeof ACTIONABILITY_ACTIONS)[number];

function SyntaxSwitch({ syntax, language, onSyntaxChange }: Readonly<{ syntax: Syntax; language: LabLanguage; onSyntaxChange: (syntax: Syntax) => void }>) {
  return (
    <div className={styles.segmented} role="group" aria-label={UI_COPY[language].syntax}>
      {(["python", "ts"] as const).map((option) => (
        <button key={option} type="button" aria-pressed={syntax === option} onClick={() => onSyntaxChange(option)}>
          {option === "python" ? "Python" : "TypeScript"}
        </button>
      ))}
    </div>
  );
}

export function ActionabilityWorkspace({ scene, action, language, syntax, onSyntaxChange, intro, sceneHref }: Readonly<{
  scene: ActionabilityScene;
  action: ActionabilityAction;
  language: LabLanguage;
  syntax: Syntax;
  onSyntaxChange: (syntax: Syntax) => void;
  intro: ReactNode;
  sceneHref: (scene: ActionabilityScene, action: ActionabilityAction) => string;
}>) {
  const copy = UI_COPY[language].actionability;
  const ui = UI_COPY[language];
  const [reset, setReset] = useState(0);
  const selected = ACTIONABILITY_SCENES.find((candidate) => candidate.id === scene) ?? ACTIONABILITY_SCENES[0];
  const run = captures.runs.find((candidate) => candidate.scene === selected.id && candidate.action === action);
  const code = syntax === "python"
    ? `target = page.get_by_test_id("target")\ntarget.${action}(timeout=1200)`
    : `const target = page.getByTestId('target');\nawait target.${action}({ timeout: 1200 });`;

  return (
    <div className={styles.workspace}>
      <section className={`${styles.pane} ${styles.topicPane}`} aria-label={ui.topicPane}>
        {intro}
        <nav aria-label={copy.state} className={styles.choiceGroup}>
          <h3>{copy.state}</h3>
          {ACTIONABILITY_SCENES.map((item) => (
            <Link key={item.id} aria-current={item.id === selected.id ? "true" : undefined} href={sceneHref(item.id, action)} scroll={false}>
              {copy.scenes[item.id]}
            </Link>
          ))}
        </nav>
        <nav aria-label={copy.action} className={styles.choiceGroup}>
          <h3>{copy.action}</h3>
          {ACTIONABILITY_ACTIONS.map((item) => (
            <Link key={item} aria-current={item === action ? "true" : undefined} href={sceneHref(selected.id, item)} scroll={false}>
              <code>{item}()</code>
            </Link>
          ))}
        </nav>
        <p className={styles.readMore}>
          <Link href={`/learn/automation?topic=playwright-actionability&track=playwright&section=${selected.section}&lang=${language}`}>{copy.reference}</Link>
        </p>
      </section>

      <section className={`${styles.pane} ${styles.codePane}`} aria-labelledby="recorded-run">
        <header className={styles.paneHeading}>
          <h2 id="recorded-run">{copy.recording}</h2>
          <SyntaxSwitch syntax={syntax} language={language} onSyntaxChange={onSyntaxChange}/>
        </header>
        <CodeEditor value={code} syntax={syntax} label={ui.editorLabel} readOnly/>
        {run && <div className={styles.results} aria-live="polite">
          <p className={styles.muted}>Playwright {captures.version} · Chromium {captures.chromium} · {captures.recordedAt}</p>
          <p className={styles.outcome} data-timeout={Boolean(run.log)}>
            {run.log ? "TimeoutError" : copy.completed}
          </p>
          <p className={styles.muted}>
            {run.event === "none" ? copy.noEvent : (
              <>{copy.event} <code>{run.event}</code></>
            )}
          </p>
          {run.log && <details className={styles.log} open>
            <summary>{copy.log}</summary>
            <pre className={styles.errorLog}><code>{run.log}</code></pre>
          </details>}
          <div className={styles.resources}>
            <a href={`/playwright-lab/captures/${selected.id}-${action}.zip`} download>{copy.trace}</a>
            <a href="https://trace.playwright.dev/" target="_blank" rel="noreferrer">Trace Viewer ↗</a>
          </div>
        </div>}
      </section>

      <section className={`${styles.pane} ${styles.pagePane}`} aria-labelledby="live-dom">
        <header className={styles.paneHeading}>
          <h2 id="live-dom">{copy.liveDom}</h2>
          <div className={styles.pageTools}>
            <button type="button" onClick={() => setReset((count) => count + 1)}>{copy.reset}</button>
          </div>
        </header>
        <div className={styles.framePanel}>
          <iframe
            key={`${selected.id}:${language}:${reset}`}
            sandbox="allow-scripts"
            src={`/playwright-lab/actionability.html?scene=${selected.id}&lang=${language}&inspect=1`}
            title={copy.fixture}
          />
        </div>
      </section>
    </div>
  );
}

export function WaitingWorkspace({ language, syntax, onSyntaxChange, intro, reference }: Readonly<{
  language: LabLanguage;
  syntax: Syntax;
  onSyntaxChange: (syntax: Syntax) => void;
  intro: ReactNode;
  reference: string;
}>) {
  const ui = UI_COPY[language];
  const code = syntax === "python"
    ? [
      "status = page.get_by_test_id(\"payment-status\")",
      "",
      "# Alternative 1: read and compare once",
      "print(status.text_content() == \"Paid\")",
      "",
      "# Alternative 2: retry until the text matches or 1.5 s pass",
      "expect(status).to_have_text(\"Paid\", timeout=1500)",
    ].join("\n")
    : [
      "const status = page.getByTestId('payment-status');",
      "",
      "// Alternative 1: read and compare once",
      "console.log((await status.textContent()) === 'Paid');",
      "",
      "// Alternative 2: retry until the text matches or 1.5 s pass",
      "await expect(status).toHaveText('Paid', { timeout: 1500 });",
    ].join("\n");

  return (
    <div className={styles.workspace}>
      <section className={`${styles.pane} ${styles.topicPane}`} aria-label={ui.topicPane}>
        {intro}
        <p className={styles.readMore}><Link href={`${reference}&lang=${language}`}>{ui.readMore}</Link></p>
      </section>
      <section className={`${styles.pane} ${styles.codePane}`} aria-label={ui.codePane}>
        <header className={styles.paneHeading}>
          <h2>{ui.codePane}</h2>
          <SyntaxSwitch syntax={syntax} language={language} onSyntaxChange={onSyntaxChange}/>
        </header>
        <CodeEditor value={code} syntax={syntax} label={ui.editorLabel} readOnly/>
        <div className={styles.results}><p className={styles.muted}>{ui.waiting.codeNote}</p></div>
      </section>
      <section className={`${styles.pane} ${styles.pagePane}`} aria-label={ui.pagePane}>
        <header className={styles.paneHeading}><h2>{ui.pagePane}</h2></header>
        <div className={styles.framePanel}>
          <iframe
            key={language}
            sandbox="allow-scripts"
            src={`/playwright-lab/mechanisms.html?demo=assertions&lang=${language}`}
            title={ui.waiting.fixture}
          />
        </div>
      </section>
    </div>
  );
}
