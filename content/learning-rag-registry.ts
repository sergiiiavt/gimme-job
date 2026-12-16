import agenticCatalog from "./agentic-learning/catalog";
import {
  claude101Catalog,
  claudeCertificationCatalog,
  claudeCode101Catalog,
  claudeDeveloperCertificationCatalog,
  claudePlatform101Catalog,
  githubCopilotCertificationCatalog,
} from "./ai-engineering-certifications/catalog";
import apiIntegrationCatalog from "./api-integration/catalog";
import automationCurriculum from "./automation-learning/catalog";
import { automationTrackAliases, automationTrackForModule } from "./automation-learning/tracks";
import cloudDevopsCatalog from "./cloud-devops/catalog";
import csharpCurriculum from "./csharp-learning/catalog";
import dockerCatalog from "./docker-learning/catalog";
import sqlCurriculum from "./data-learning/catalog";
import sqlPracticalTasks from "./data-learning/sql-practical-tasks.json";
import sqlQuickReference from "./data-learning/sql-quick-reference.json";
import embeddedIotCatalog from "./embedded-iot/catalog";
import gitCatalog from "./git-learning/catalog";
import istqbAiTestingCatalog from "./istqb-ai-testing/catalog";
import { ctflCertificationCatalog, ctGenAiCertificationCatalog } from "./istqb-certifications/catalog";
import llmTestingCatalog from "./llm-testing/catalog";
import metricsEstimationCatalog from "./metrics-estimation/catalog";
import networkingCatalog from "./networking/catalog";
import observabilityCatalog from "./observability-learning/catalog";
import performanceTestingCatalog from "./performance-testing/catalog";
import playwrightCatalog from "./playwright-learning/catalog";
import playwrightReferenceCatalog from "./playwright-learning/reference/catalog";
import pythonCurriculum from "./python-learning/catalog";
import pythonQuickReference from "./python-learning/quick-reference.json";
import qaFundamentalsCatalog from "./qa-fundamentals/catalog";
import testingToolsCatalog from "./testing-tools/catalog";

export type LearningRagSource = Readonly<{
  key: string;
  route: `/${string}`;
  value: unknown;
  /** The track every topic of this catalog opens in. */
  track?: string;
  /** For a page that opens a topic only inside the track listing it: that topic's track. */
  trackForTopic?: (topic: string) => string | undefined;
  /** Legacy track ids the page still accepts, mapped to their canonical ids. */
  trackAliases?: Readonly<Record<string, string>>;
}>;

/**
 * Canonical registry of Git-backed learning material exposed to retrieval.
 *
 * A learning surface is registered here once. The Worker derives retrieval documents and
 * deep links from the underlying catalog, so adding lessons/topics/markdown sections to an
 * existing catalog requires no AI-service or Learning Advisor registration changes.
 */
export const learningRagSources: readonly LearningRagSource[] = [
  { key: "qa-fundamentals", route: "/learn/qa-fundamentals", value: qaFundamentalsCatalog },
  { key: "git", route: "/learn/git", value: gitCatalog },
  { key: "python", route: "/learn/programming", track: "python", value: pythonCurriculum },
  { key: "csharp", route: "/learn/programming", track: "csharp", value: csharpCurriculum },
  { key: "python-quick-reference", route: "/reference/programming", track: "python", value: pythonQuickReference },
  {
    key: "automation",
    route: "/learn/automation",
    trackForTopic: automationTrackForModule,
    trackAliases: automationTrackAliases,
    value: automationCurriculum,
  },
  { key: "playwright", route: "/learn/automation", track: "playwright", value: playwrightCatalog },
  { key: "playwright-reference", route: "/learn/automation", track: "playwright-reference", value: playwrightReferenceCatalog },
  { key: "testing-tools", route: "/learn/testing-tools", value: testingToolsCatalog },
  { key: "cloud-devops", route: "/learn/cloud-devops", value: cloudDevopsCatalog },
  { key: "docker", route: "/learn/docker", value: dockerCatalog },
  { key: "metrics-estimation", route: "/learn/metrics-estimation", value: metricsEstimationCatalog },
  { key: "performance-testing", route: "/learn/performance", value: performanceTestingCatalog },
  { key: "sql", route: "/learn/data", track: "sql", value: sqlCurriculum },
  { key: "sql-quick-reference", route: "/reference/data", value: sqlQuickReference },
  { key: "sql-practical-tasks", route: "/reference/data", value: sqlPracticalTasks },
  { key: "api-integration", route: "/learn/api", value: apiIntegrationCatalog },
  { key: "networking", route: "/learn/networking", value: networkingCatalog },
  { key: "embedded-iot", route: "/learn/embedded", value: embeddedIotCatalog },
  { key: "llm-testing", route: "/learn/llm", value: llmTestingCatalog },
  { key: "agentic", route: "/learn/agentic", value: agenticCatalog },
  { key: "observability", route: "/learn/observability", value: observabilityCatalog },
  { key: "istqb-ai-testing", route: "/learn/certifications", track: "ct-ai-v2", value: istqbAiTestingCatalog },
  { key: "ctfl-certification", route: "/learn/certifications", track: "ctfl-v4", value: ctflCertificationCatalog },
  { key: "ct-genai-certification", route: "/learn/certifications", track: "ct-genai-v1", value: ctGenAiCertificationCatalog },
  { key: "claude-101-course", route: "/learn/certifications", track: "claude-101", value: claude101Catalog },
  { key: "claude-code-101-course", route: "/learn/certifications", track: "claude-code-101", value: claudeCode101Catalog },
  { key: "claude-platform-101-course", route: "/learn/certifications", track: "claude-platform-101", value: claudePlatform101Catalog },
  { key: "claude-certification", route: "/learn/certifications", track: "claude-architect", value: claudeCertificationCatalog },
  { key: "claude-developer-certification", route: "/learn/certifications", track: "claude-developer", value: claudeDeveloperCertificationCatalog },
  { key: "github-copilot-certification", route: "/learn/certifications", track: "github-copilot-gh-300", value: githubCopilotCertificationCatalog },
] as const;

/** The track a topic's link must carry for its page to open that topic, if any. */
export function learningTopicTrack(source: LearningRagSource, topic: string): string | undefined {
  return source.track ?? source.trackForTopic?.(topic);
}

export type LearningCatalogItem = Record<string, unknown>;

const LEARNING_CATALOG_ITEM_KEYS = ["lessons", "chapters", "articles", "modules", "taxonomy", "topics", "cards"] as const;

/**
 * The items a registered catalog publishes: the first non-empty list among the known keys.
 * Retrieval documents and per-topic search pages both derive from these items, so they agree
 * on which topics exist.
 */
export function learningCatalogItems(catalog: unknown): LearningCatalogItem[] {
  if (!catalog || typeof catalog !== "object") return [];
  const value = catalog as Record<string, unknown>;
  for (const key of LEARNING_CATALOG_ITEM_KEYS) {
    const items = value[key];
    if (Array.isArray(items) && items.length) {
      return items.filter((item): item is LearningCatalogItem => Boolean(item && typeof item === "object" && !Array.isArray(item)));
    }
  }
  return [];
}

export default learningRagSources;
