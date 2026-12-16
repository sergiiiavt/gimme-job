import { createPageMetadata, SITE_PAGE_SEO } from "../../seo";
import PlaywrightPlayground from "./playwright-playground";

export const metadata = createPageMetadata(SITE_PAGE_SEO.playwrightPlayground);

export default async function Page({ searchParams }: Readonly<{
  searchParams: Promise<{ scene?: string; action?: string; demo?: string; lang?: string }>;
}>) {
  const { scene, action, demo, lang } = await searchParams;
  return <PlaywrightPlayground scene={scene} action={action} demo={demo} language={lang === "uk" ? "uk" : "en"}/>;
}
