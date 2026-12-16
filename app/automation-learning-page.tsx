"use client";

import automationCurriculum from "@/content/automation-learning/catalog";
import referenceFrameworkModule from "@/content/automation-learning/reference-framework";
import playwrightCatalog from "@/content/playwright-learning/catalog";
import playwrightReferenceCatalog from "@/content/playwright-learning/reference/catalog";
import { AUTOMATION_DEFAULT_TRACK_ID, automationTrackAliases, automationTrackOptions } from "@/content/automation-learning/tracks";
import LearningDocumentPage from "./learning-document-page";

// The Playwright for Python tutorial and the Playwright reference are tracks of this page. Its chapters are long-form
// markdown modules, so retrieval indexes them from their own catalog, not from these lessons.
const curriculum = {
  ...automationCurriculum,
  taxonomy: [...automationCurriculum.taxonomy, referenceFrameworkModule, ...playwrightCatalog.topics, ...playwrightReferenceCatalog.topics],
  sources: [...automationCurriculum.sources, ...playwrightCatalog.sources, ...playwrightReferenceCatalog.sources],
};

const automationTrackLayout = `
.kb-subnav-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.kb-subnav-switch button {
  flex: none;
  min-width: 0;
  min-height: 40px;
  padding: 6px 7px;
  line-height: 1.15;
  white-space: normal;
  overflow-wrap: break-word;
}

`;

export default function AutomationLearningPage({ mode }: { mode: "public" | "personal" }) {
  return (
    <>
      <style>{automationTrackLayout}</style>
      <LearningDocumentPage
        curriculum={curriculum}
        defaultTrackId={AUTOMATION_DEFAULT_TRACK_ID}
        mode={mode}
        personalHref="/workspace/learn/automation"
        publicHref="/learn/automation"
        secondaryTitle="Test automation"
        section="automation"
        trackOptions={automationTrackOptions}
        trackAliases={automationTrackAliases}
      />
    </>
  );
}
