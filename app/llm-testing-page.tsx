"use client";

import { useSearchParams } from "next/navigation";
import llmTestingCatalog from "@/content/llm-testing/catalog";
import { waitingForReviewBannerStyle } from "./learning-review-status";
import TopicLearningPage from "./topic-learning-page";

type LlmTestingPageProps = Readonly<{ mode: "public" | "personal" }>;

/** Chapters the owner has reviewed; they no longer show the course-wide "Waiting for review" banner. */
const reviewedTopicIds = new Set(["ai-models-and-usage"]);

export default function LlmTestingPage({ mode }: LlmTestingPageProps) {
  const searchParams = useSearchParams();
  const showReviewBanner = !reviewedTopicIds.has(searchParams.get("topic") ?? "");

  return (
    <>
      {showReviewBanner && <style>{waitingForReviewBannerStyle}</style>}
      <TopicLearningPage
        activeSection="llm"
        catalog={llmTestingCatalog}
        defaultTopicId="generative-ai-overview"
        mode={mode}
        secondaryTitle="Generative AI & LLM"
      />
    </>
  );
}
