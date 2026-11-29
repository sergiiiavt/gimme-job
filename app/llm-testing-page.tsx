"use client";

import llmTestingCatalog from "@/content/llm-testing/catalog";
import AiModelReference from "./ai-model-reference";
import "./ai-model-reference.css";
import { waitingForReviewBannerStyle } from "./learning-review-status";
import TopicLearningPage from "./topic-learning-page";

type LlmTestingPageProps = Readonly<{ mode: "public" | "personal" }>;

export default function LlmTestingPage({ mode }: LlmTestingPageProps) {
  return (
    <>
      <style>{waitingForReviewBannerStyle}</style>
      <TopicLearningPage
        activeSection="llm"
        catalog={llmTestingCatalog}
        defaultTopicId="generative-ai-overview"
        mode={mode}
        secondaryTitle="Generative AI & LLM"
        renderTopicTools={(topicId, language) => topicId === "ai-models-and-usage" ? <AiModelReference language={language}/> : null}
      />
    </>
  );
}
