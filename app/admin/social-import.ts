import type { SocialPost } from "./social-model.ts";

/** One post pack folder made by the content pipeline: `<YYYY-MM-DD>_<slug>/` with texts, a cover and slides. */
export type SocialPack<F> = {
  day: string;
  slug: string;
  preview: boolean;
  texts: { instagram?: F; threads?: F; youtubeTitle?: F; youtube?: F };
  images: F[];
};
type PackFile = { path: string };
type PackTexts = { instagram: string; threads: string; youtubeTitle: string; youtube: string };

const FOLDER = /^(\d{4}-\d\d-\d\d)_([\w-]{1,60})$/;
const TEXT_FILES: Record<string, keyof PackTexts> = {
  "ig.txt": "instagram",
  "threads.txt": "threads",
  "yt_title.txt": "youtubeTitle",
  "yt_desc.txt": "youtube",
};
/** The cover goes first, then slides in numeric order; other files are not feed images. */
function imageOrder(name: string): number {
  if (name === "cover.png") return 0;
  const slide = /^slide(\d{1,2})\.png$/.exec(name);
  return slide ? Number(slide[1]) : -1;
}

/** Groups the files of a chosen folder into packs. Folders such as `_dropped` are skipped. */
export function packsFromFiles<F extends PackFile>(files: F[]): SocialPack<F>[] {
  const packs = new Map<string, SocialPack<F> & { ordered: { order: number; file: F }[] }>();
  for (const file of files) {
    const parts = file.path.split("/");
    const name = parts.at(-1) ?? "";
    const folder = FOLDER.exec(parts.at(-2) ?? "");
    const parents = parts.slice(0, -2);
    if (!folder || parents.some((part) => part.startsWith("_"))) continue;
    const key = folder[0];
    const pack = packs.get(key) ?? {
      day: folder[1],
      slug: folder[2],
      preview: parents.some((part) => part.includes("preview")),
      texts: {},
      images: [],
      ordered: [],
    };
    packs.set(key, pack);
    const text = TEXT_FILES[name];
    if (text) pack.texts[text] = file;
    const order = imageOrder(name);
    if (order >= 0) pack.ordered.push({ order, file });
  }
  const result = [...packs.values()].map(({ ordered, ...pack }) => {
    ordered.sort((a, b) => a.order - b.order);
    return { ...pack, images: ordered.map((image) => image.file) };
  });
  return result.sort((a, b) => a.day.localeCompare(b.day));
}

function packFormat(slug: string): SocialPost["format"] {
  if (slug.startsWith("joke")) return "joke";
  if (slug.startsWith("ai")) return "ai";
  return /^(q|py)\d/.test(slug) ? "quiz" : "tech";
}

/**
 * Past packs from the schedule folder have been published. Anything upcoming, or from a preview
 * folder, still waits for the owner's OK.
 */
export function postFromPack(pack: Omit<SocialPack<unknown>, "texts" | "images">, texts: PackTexts, today: string) {
  const published = !pack.preview && pack.day < today;
  const state = published ? ("published" as const) : ("todo" as const);
  const clean = (text: string) => text.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n").trim();
  const title = clean(texts.youtubeTitle);
  return {
    day: pack.day,
    time: "19:00",
    slug: pack.slug,
    title: title.slice(0, 200) || pack.slug,
    format: packFormat(pack.slug),
    status: published ? ("approved" as const) : ("review" as const),
    note: "",
    channels: {
      instagram: { state, text: clean(texts.instagram), url: "" },
      threads: { state, text: clean(texts.threads), url: "" },
      youtube: { state, title, text: clean(texts.youtube), url: "" },
    },
  };
}
