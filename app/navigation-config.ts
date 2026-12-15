export type SiteSection = "about" | "jobs" | "resume" | "interview" | "python-interview" | "certifications" | "strategy" | "programming" | "automation" | "api" | "data" | "mobile" | "embedded" | "performance" | "security" | "devops" | "observability" | "networking" | "linux" | "llm" | "agentic" | "standards" | "trends" | "news";
export type ExternalNavigationId = "ai-assistant" | "qa-fundamentals" | "git" | "testing-tools" | "docker" | "metrics-estimation" | "websocket-playground" | "database-playground" | "playwright-playground" | "playwright" | "games";
export type NavigationGroupId = "career" | "learning" | "playgrounds" | "misc";

export interface SectionNavigationItem {
  id: SiteSection;
  label: string;
  external?: false;
}

export interface ExternalNavigationItem {
  id: ExternalNavigationId;
  label: string;
  external: true;
  publicHref: string;
}

export type NavigationItem = SectionNavigationItem | ExternalNavigationItem;

function sectionItem(id: SiteSection, label: string): SectionNavigationItem {
  return { id, label };
}
export interface NavigationGroup {
  id: NavigationGroupId;
  label: string;
  items: NavigationItem[];
}

export type LearningClusterTone = "foundation" | "ai" | "build" | "systems" | "infra" | "governance";

export interface LearningCluster {
  tone: LearningClusterTone;
  itemIds: Array<NavigationItem["id"]>;
}

export const learningClusters: LearningCluster[] = [
  { tone: "foundation", itemIds: ["qa-fundamentals", "certifications"] },
  { tone: "ai", itemIds: ["llm", "agentic"] },
  { tone: "build", itemIds: ["git", "programming", "automation", "playwright", "testing-tools"] },
  { tone: "systems", itemIds: ["api", "data", "mobile", "embedded"] },
  { tone: "infra", itemIds: ["performance", "security", "devops", "docker", "observability", "networking", "linux"] },
  { tone: "governance", itemIds: ["standards", "metrics-estimation", "strategy"] },
];

export const navigationIntroItem: SectionNavigationItem = {
  id: "about",
  label: "About this site",
};

/** Valid deep-link sections that are reachable in-page rather than through their own nav button. */
export const hiddenDeepLinkSections: SiteSection[] = ["python-interview"];

export const navigationGroups: NavigationGroup[] = [
  {
    id: "career",
    label: "Career",
    items: [
      { id: "jobs", label: "Vacancies" },
      { id: "resume", label: "My Resume" },
      { id: "interview", label: "Interview questions" },
      { id: "trends", label: "Trends" },
    ],
  },
  {
    id: "playgrounds",
    label: "Playground",
    items: [
      {
        id: "ai-assistant",
        label: "AI Assistant",
        external: true,
        publicHref: "/ai-assistant",
      },
      {
        id: "websocket-playground",
        label: "WebSocket",
        external: true,
        publicHref: "/playgrounds/websocket",
      },
      {
        id: "database-playground",
        label: "Database",
        external: true,
        publicHref: "/playgrounds/databases",
      },
      {
        id: "playwright-playground",
        label: "Playwright",
        external: true,
        publicHref: "/playgrounds/playwright",
      },
    ],
  },
  {
    id: "learning",
    label: "Learning path",
    items: [
      {
        id: "qa-fundamentals",
        label: "QA fundamentals",
        external: true,
        publicHref: "/reference/qa-fundamentals",
      },
      { id: "certifications", label: "Certs & Trainings" },
      { id: "llm", label: "Generative AI & LLM" },
      { id: "agentic", label: "AI agents & MCP" },
      { id: "git", label: "Git & collaboration", external: true, publicHref: "/learn/git" },
      sectionItem("programming", "Programming"),
      sectionItem("automation", "Test automation"),
      { id: "playwright", label: "Playwright for Python", external: true, publicHref: "/learn/playwright" },
      {
        id: "testing-tools",
        label: "Testing tools",
        external: true,
        publicHref: "/learn/testing-tools",
      },
      { id: "api", label: "API & integration" },
      { id: "data", label: "Databases, SQL & BI" },
      { id: "mobile", label: "Mobile & accessibility" },
      { id: "embedded", label: "Embedded & IoT QA" },
      { id: "performance", label: "Performance & reliability" },
      { id: "security", label: "Security testing" },
      sectionItem("devops", "Cloud & DevOps"),
      { id: "docker", label: "Docker & containers", external: true, publicHref: "/learn/docker" },
      { id: "observability", label: "Observability & SRE" },
      { id: "networking", label: "Networking" },
      { id: "linux", label: "Linux & shell" },
      { id: "standards", label: "Standards & compliance" },
      {
        id: "metrics-estimation",
        label: "QA metrics & estimation",
        external: true,
        publicHref: "/learn/metrics-estimation",
      },
      { id: "strategy", label: "Strategy & leadership" },
    ],
  },
  {
    id: "misc",
    label: "Misc",
    items: [
      { id: "news", label: "News" },
      {
        id: "games",
        label: "Games",
        external: true,
        publicHref: "/games",
      },
    ],
  },
];

function isSectionNavigationItem(item: NavigationItem): item is SectionNavigationItem {
  return item.external !== true;
}

export const navigationItems: SectionNavigationItem[] = [
  navigationIntroItem,
  ...navigationGroups.flatMap((group) => group.items.filter(isSectionNavigationItem)),
];
