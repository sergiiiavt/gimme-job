import { permanentRedirect } from "next/navigation";
import { playwrightTutorialPath } from "../../playwright-tutorial-path";

type PageProps = Readonly<{ searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }>;

// The tutorial moved into Test automation as its own track; old links keep their chapter and section.
export default async function Page({ searchParams }: PageProps) {
  permanentRedirect(playwrightTutorialPath(await searchParams));
}
