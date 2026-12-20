export type LearningMarkdownSection = Readonly<{
  /** Stable slug derived from the rendered English heading. */
  id: string;
  /** Heading source after `## `, before inline Markdown is removed. */
  rawTitle: string;
  /** Plain heading text used in retrieval and rendered navigation. */
  title: string;
  /** Trimmed section body used to compose retrieval text. */
  text: string;
  /** Exact section body Markdown, excluding the level-two heading. */
  markdown: string;
  /** Zero-based source line containing the level-two heading. */
  headingLine: number;
  /** Zero-based, inclusive source line where the section body begins. */
  startLine: number;
  /** Zero-based, exclusive source line where the section body ends. */
  endLine: number;
}>;

export type BilingualLearningMarkdownSection = LearningMarkdownSection & Readonly<{
  rawTitleUk: string;
  titleUk: string;
  textUk: string;
  markdownUk: string;
  headingLineUk: number;
  startLineUk: number;
  endLineUk: number;
}>;

type Heading = Readonly<{ line: number; rawTitle: string }>;

type Fence = Readonly<{ character: "`" | "~"; length: number }>;

function markdownPlainText(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

export function learningMarkdownSlug(value: string): string {
  return markdownPlainText(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function unicodeMarkdownSlug(value: string): string {
  return markdownPlainText(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

function markdownLines(markdown: string): string[] {
  return markdown.replace(/\r\n?|\n/g, "\n").split("\n");
}

function levelTwoHeadings(lines: string[]): Heading[] {
  const headings: Heading[] = [];
  let fence: Fence | null = null;

  for (let line = 0; line < lines.length; line += 1) {
    if (fence) {
      const closingFence = new RegExp(`^${fence.character}{${fence.length},}\\s*$`);
      if (closingFence.test(lines[line])) fence = null;
      continue;
    }

    const fenceMatch = lines[line].match(/^(`{3,}|~{3,})([\w-]*)\s*$/);
    if (fenceMatch) {
      fence = {
        character: fenceMatch[1][0] as "`" | "~",
        length: fenceMatch[1].length,
      };
      continue;
    }

    if (lines[line].trim().startsWith("<!--")) {
      while (line < lines.length && !lines[line].includes("-->")) line += 1;
      continue;
    }

    if (/^:::details\s+/.test(lines[line])) {
      while (line < lines.length && !/^:::\s*$/.test(lines[line])) line += 1;
      continue;
    }

    const heading = lines[line].match(/^##\s+(.+?)\s*$/);
    if (heading) headings.push({ line, rawTitle: heading[1] });
  }

  return headings;
}

function sectionStructure(section: LearningMarkdownSection): string {
  const lines = markdownLines(section.markdown);
  const structure: string[] = [];
  let fence: "`" | "~" | null = null;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})\s*([\w+-]*)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0] as "`" | "~";
      if (fence === marker) {
        structure.push("fence:end");
        fence = null;
      } else if (!fence) {
        fence = marker;
        structure.push(`fence:${fenceMatch[2].toLowerCase()}`);
      }
      continue;
    }
    if (!fence && /^###\s+/.test(line)) structure.push("heading:3");
  }

  return structure.join("|");
}

/**
 * Splits published learning Markdown into level-two retrieval/navigation units.
 * Line offsets are zero-based and `endLine` is exclusive.
 */
export function learningMarkdownSections(markdown: string): LearningMarkdownSection[] {
  const lines = markdownLines(markdown);
  const headings = levelTwoHeadings(lines);
  const usedIds = new Set<string>();

  return headings.map((heading, index) => {
    const baseId = learningMarkdownSlug(heading.rawTitle)
      || unicodeMarkdownSlug(heading.rawTitle)
      || `section-${heading.line + 1}`;
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    const startLine = heading.line + 1;
    const endLine = headings[index + 1]?.line ?? lines.length;
    const body = lines.slice(startLine, endLine).join("\n");
    return {
      id,
      rawTitle: heading.rawTitle,
      title: markdownPlainText(heading.rawTitle),
      text: body.trim(),
      markdown: body,
      headingLine: heading.line,
      startLine,
      endLine,
    };
  });
}

/**
 * Pairs a translated document with the English section IDs that canonical links use.
 * A structural mismatch fails closed so runtime corpus creation can keep the English
 * documents instead of attaching a translated body to the wrong deep link.
 */
export function bilingualLearningMarkdownSections(
  markdown: string,
  markdownUk: string,
): BilingualLearningMarkdownSection[] {
  const english = learningMarkdownSections(markdown);
  const ukrainian = learningMarkdownSections(markdownUk);
  if (!english.length || english.length !== ukrainian.length) return [];
  if (english.some((section, index) => sectionStructure(section) !== sectionStructure(ukrainian[index]))) return [];

  return english.map((section, index) => {
    const translated = ukrainian[index];
    return {
      ...section,
      rawTitleUk: translated.rawTitle,
      titleUk: translated.title,
      textUk: translated.text,
      markdownUk: translated.markdown,
      headingLineUk: translated.headingLine,
      startLineUk: translated.startLine,
      endLineUk: translated.endLine,
    };
  });
}
