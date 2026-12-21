import Link from "next/link";
import { INTERVIEW_DOMAIN_ROUTES, canonicalInterviewDomainPath } from "@/content/interview/domain-routes";
import { allInterviewQuestionPages } from "./interview-question-seo";

export default function InterviewCatalogPreview({ path, description }: { path: string; description: string }) {
  const questions = allInterviewQuestionPages().filter((page) => page.list.path === path);
  return (
    <section aria-label="Browse interview questions" className="iq-catalog-preview">
      <p>{description}</p>
      <nav aria-label="Interview categories">
        {INTERVIEW_DOMAIN_ROUTES.map((route) => (
          <Link prefetch={false} href={canonicalInterviewDomainPath(route)} key={route.id}>{route.label}</Link>
        ))}
        <Link prefetch={false} href="/interview/python">Python</Link>
        <Link prefetch={false} href={`/uk${path}`} hrefLang="uk" lang="uk">Українська версія</Link>
      </nav>
      <details>
        <summary>Browse all {questions.length} question links</summary>
        <ul>{questions.map((page) => <li key={page.id}><Link prefetch={false} href={page.englishPath}>{page.question}</Link></li>)}</ul>
      </details>
    </section>
  );
}
