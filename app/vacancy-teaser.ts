/**
 * Robota.ua publishes only the first ~250 characters of a description, so the
 * vacancy page says the text is cut and links to the original instead of
 * ending mid-word. The list preview is also cut with "…", but it is marked
 * incomplete until the stored description has loaded.
 */
const TEASER_MAX_LENGTH = 360;

export function isCutOffDescription(job: {
  source: string;
  description: string;
  descriptionComplete?: boolean;
}): boolean {
  return /robota\.?ua/iu.test(job.source)
    && job.descriptionComplete !== false
    && job.description.length <= TEASER_MAX_LENGTH
    && job.description.trimEnd().endsWith("…");
}
