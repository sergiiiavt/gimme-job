/**
 * The Playwright for Python tutorial used to live on /learn/playwright with unprefixed topic ids.
 * It is now the "playwright" track of Test automation; this maps an old link to the same chapter,
 * section and language there.
 */
export function playwrightTutorialPath(search: Readonly<Record<string, string | string[] | undefined>>): string {
  const first = (key: string) => {
    const value = search[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const params = new URLSearchParams();
  const topic = first("topic");
  if (/^[a-z0-9-]+$/.test(topic)) params.set("topic", topic.startsWith("playwright-") ? topic : `playwright-${topic}`);
  params.set("track", "playwright");
  const section = first("section");
  if (/^[a-z0-9-]+$/.test(section)) params.set("section", section);
  const lang = first("lang");
  if (lang === "en" || lang === "uk") params.set("lang", lang);
  return `/learn/automation?${params.toString()}`;
}
