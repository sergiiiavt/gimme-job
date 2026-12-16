"use client";

import Link from "next/link";
import { useState } from "react";
import captures from "../../../public/playwright-lab/captures/index.json";
import { SiteSidebar } from "../../site-navigation";
import styles from "./playwright-playground.module.css";

const path = "/playgrounds/playwright";
const scenes = [
  { id: "ready", en: "Ready", uk: "Готова", section: "action-matrix" },
  { id: "overlay", en: "Covered by an overlay", uk: "Перекрита оверлеєм", section: "pointer-events" },
  { id: "disabled", en: "Disabled", uk: "Вимкнена", section: "enabled" },
  { id: "hidden", en: "Hidden", uk: "Прихована", section: "visibility" },
] as const;
const actions = ["click", "hover"] as const;
const experiments = [
  { id: "actionability", en: "Click target", uk: "Ціль кліку", guide: "/learn/automation?topic=playwright-actionability&track=playwright" },
  { id: "locators", en: "Locator matches", uk: "Збіги локатора", guide: "/learn/automation?topic=playwright-ref-locators&track=playwright-reference" },
  { id: "assertions", en: "Reading and waiting", uk: "Читання й очікування", guide: "/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference" },
] as const;
type Experiment = typeof experiments[number];
type Language = "en" | "uk";
const labels = {
  en: {
    description: "Inspect the DOM and compare how a Playwright check behaves", language: "Language",
    experiments: "Experiments", guide: "Playwright reference →",
    state: "Button state", action: "Action in the recording", liveDom: "Try on the page", reset: "Reset",
    fixture: "Button fixture page", recording: "Recorded run", completed: "Action completed",
    noEvent: "The target received no event.", event: "Event on the target",
    log: "Playwright call log", trace: "Download trace", reference: "Read about this button state →",
  },
  uk: {
    description: "Досліджуйте DOM і порівнюйте, як працюють перевірки Playwright", language: "Мова",
    experiments: "Експерименти", guide: "Довідник Playwright →",
    state: "Стан кнопки", action: "Дія в записі", liveDom: "Спробуйте на сторінці", reset: "Скинути",
    fixture: "Сторінка зі станом кнопки", recording: "Запис прогону", completed: "Дію виконано",
    noEvent: "Кнопка не отримала події.", event: "Подія на кнопці",
    log: "Журнал Playwright", trace: "Завантажити трейс", reference: "Довідка про цей стан кнопки →",
  },
} as const;

function playgroundHref(scene: string, action: string, language: Language) {
  return `${path}?scene=${scene}&action=${action}&lang=${language}`;
}

function experimentHref(experiment: Experiment, language: Language, scene?: string, action?: string) {
  return experiment.id === "actionability"
    ? playgroundHref(scene ?? "ready", action ?? "click", language)
    : `${path}?demo=${experiment.id}&lang=${language}`;
}

export default function PlaywrightPlayground({ scene, action, demo, language }: Readonly<{
  scene?: string;
  action?: string;
  demo?: string;
  language: Language;
}>) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const experiment = experiments.find((item) => item.id === demo) ?? experiments[0];
  const copy = labels[language];

  return (
    <main className="kb-shell">
      <SiteSidebar
        activeExternalId="playwright-playground"
        activeSection={null}
        activeSubsection=""
        hideSecondary
        mobileOpen={mobileOpen}
        mode="public"
        onSelectSubsection={() => undefined}
        personalHref={path}
        secondaryItems={[]}
        secondaryTitle="Playwright Playground"
      />
      <section className="kb-main kb-main-compact-nav">
        <button className="kb-floating-menu" type="button" aria-expanded={mobileOpen} aria-label="Toggle navigation" onClick={() => setMobileOpen(!mobileOpen)}>☰</button>
        <div className={`kb-content ${styles.page}`} lang={language}>
          <header className={styles.header}>
            <div>
              <h1>Playwright Playground</h1>
              <p>{copy.description}</p>
            </div>
            <nav aria-label={copy.language} className={styles.switcher}>
              <Link aria-current={language === "en" ? "true" : undefined} href={experimentHref(experiment, "en", scene, action)} lang="en">EN</Link>
              <Link aria-current={language === "uk" ? "true" : undefined} href={experimentHref(experiment, "uk", scene, action)} lang="uk">UA</Link>
            </nav>
          </header>

          <div className={styles.toolbar}>
            <nav aria-label={copy.experiments} className={styles.switcher}>
              {experiments.map((item) => (
                <Link key={item.id} aria-current={item.id === experiment.id ? "true" : undefined} href={experimentHref(item, language)}>
                  {item[language]}
                </Link>
              ))}
            </nav>
            <Link href={`${experiment.guide}&lang=${language}`}>{copy.guide}</Link>
          </div>

          {experiment.id === "actionability" ? <ActionabilityLab scene={scene} action={action} language={language}/> : (
            <section className={styles.panel} aria-label={experiment[language]}>
              <iframe
                className={styles.experimentFrame}
                key={`${experiment.id}:${language}`}
                sandbox="allow-scripts"
                src={`/playwright-lab/mechanisms.html?demo=${experiment.id}&lang=${language}`}
                title={experiment[language]}
              />
            </section>
          )}
        </div>
      </section>
      {mobileOpen && <button aria-label="Close navigation" className="kb-backdrop" onClick={() => setMobileOpen(false)}/>}
    </main>
  );
}

function ActionabilityLab({ scene, action, language }: Readonly<{
  scene?: string;
  action?: string;
  language: Language;
}>) {
  const [reset, setReset] = useState(0);
  const selected = scenes.find((candidate) => candidate.id === scene) ?? scenes[0];
  const operation = action === "hover" ? "hover" : "click";
  const run = captures.runs.find((candidate) => candidate.scene === selected.id && candidate.action === operation);
  const copy = labels[language];
  const reference = `/learn/automation?topic=playwright-actionability&track=playwright&section=${selected.section}&lang=${language}`;

  return (
    <>
      <div className={styles.toolbar}>
        <nav aria-label={copy.state} className={styles.switcher}>
          {scenes.map((item) => (
            <Link key={item.id} aria-current={item.id === selected.id ? "true" : undefined} href={playgroundHref(item.id, operation, language)} scroll={false}>
              {item[language]}
            </Link>
          ))}
        </nav>
        <nav aria-label={copy.action} className={styles.switcher}>
          {actions.map((item) => (
            <Link key={item} aria-current={item === operation ? "true" : undefined} href={playgroundHref(selected.id, item, language)} scroll={false}>
              <code>{item}()</code>
            </Link>
          ))}
        </nav>
      </div>

      <div className={styles.workspace}>
        <section className={styles.panel} aria-labelledby="live-dom">
          <header className={styles.panelHeading}>
            <h2 id="live-dom">{copy.liveDom}</h2>
            <button type="button" onClick={() => setReset((count) => count + 1)}>{copy.reset}</button>
          </header>
          <iframe
            key={`${selected.id}:${language}:${reset}`}
            sandbox="allow-scripts"
            src={`/playwright-lab/actionability.html?scene=${selected.id}&lang=${language}&inspect=1`}
            title={copy.fixture}
          />
        </section>

        <section className={styles.panel} aria-labelledby="recorded-run">
          <header className={styles.panelHeading}>
            <h2 id="recorded-run">{copy.recording}</h2>
          </header>
          {run && <div className={styles.recording} aria-live="polite">
            <p className={styles.version}>Playwright {captures.version} · Chromium {captures.chromium} · {captures.recordedAt}</p>
            <pre className={styles.command}><code>await target.{operation}({"{"} timeout: 1200 {"}"});</code></pre>
            <p className={styles.outcome} data-timeout={Boolean(run.log)}>
              {run.log ? "TimeoutError" : copy.completed}
            </p>
            <p className={styles.event}>
              {run.event === "none" ? copy.noEvent : (
                <>{copy.event} <code>{run.event}</code></>
              )}
            </p>
            {run.log && <details className={styles.log} open>
              <summary>{copy.log}</summary>
              <pre><code>{run.log}</code></pre>
            </details>}
            <div className={styles.resources}>
              <a href={`/playwright-lab/captures/${selected.id}-${operation}.zip`} download>{copy.trace}</a>
              <a href="https://trace.playwright.dev/" target="_blank" rel="noreferrer">Trace Viewer ↗</a>
            </div>
          </div>}
        </section>
      </div>
      <p className={styles.reference}>
        <Link href={reference}>{copy.reference}</Link>
      </p>
    </>
  );
}
