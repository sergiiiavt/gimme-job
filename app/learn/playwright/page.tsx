import playwrightCatalog from "../../../content/playwright-learning/catalog";
import { learningTopicPageMetadata, type LearningPageProps } from "../../learning-topic-seo";
import { createPageMetadata, LEARNING_SEO } from "../../seo";
import TopicLearningPage from "../../topic-learning-page";

export async function generateMetadata(props: LearningPageProps) {
  const metadata = await learningTopicPageMetadata("/learn/playwright", props);
  return { ...createPageMetadata(LEARNING_SEO.playwright), ...metadata };
}

export default function Page() {
  return (
    <TopicLearningPage
      activeSection="automation"
      catalog={playwrightCatalog}
      defaultTopicId="actionability"
      mode="public"
      secondaryTitle="Playwright"
      showChapterNumber={false}
    />
  );
}
