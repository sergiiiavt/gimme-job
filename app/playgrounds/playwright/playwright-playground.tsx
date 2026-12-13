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
type Language = "en" | "uk";

function playgroundHref(scene: string, action: string, language: Language) {
  return `${path}?scene=${scene}&action=${action}&lang=${language}`;
}

export default function PlaywrightPlayground({ scene, action, language }: Readonly<{
  scene?: string;
  action?: string;
  language: Language;
}>) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [reset, setReset] = useState(0);
  const selected = scenes.find((candidate) => candidate.id === scene) ?? scenes[0];
  const operation = action === "hover" ? "hover" : "click";
  const run = captures.runs.find((candidate) => candidate.scene === selected.id && candidate.action === operation);
  const uk = language === "uk";
  const reference = `/learn/playwright?topic=actionability&section=${selected.section}&lang=${language}`;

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
              <p>{uk ? "Перевірки перед дією на одній кнопці" : "Actionability checks on a single button"}</p>
            </div>
            <nav aria-label={uk ? "Мова" : "Language"} className={styles.switcher}>
              <Link aria-current={!uk ? "true" : undefined} href={playgroundHref(selected.id, operation, "en")} lang="en">EN</Link>
              <Link aria-current={uk ? "true" : undefined} href={playgroundHref(selected.id, operation, "uk")} lang="uk">UA</Link>
            </nav>
          </header>

          <div className={styles.toolbar}>
            <nav aria-label={uk ? "Стан кнопки" : "Button state"} className={styles.switcher}>
              {scenes.map((item) => (
                <Link key={item.id} aria-current={item.id === selected.id ? "true" : undefined} href={playgroundHref(item.id, operation, language)} scroll={false}>
                  {item[language]}
                </Link>
              ))}
            </nav>
            <nav aria-label={uk ? "Дія Playwright" : "Playwright action"} className={styles.switcher}>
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
                <h2 id="live-dom">{uk ? "Живий DOM" : "Live DOM"}</h2>
                <button type="button" onClick={() => setReset((count) => count + 1)}>{uk ? "Скинути" : "Reset"}</button>
              </header>
              <iframe
                key={`${selected.id}:${language}:${reset}`}
                sandbox="allow-scripts"
                src={`/playwright-lab/actionability.html?scene=${selected.id}&lang=${language}`}
                title={uk ? "Сторінка зі станом кнопки" : "Button fixture page"}
              />
            </section>

            <section className={styles.panel} aria-labelledby="recorded-run">
              <header className={styles.panelHeading}>
                <h2 id="recorded-run">{uk ? "Запис прогону" : "Recorded run"}</h2>
              </header>
              {run && <div className={styles.recording} aria-live="polite">
                <p className={styles.version}>Playwright {captures.version} · Chromium {captures.chromium} · {captures.recordedAt}</p>
                <pre className={styles.command}><code>await target.{operation}({"{"} timeout: 1200 {"}"});</code></pre>
                <p className={styles.outcome} data-timeout={Boolean(run.log)}>
                  {run.log ? "TimeoutError" : uk ? "Дію виконано" : "Action completed"}
                </p>
                <p className={styles.event}>
                  {run.event === "none" ? (uk ? "Кнопка не отримала події." : "The target received no event.") : (
                    <>{uk ? "Подія на кнопці" : "Event on the target"} <code>{run.event}</code></>
                  )}
                </p>
                {run.log && <details className={styles.log} open>
                  <summary>{uk ? "Журнал Playwright" : "Playwright call log"}</summary>
                  <pre tabIndex={0}><code>{run.log}</code></pre>
                </details>}
                <div className={styles.resources}>
                  <a href={`/playwright-lab/captures/${selected.id}-${operation}.zip`} download>{uk ? "Завантажити трасу" : "Download trace"}</a>
                  <a href="https://trace.playwright.dev/" target="_blank" rel="noreferrer">Trace Viewer ↗</a>
                </div>
              </div>}
            </section>
          </div>
          <p className={styles.reference}>
            <Link href={reference}>{uk ? "Довідка про цей стан кнопки →" : "Read about this button state →"}</Link>
          </p>
        </div>
      </section>
      {mobileOpen && <button aria-label="Close navigation" className="kb-backdrop" onClick={() => setMobileOpen(false)}/>}
    </main>
  );
}
