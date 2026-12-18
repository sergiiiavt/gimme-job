import { createPageMetadata, SITE_PAGE_SEO } from "../../seo";
import { topicFromQuery } from "./lab/topics";
import PlaywrightPlayground from "./playwright-playground";

export const metadata = createPageMetadata(SITE_PAGE_SEO.playwrightPlayground);

export default async function Page({ searchParams }: Readonly<{
  searchParams: Promise<{ topic?: string; example?: string; scene?: string; action?: string; demo?: string; lang?: string; syntax?: string }>;
}>) {
  const query = await searchParams;
  const syntax = query.syntax === "ts" ? "ts" : query.syntax === "python" ? "python" : undefined;
  const example = Number.parseInt(query.example ?? "", 10);
  return (
    <PlaywrightPlayground
      topicId={topicFromQuery(query).id}
      example={Number.isFinite(example) && example > 0 ? example : undefined}
      scene={query.scene}
      action={query.action}
      language={query.lang === "uk" ? "uk" : "en"}
      syntax={syntax}
    />
  );
}
