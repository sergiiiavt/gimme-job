import type { Metadata } from "next";
import learningRagSources, {
  learningCatalogItems,
  learningTopicTrack,
  type LearningCatalogItem,
} from "../content/learning-rag-registry";
import { contentHref } from "./content-deep-links";
import { createPageMetadata, isIndexableSeoPage, LEARNING_SEO, metaDescription, type SeoPage } from "./seo";

/**
 * One deep link per published learning topic: `<route>?topic=<id>[&track=<id>]`, the
 * same topic link retrieval produces. `section` only scrolls within a topic, so it never
 * becomes a page of its own. The default topic shares the section canonical.
 */
export type LearningTopicPage = Readonly<{
  route: string;
  topic: string;
  track?: string;
  path: string;
  title: string;
  description: string;
  /** Present only when the topic itself is written in Ukrainian, not just its labels. */
  uk?: LocalizedSeo;
}>;

type LocalizedSeo = Readonly<{ title: string; description: string }>;

export type LearningSearchParams = Readonly<Record<string, string | string[] | undefined>>;
export type LearningPageProps = Readonly<{ searchParams: Promise<LearningSearchParams> }>;

type TopicEntry = Readonly<{ topic: string; label: string; description: string; uk?: LocalizedSeo }>;

/** Fields that carry a topic's body text, as the learning pages render it: chapter Markdown or lesson concept. */
const UKRAINIAN_BODY_FIELDS = ["markdownUk", "conceptUk"] as const;

function hasUkrainianBody(item: LearningCatalogItem): boolean {
  return UKRAINIAN_BODY_FIELDS.some((field) => text(item[field]) !== "");
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isPublished(item: LearningCatalogItem): boolean {
  const status = text(item.status);
  return !status || status === "published";
}

function sectionSeo(route: string): SeoPage | undefined {
  return Object.values(LEARNING_SEO).find((page) => page.path === route);
}

function catalogRecord(catalog: unknown): Record<string, unknown> {
  return catalog && typeof catalog === "object" && !Array.isArray(catalog) ? catalog as Record<string, unknown> : {};
}

/** A topic's Ukrainian name and summary, when its own text is written in Ukrainian too. */
function topicUkrainianSeo(owner: LearningCatalogItem, body: readonly LearningCatalogItem[]): LocalizedSeo | undefined {
  const title = text(owner.labelUk) || text(owner.titleUk);
  const description = text(owner.descriptionUk);
  return title && description && body.some(hasUkrainianBody) ? { title, description } : undefined;
}

/**
 * Chapter catalogs publish one topic per chapter. Lesson catalogs publish one topic per
 * module, named and summarized by its taxonomy entry. Quick-reference cards are entries
 * inside a page rather than pages, so they are not topics here.
 */
function topicEntries(catalog: unknown): TopicEntry[] {
  const taxonomy = catalogRecord(catalog).taxonomy;
  const modules = Array.isArray(taxonomy) ? taxonomy as LearningCatalogItem[] : [];
  const entries = new Map<string, TopicEntry>();
  const items = learningCatalogItems(catalog).filter(isPublished);
  for (const item of items) {
    const moduleId = text(item.moduleId);
    const owner = moduleId ? modules.find((module) => text(module.id) === moduleId) : typeof item.markdown === "string" ? item : undefined;
    const topic = moduleId || text(item.id);
    if (!owner || !topic || entries.has(topic)) continue;
    const label = text(owner.label) || text(owner.title);
    if (!label) continue;
    const body = moduleId ? items.filter((lesson) => text(lesson.moduleId) === moduleId) : [item];
    const uk = topicUkrainianSeo(owner, body);
    entries.set(topic, { topic, label, description: text(owner.description), ...(uk ? { uk } : {}) });
  }
  return [...entries.values()];
}

/** A catalog's Ukrainian name and summary, when it has both. */
function catalogUkrainianSeo(catalog: unknown): LocalizedSeo | undefined {
  const record = catalogRecord(catalog);
  const title = text(record.titleUk);
  const description = text(record.descriptionUk);
  return title && description ? { title, description } : undefined;
}

let topicPages: LearningTopicPage[] | undefined;

export function learningTopicPages(): LearningTopicPage[] {
  if (topicPages) return topicPages;
  const byPath = new Map<string, LearningTopicPage>();
  for (const source of learningRagSources) {
    const { route } = source;
    const section = sectionSeo(route);
    if (!section || !isIndexableSeoPage(section)) continue;
    const catalogTitle = text(catalogRecord(source.value).title) || section.title;
    const catalogTitleUk = text(catalogRecord(source.value).titleUk);
    for (const entry of topicEntries(source.value)) {
      const track = learningTopicTrack(source, entry.topic);
      // A topic its page cannot open in any track is not a page.
      if (source.trackForTopic && !track) continue;
      const path = contentHref(route, "", { topic: entry.topic, track });
      if (byPath.has(path)) continue;
      byPath.set(path, {
        route,
        topic: entry.topic,
        ...(track ? { track } : {}),
        path,
        title: `${entry.label} — ${catalogTitle}`,
        description: metaDescription(entry.description || section.description),
        ...(entry.uk && catalogTitleUk ? {
          uk: { title: `${entry.uk.title} — ${catalogTitleUk}`, description: metaDescription(entry.uk.description) },
        } : {}),
      });
    }
  }
  topicPages = [...byPath.values()];
  return topicPages;
}

// Root routes render their default topic, not a separate overview. Keep these deep links
// functional while consolidating their duplicate signals on the root URL. Match the topic
// and track explicitly so a different track's first topic remains independently indexable.
const DEFAULT_TOPIC_PATHS = new Set([
  "/learn/qa-fundamentals?topic=qa-testing-fundamentals",
  "/learn/git?topic=foundations",
  "/learn/programming?topic=getting-started&track=python",
  "/learn/testing-tools?topic=chrome-devtools",
  "/learn/cloud-devops?topic=infrastructure-as-code",
  "/learn/docker?topic=foundations",
  "/learn/metrics-estimation?topic=measurement-foundations",
  "/learn/performance?topic=foundations",
  "/learn/api?topic=http-foundations",
  "/learn/networking?topic=protocols-and-transports",
  "/learn/data?topic=sql-foundations&track=sql",
  "/learn/embedded?topic=foundations",
  "/learn/observability?topic=observability-for-qa",
  "/learn/automation?topic=automation-foundations&track=foundations",
  "/learn/agentic?topic=how-agents-work",
  "/learn/llm?topic=generative-ai-overview",
  "/learn/certifications?topic=exam-plan&track=ct-ai-v2",
]);

export function learningTopicCanonicalPath(page: LearningTopicPage): string {
  return DEFAULT_TOPIC_PATHS.has(page.path) ? page.route : page.path;
}

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/** The topic page a request renders, or undefined when it shows the section's default view. */
export function learningTopicPage(route: string, searchParams: LearningSearchParams): LearningTopicPage | undefined {
  const topic = single(searchParams.topic);
  if (!topic) return undefined;
  const requestedTrack = single(searchParams.track);
  const aliases = learningRagSources.find((source) => source.route === route && source.trackAliases)?.trackAliases;
  const track = requestedTrack ? aliases?.[requestedTrack] ?? requestedTrack : undefined;
  // A page with tracks opens the topic only in its own track; any other request keeps the section canonical.
  return learningTopicPages().find((page) => page.route === route && page.topic === topic && (!page.track || page.track === track));
}

/**
 * The Ukrainian name of a section's default view. Only a route with a single registered
 * catalog has one default view; a route that combines tracks keeps its English section metadata.
 */
function sectionUkrainianSeo(route: string): (LocalizedSeo & Readonly<{ path: string }>) | undefined {
  const section = sectionSeo(route);
  const sources = learningRagSources.filter((source) => source.route === route);
  if (!section || sources.length !== 1) return undefined;
  const [source] = sources;
  const uk = catalogUkrainianSeo(source.value);
  if (!uk || !learningCatalogItems(source.value).filter(isPublished).some(hasUkrainianBody)) return undefined;
  return { title: uk.title, description: metaDescription(uk.description), path: section.path };
}

/** Ukrainian title and summary for a `?lang=uk` request, or undefined when that view has no Ukrainian text. */
function ukrainianLearningSeo(route: string, searchParams: LearningSearchParams) {
  if (single(searchParams.lang) !== "uk") return undefined;
  const page = learningTopicPage(route, searchParams);
  if (page) return page.uk ? { ...page.uk, path: learningTopicCanonicalPath(page) } : undefined;
  return sectionUkrainianSeo(route);
}

/** The document language a learning request renders in: "uk" only when that view is written in Ukrainian. */
export function learningDocumentLanguage(route: string, searchParams: LearningSearchParams): "uk" | undefined {
  return ukrainianLearningSeo(route, searchParams) ? "uk" : undefined;
}

export function learningTopicMetadata(route: string, searchParams: LearningSearchParams): Metadata {
  const uk = ukrainianLearningSeo(route, searchParams);
  // The canonical stays the language-neutral page: `lang` is a view switch, not a separate URL.
  if (uk) return createPageMetadata({ title: uk.title, description: uk.description, path: uk.path }, undefined, "uk_UA");
  const page = learningTopicPage(route, searchParams);
  return page ? createPageMetadata({ title: page.title, description: page.description, path: learningTopicCanonicalPath(page) }) : {};
}

/** `generateMetadata` body for a learning route; an empty result keeps the section metadata from its layout. */
export async function learningTopicPageMetadata(route: string, { searchParams }: LearningPageProps): Promise<Metadata> {
  return learningTopicMetadata(route, await searchParams);
}
