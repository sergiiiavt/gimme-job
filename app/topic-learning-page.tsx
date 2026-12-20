"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { bilingualLearningMarkdownSections, learningMarkdownSections } from "@/content/learning-markdown-sections";
import { contentHref } from "./content-deep-links";
import { LearningHero, LearningRail, LearningSourceRegistry, type LearningLanguage } from "./learning-document-ui";
import { sectionNavigationHref } from "./navigation-paths";
import { chapterSourcesLabel } from "./source-count-label";
import MarkdownDocument, { extractMarkdownHeadings, markdownSlug } from "./qa-markdown";
import { SiteSidebar, type SiteSection, type SubnavItem } from "./site-navigation";
import styles from "./qa-fundamentals-page.module.css";

type SiteMode = "public" | "personal";
type TopicStatus = "under-construction" | "published";

type TopicLearningSource = Readonly<{
  id: string;
  title: string;
  url: string;
  publisher: string;
  kind?: string;
  role: string;
}>;

type TopicLearningItem = Readonly<{
  id: string;
  label: string;
  labelUk: string;
  description: string;
  descriptionUk: string;
  status: TopicStatus;
  markdown: string;
  markdownUk: string;
  sourceIds?: readonly string[];
}>;

type TopicLearningCatalog = Readonly<{
  title: string;
  titleUk: string;
  topics: readonly TopicLearningItem[];
  sources?: readonly TopicLearningSource[];
}>;

type TopicLearningPageProps = Readonly<{
  activeSection: SiteSection;
  bilingualSections?: boolean;
  catalog: TopicLearningCatalog;
  defaultTopicId: string;
  mode: SiteMode;
  secondaryTitle: string;
}>;

const sourceSectionIds = new Set(["sources", "references", "джерела"]);

function stripSourceSections(markdown: string) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const output: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const heading = lines[index].match(/^(#{2,3})\s+(.+)$/);
    if (!heading || !sourceSectionIds.has(markdownSlug(heading[2]))) {
      output.push(lines[index]);
      index += 1;
      continue;
    }

    const sourceLevel = heading[1].length;
    index += 1;
    while (index < lines.length) {
      const nextHeading = lines[index].match(/^(#{1,3})\s+(.+)$/);
      if (nextHeading && nextHeading[1].length <= sourceLevel) break;
      index += 1;
    }
  }

  return output.join("\n").trimEnd();
}

export default function TopicLearningPage({
  activeSection,
  bilingualSections = false,
  catalog,
  defaultTopicId,
  mode,
  secondaryTitle,
}: TopicLearningPageProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [localLanguage, setLocalLanguage] = useState<LearningLanguage>("en");
  const [mobileNav, setMobileNav] = useState(false);

  const topics = catalog.topics;
  const requestedTopic = searchParams.get("topic");
  const activeTopicId = requestedTopic && topics.some((topic) => topic.id === requestedTopic)
    ? requestedTopic
    : defaultTopicId;
  const activeTopic = topics.find((topic) => topic.id === activeTopicId)
    ?? topics.find((topic) => topic.id === defaultTopicId)
    ?? topics[0];
  const sourcesById = useMemo(
    () => new Map((catalog.sources ?? []).map((source) => [source.id, source])),
    [catalog.sources],
  );
  const topicSources = useMemo(
    () => (activeTopic.sourceIds ?? [])
      .map((sourceId) => sourcesById.get(sourceId))
      .filter((source): source is TopicLearningSource => Boolean(source)),
    [activeTopic.sourceIds, sourcesById],
  );
  const hasSourceRegistry = topicSources.length > 0;
  const documents = useMemo(() => ({
    en: hasSourceRegistry ? stripSourceSections(activeTopic.markdown) : activeTopic.markdown,
    uk: hasSourceRegistry ? stripSourceSections(activeTopic.markdownUk) : activeTopic.markdownUk,
  }), [activeTopic.markdown, activeTopic.markdownUk, hasSourceRegistry]);
  const pairs = useMemo(
    () => bilingualSections ? bilingualLearningMarkdownSections(documents.en, documents.uk) : [],
    [bilingualSections, documents],
  );
  const section = searchParams.get("section");
  const requestedLanguage = searchParams.get("lang");
  const legacyMatches = section && !pairs.some((pair) => pair.id === section)
    ? pairs.filter((pair) => markdownSlug(pair.titleUk) === section)
    : [];
  const legacySection = legacyMatches.length === 1 ? legacyMatches[0] : undefined;
  const focusedSection = legacySection?.id ?? section;
  const language: LearningLanguage = bilingualSections
    ? requestedLanguage === "uk" || (!requestedLanguage && legacySection) ? "uk" : "en"
    : localLanguage;
  const localizedLabel = language === "uk" ? activeTopic.labelUk : activeTopic.label;
  const renderedMarkdown = documents[language];
  const sectionHeadings = useMemo(() => {
    if (!bilingualSections) return [];
    if (!pairs.length) return learningMarkdownSections(renderedMarkdown);
    return pairs.map((pair) => ({
      id: pair.id,
      title: language === "uk" ? pair.titleUk : pair.title,
      headingLine: language === "uk" ? pair.headingLineUk : pair.headingLine,
    }));
  }, [bilingualSections, pairs, renderedMarkdown, language]);
  const headings = useMemo(
    () => bilingualSections
      ? sectionHeadings.map(({ id, title }) => ({ id, text: title }))
      : extractMarkdownHeadings(renderedMarkdown).filter((heading) => heading.level === 2),
    [bilingualSections, sectionHeadings, renderedMarkdown],
  );
  const headingIdsByLine = useMemo(() => Object.fromEntries(
    sectionHeadings.map(({ headingLine, id }) => [headingLine, id]),
  ), [sectionHeadings]);
  const search = searchParams.toString();
  const chapterSearch = useMemo(() => {
    const params = new URLSearchParams(search);
    params.set("topic", activeTopic.id);
    if (language === "uk") params.set("lang", "uk");
    else params.delete("lang");
    return params.toString();
  }, [search, activeTopic.id, language]);
  const setLanguage = useCallback((next: LearningLanguage) => {
    if (!bilingualSections) {
      setLocalLanguage(next);
      return;
    }
    if (next === language) return;
    router.replace(contentHref(pathname, chapterSearch, {
      lang: next === "uk" ? "uk" : null,
      section: focusedSection,
    }), { scroll: false });
  }, [bilingualSections, language, router, pathname, chapterSearch, focusedSection]);

  const secondaryItems: SubnavItem[] = topics.map((topic) => ({
    id: topic.id,
    label: language === "uk" ? topic.labelUk : topic.label,
    status: topic.status === "under-construction" ? "under-construction" : undefined,
  }));

  const selectTopic = (topicId: string) => {
    if (!topics.some((topic) => topic.id === topicId)) return;
    router.push(contentHref(pathname, bilingualSections ? chapterSearch : search, { topic: topicId, section: null }), { scroll: false });
    setMobileNav(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openSection = (section: SiteSection) => {
    window.location.assign(sectionNavigationHref(section, mode));
  };

  const pageTitle = bilingualSections ? localizedLabel : language === "uk" ? catalog.titleUk : catalog.title;
  const chapterNumber = topics.findIndex((topic) => topic.id === activeTopic.id) + 1;
  const href = sectionNavigationHref(activeSection, mode);

  return (
    <main className="kb-shell">
      <SiteSidebar
        activeSection={activeSection}
        activeSubsection={activeTopic.id}
        mobileOpen={mobileNav}
        mode={mode}
        onSelect={openSection}
        onSelectSubsection={selectTopic}
        personalHref={href}
        publicHref={href}
        secondaryItems={secondaryItems}
        secondaryTitle={secondaryTitle}
      />

      <section className="kb-main">
        <button aria-expanded={mobileNav} aria-label="Toggle navigation" className="kb-floating-menu" onClick={() => setMobileNav((value) => !value)} type="button">☰</button>

        <div className={`kb-content ${styles.page}`} lang={language}>
          {activeTopic.status === "under-construction" ? (
            <>
              <LearningHero
                eyebrow={`${secondaryTitle} · ${language === "uk" ? "У розробці" : "Under construction"}`}
                title={localizedLabel}
              />
              <section className="kb-under-construction-page">
                <span className="kb-construction-badge">{language === "uk" ? "У розробці" : "Under construction"}</span>
                <p>{language === "uk"
                  ? "Цей розділ ще не опублікований."
                  : "This chapter has not been published yet."}</p>
              </section>
              <LearningRail headings={[]} language={language} onLanguageChange={setLanguage} showSourceRegistry={false}/>
            </>
          ) : (
            <>
              <LearningHero
                eyebrow={`${secondaryTitle} · ${language === "uk" ? "Розділ" : "Chapter"} ${String(chapterNumber).padStart(2, "0")} / ${String(topics.length).padStart(2, "0")}`}
                title={pageTitle}
              />

              <div className={`${styles.layout} ${styles.topicLayout}`}>
                <LearningRail
                  chapterSearch={bilingualSections ? chapterSearch : undefined}
                  headings={headings}
                  language={language}
                  onLanguageChange={setLanguage}
                  resolvedSectionId={bilingualSections ? focusedSection : undefined}
                  showSourceRegistry={hasSourceRegistry}
                />
                <div className={styles.document}>
                  <article className={styles.article}>
                    <MarkdownDocument headingIdsByLine={headingIdsByLine} markdown={renderedMarkdown} omitTitle={bilingualSections}/>
                  </article>

                  {hasSourceRegistry && (
                    <LearningSourceRegistry
                      language={language}
                      sources={topicSources.map((source) => ({
                        id: source.id,
                        meta: (source.kind ?? "reference").replaceAll("-", " "),
                        publisher: source.publisher,
                        role: source.role,
                        title: source.title,
                        url: source.url,
                      }))}
                      statusLabel={chapterSourcesLabel(topicSources.length, language)}
                    />
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {mobileNav && <button className="kb-backdrop" onClick={() => setMobileNav(false)} aria-label="Close navigation"/>}
    </main>
  );
}
