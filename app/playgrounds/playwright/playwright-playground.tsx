"use client";

import Link from "next/link";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { SiteSidebar } from "../../site-navigation";
import type { LabLanguage } from "./lab/store-fixture";
import type { Syntax } from "./lab/syntax";
import { DEFAULT_TOPIC, findTopic, matchesTopic, TOPIC_GROUPS, TOPICS, type Topic, type TopicGroup } from "./lab/topics";
import {
  ACTIONABILITY_ACTIONS, ACTIONABILITY_SCENES, ActionabilityWorkspace, WaitingWorkspace,
  type ActionabilityAction, type ActionabilityScene,
} from "./lab-ui/behaviour-workspaces";
import { UI_COPY } from "./lab-ui/copy";
import { InlineText } from "./lab-ui/inline-text";
import { readSyntaxPreference, rememberSyntax, subscribeSyntax } from "./lab-ui/lab-storage";
import { LocatorWorkspace } from "./lab-ui/locator-workspace";
import styles from "./playwright-playground.module.css";

const path = "/playgrounds/playwright";

export function topicHref(topicId: string, language: LabLanguage, syntax: Syntax, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({ topic: topicId, ...extra, lang: language });
  if (syntax === "ts") params.set("syntax", "ts");
  return `${path}?${params.toString()}`;
}

export default function PlaywrightPlayground({ topicId, example, scene, action, language, syntax: initialSyntax }: Readonly<{
  topicId: string;
  example?: number;
  scene?: string;
  action?: string;
  language: LabLanguage;
  syntax?: Syntax;
}>) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chosenSyntax, setChosenSyntax] = useState<Syntax | undefined>(initialSyntax);
  const storedSyntax = useSyncExternalStore(subscribeSyntax, readSyntaxPreference, () => null);
  const syntax = chosenSyntax ?? storedSyntax ?? "python";
  const copy = UI_COPY[language];
  const topic = findTopic(topicId) ?? DEFAULT_TOPIC;
  const [selectedExample, setSelectedExample] = useState<{ topic: string; index: number }>();

  const changeSyntax = useCallback((next: Syntax) => {
    setChosenSyntax(next);
    rememberSyntax(next);
    const url = new URL(globalThis.location.href);
    if (next === "ts") url.searchParams.set("syntax", "ts");
    else url.searchParams.delete("syntax");
    globalThis.history.replaceState(globalThis.history.state, "", url);
  }, []);

  const orderedTopics = (Object.keys(TOPIC_GROUPS) as TopicGroup[]).flatMap((group) => TOPICS.filter((entry) => entry.group === group));
  const index = orderedTopics.indexOf(topic);
  const href = (target: Topic) => topicHref(target.id, language, syntax);
  const currentScene = (ACTIONABILITY_SCENES.find((item) => item.id === scene)?.id ?? "ready") as ActionabilityScene;
  const currentAction = (ACTIONABILITY_ACTIONS.find((item) => item === action) ?? "click") as ActionabilityAction;
  const learningPath = topic.kind === "actionability"
    ? `/learn/automation?topic=playwright-actionability&track=playwright&section=${ACTIONABILITY_SCENES.find((item) => item.id === currentScene)?.section ?? "action-matrix"}`
    : topic.learningPath;
  const languageHref = (target: LabLanguage) => topic.kind === "actionability"
    ? topicHref(topic.id, target, syntax, { scene: currentScene, action: currentAction })
    : topicHref(topic.id, target, syntax, { example: String(selectedExample?.topic === topic.id ? selectedExample.index + 1 : example ?? 1) });

  const intro = (
    <>
      <TopicNav current={topic} language={language} href={href} previous={orderedTopics[index - 1]} next={orderedTopics[index + 1]}/>
      <p className={styles.groupLabel}>{TOPIC_GROUPS[topic.group][language]}</p>
      <h2 className={styles.topicTitle}>{topic.title[language]}</h2>
      {topic.answer.map((paragraph) => <p key={paragraph.en} className={styles.topicText}><InlineText text={paragraph[language]}/></p>)}
      <nav className={styles.topicLinks} aria-label={copy.relatedMaterial}>
        <Link href={`${learningPath}&lang=${language}`}>{copy.learningPath}</Link>
        <Link href={`${topic.technicalReference}&lang=${language}`}>{copy.technicalReference}</Link>
      </nav>
    </>
  );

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
              <p>{copy.description} <Link href={`/learn/automation?topic=playwright-ref-index&track=playwright-reference&lang=${language}`}>{language === "uk" ? "Повна довідка Playwright →" : "Full Playwright reference →"}</Link></p>
            </div>
            <nav aria-label={copy.language} className={styles.switcher}>
              <Link aria-current={language === "en" ? "true" : undefined} href={languageHref("en")} lang="en" scroll={false}>EN</Link>
              <Link aria-current={language === "uk" ? "true" : undefined} href={languageHref("uk")} lang="uk" scroll={false}>UA</Link>
            </nav>
          </header>

          {topic.kind === "locator" && (
            <LocatorWorkspace
              topic={topic}
              language={language}
              syntax={syntax}
              onSyntaxChange={changeSyntax}
              intro={intro}
              initialExample={(example ?? 1) - 1}
              onExampleChange={(exampleIndex) => setSelectedExample({ topic: topic.id, index: exampleIndex })}
            />
          )}
          {topic.kind === "actionability" && (
            <ActionabilityWorkspace
              scene={currentScene}
              action={currentAction}
              language={language}
              syntax={syntax}
              onSyntaxChange={changeSyntax}
              intro={intro}
              sceneHref={(targetScene, targetAction) => topicHref(topic.id, language, syntax, { scene: targetScene, action: targetAction })}
            />
          )}
          {topic.kind === "waiting" && (
            <WaitingWorkspace language={language} syntax={syntax} onSyntaxChange={changeSyntax} intro={intro}/>
          )}
        </div>
      </section>
      {mobileOpen && <button aria-label="Close navigation" className="kb-backdrop" onClick={() => setMobileOpen(false)}/>}
    </main>
  );
}

function TopicNav({ current, language, href, previous, next }: Readonly<{
  current: Topic;
  language: LabLanguage;
  href: (topic: Topic) => string;
  previous?: Topic;
  next?: Topic;
}>) {
  const copy = UI_COPY[language];
  const menu = useRef<HTMLDetailsElement>(null);
  const [filter, setFilter] = useState("");
  const groups = (Object.keys(TOPIC_GROUPS) as TopicGroup[])
    .map((group) => ({ group, topics: TOPICS.filter((topic) => topic.group === group && matchesTopic(topic, filter)) }))
    .filter((entry) => entry.topics.length > 0);
  const close = () => {
    menu.current?.removeAttribute("open");
    setFilter("");
  };
  return (
    <div className={styles.topicNav}>
      {previous
        ? <Link className={styles.stepLink} href={href(previous)} aria-label={copy.previous} title={previous.title[language]} scroll={false}>←</Link>
        : <span className={styles.stepLink} aria-hidden="true">←</span>}
      <details className={styles.topicMenu} ref={menu}>
        <summary>{copy.allTopics}</summary>
        <div className={styles.topicMenuPanel}>
          <input
            className={styles.topicFilter}
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={copy.filterTopics}
            aria-label={copy.filterTopics}
          />
          <nav aria-label={copy.topics}>
            {groups.map(({ group, topics }) => (
              <div key={group}>
                <h3>{TOPIC_GROUPS[group][language]}</h3>
                <ul>
                  {topics.map((topic) => (
                    <li key={topic.id}>
                      <Link href={href(topic)} aria-current={topic === current ? "page" : undefined} onClick={close} scroll={false}>{topic.title[language]}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {!groups.length && <p className={styles.muted}>{copy.noTopics}</p>}
          </nav>
        </div>
      </details>
      {next
        ? <Link className={styles.stepLink} href={href(next)} aria-label={copy.next} title={next.title[language]} scroll={false}>→</Link>
        : <span className={styles.stepLink} aria-hidden="true">→</span>}
    </div>
  );
}
