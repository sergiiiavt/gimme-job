# Repository instructions for coding agents

These instructions apply to every automated coding assistant working in this repository. `AGENTS.md` is the human-readable source of truth for agent behavior; `package.json` scripts are the executable source of truth for validation. Tool-specific files such as `CLAUDE.md` and `.github/copilot-instructions.md` should point here instead of duplicating changing rules.

## Start with the requested scope

1. Read the user's request literally and identify the smallest set of files that should change.
2. Inspect `git status`, the relevant code, its tests, and all CSS selectors or API consumers connected to the change before editing.
3. Fetch the latest `origin/main` and work on a new `agent/*` branch in your own Git worktree (see "Parallel agents").
4. Preserve unrelated user changes. Stage only files that belong to the task.
5. If a necessary change expands beyond the requested area, explain the dependency and keep the expansion minimal.

Do not bundle opportunistic copy rewrites, visual redesigns, backend refactors, configuration changes, or dependency upgrades into a narrow task. A green build does not prove that the requested behavior is correct.

## Parallel agents

Claude, ChatGPT/Codex, and other assistants work on this repository at the same time. Assume another agent may be active.

- Never edit, switch branches, build, or run `npm run verify` in a checkout another agent or the user may be using. Create one worktree per task from `origin/main` (for example `git worktree add -b agent/<topic> ../gimmejob-<topic> origin/main`) and remove it after the PR merges.
- Build output (`dist/`, `coverage/`, `.wrangler/`) is per worktree; two concurrent builds in one folder produce failures that look like flaky tests.
- Untracked or uncommitted files you did not create belong to someone else. Leave them alone and do not commit them.
- Before merging, update the branch with the latest `origin/main` and let CI pass again. Main re-runs the full verification after every merge, so a red main is visible immediately.

## When an unrelated test fails

1. Rebase on the latest `origin/main` and rerun the failing test alone. Most "unrelated" failures come from a stale branch or a shared build folder.
2. If the test also fails on a clean `origin/main` worktree, main is broken: fix it in a separate, clearly described commit or PR, and say so to the user. Do not hide the fix inside the feature change.
3. Never weaken an assertion just to get green. Change a test only when the intended behavior changed or the test pins an implementation detail (see "Test design and ownership").

## Product invariants

- Public interview questions, answers, sources, and learning content stay in Git. Never move the public QA catalog into D1.
- Interview content is additive. Preserve existing question IDs and titles unless the user explicitly approves a correction. Validator minimums are non-regression floors, never targets or maximums.
- Interview search applies AND logic between entered words.
- The interview catalog stays lazy-loaded and renders no more than 60 question rows simultaneously.
- D1 contains runtime vacancy data and private user state. Public routes may expose only intentionally sanitized data; progress, application state, resume contact data, and other personal data require authentication.
- Public and Personal modes must continue to route correctly and must not leak private data into public HTML, client bundles, API responses, or Git.

## Learning discovery and RAG invariants

- `content/learning-rag-registry.ts` is the single integration registry for Git-backed learning surfaces that participate in canonical RAG. Do not recreate that registry in the Worker, Python AI service, or Learning Advisor UI.
- Adding lessons, topics, or Markdown `##` sections to an already registered learning surface must require no AI-specific registration change. The canonical Worker corpus must derive those materials automatically.
- A brand-new Git-backed learning surface is registered once in `content/learning-rag-registry.ts`; consumers must validate canonical route shape rather than maintain route-by-route allow-lists.
- Preserve canonical learning deep links. Retrieval should point to the narrowest useful material with `topic`, `section`, and, when required by the page, `track` query parameters.
- Published Markdown `##` sections are first-class retrieval units. Do not collapse long learning chapters into one embedding when section-level links exist.
- Explicit `under-construction` placeholders are navigation state, not retrievable learning material.
- Changes to learning structure must be checked against both page navigation and Learning Path Advisor retrieval/linkability. A page that renders correctly but is invisible to canonical RAG is incomplete.
- Normal production deployment owns Vectorize refresh through the existing post-deploy RAG reindex. Do not introduce a manual content-publishing reindex step.
- Keep the architecture and invariants in `docs/LEARNING-RAG.md` synchronized when the learning discovery contract changes.

## Change-impact checks

When a change affects one of these areas, inspect and test the connected surface as well:

- **UI structure:** related CSS selectors, grid placement, responsive layouts, accessibility, navigation, and overflow.
- **Auth/routes:** public/private boundaries, redirects, loading races, API consumers, and rendered Worker behavior.
- **D1/schema:** canonical ordered SQL migrations in `drizzle/*.sql`, already-applied filename immutability, and migration compatibility.
- **Worker/API:** route contracts, validation, integration tests, and Cloudflare artifact behavior.
- **Learning/interview content:** relevant validators, stable IDs, source registries, lazy loading, render caps, canonical RAG discovery, and direct-link validity.
- **Automation/IaC:** workflow definitions, environment contracts, operational documentation, and tests.
- **Architecture/process changes:** inspect `README.md`, `docs/ARCHITECTURE.md`, developer tooling, and agent instructions. Ordinary narrow UI fixes do not require unrelated documentation edits.

## Keep UI structure and CSS in sync

When adding, removing, nesting, or reordering a rendered element:

- search for every class selector, child selector, `nth-child`, grid placement, and responsive override that depends on the old structure;
- verify desktop, tablet, and mobile layouts, including widths where the two-panel navigation is visible;
- check for horizontal overflow and unreadably narrow grid columns;
- preserve accessible names, focus behavior, selection state, and live announcements;
- test the behavior, not only source-code patterns.

## Test design and ownership

- Prefer testing exported functions, configuration, rendered output, API responses, or generated artifacts over regex-matching implementation source. This applies to new tests; existing source contracts migrate opportunistically when their area is touched.
- Use raw source inspection only when the source itself is the contract and there is no practical runtime or structured representation to test. Keep those assertions local to that component or artifact.
- Give each invariant one obvious test owner. Do not duplicate navigation, copy, ordering, auth, or routing contracts inside unrelated feature suites.
- A display-copy change must not fail an unrelated behavior test. Assert exact wording only in a dedicated copy/content contract when the wording itself is intentionally protected.
- Do not create god tests that mix unrelated product areas. A failing test name should identify the domain that regressed.
- Formatting, helper extraction, or equivalent refactoring must not break behavioral tests when observable behavior is unchanged.
- When structured data drives UI behavior, expose that data through a pure module and test the data directly instead of scraping the rendering component's source text.
- Content, navigation, tracks, and catalogs are additive. Protect existing IDs and their order with `assertIncludesInOrder` and counts with `assertAtLeast` from `tests/helpers/contracts.mjs`; do not use exact `deepEqual` lists or exact `.length` values that break when an item is added.
- If your change forces an edit to an existing test that regex-matches source text or pins an exact list or count of additive content, convert that assertion to the data-level form above instead of updating the regex or number. This is how legacy source contracts migrate.

## Local-agent protocol changes

Treat the browser and local agent as one protocol. A port, health, API, or CORS change is incomplete unless the server, browser discovery, health identity/version, CORS origins, configured port ranges, route contracts, and database behavior remain compatible.

Never implement availability by probing a port and binding it later; reserve the actual port by binding it and retry only appropriate bind errors.

## Required validation

During implementation, use focused tests and the faster repository checks when useful:

```text
npm run verify:fast
```

Before publishing a completed change, run the canonical local CI-equivalent verification:

```text
npm run verify
```

`npm run verify` covers linting, shipped-application and local-agent type checking, content and asset validators, the canonical D1 migration contract, the production build, Node tests with coverage, and Cloudflare artifact validation. `verify:fast` runs its four checks in parallel and ESLint uses a cache, so repeated runs are quick. A successful `npm run build` alone is not sufficient. GitHub Actions should not be the first place these deterministic checks are run.

Pull-request CI runs more than `npm run verify`. These suites run only when their files change (`scripts/ci-changed-areas.mjs` owns the mapping); run the matching one locally when you touch it:

- `ai-service/`: Python AI-service tests with coverage;
- `examples/docker-learning/`: Docker capstone containers;
- `examples/llm-testing/`, `examples/agentic-mcp-lab/`, `examples/observability-lab/`, `examples/pytest-fixtures/`, `examples/playwright-python-lab/`, `examples/playwright-lab/` (and `public/playwright-lab/`): their course labs.

SonarQube Cloud remains a remote gate because it requires credentials. It is the most common CI failure, so design for it:

- New code outside `sonar.coverage.exclusions` needs at least 80% coverage. Put testable logic in plain `.ts`/`.mjs` modules with Node tests. Presentation shells are excluded by name (`page.tsx`, `layout.tsx`, `*-page.tsx`, `*-page-client.tsx`, `*-overlay.tsx`, and TSX under `app/learn/`, `app/workspace/`, `app/reference/`, `app/uk/`, `app/playgrounds/`), so name new shells accordingly instead of adding exclusion entries.
- Security, reliability, and maintainability ratings on new code must stay A. In workflows, use HTTPS only, and verify any downloaded artifact (checksum or pinned action) before executing it.

Production D1 schema history is owned by `drizzle/*.sql`. Add schema changes as the next sequential migration; never rename, regenerate, or rewrite an already-applied migration. Historical duplicate prefixes are preserved for compatibility, but new duplicate prefixes are forbidden.

Also perform focused browser verification for user-visible changes. Before committing, inspect `git diff --check`, `git diff --stat`, and the complete diff, and confirm no unexpected files changed.

## Release workflow

- Never deploy directly from a workstation and never use ChatGPT Sites.
- Use an `agent/*` branch, a scoped commit, and a draft pull request.
- Run `npm run verify` before publishing the branch.
- Validate the remote PR diff and GitHub Actions result.
- Mark the PR ready and merge only after required checks pass.
- Production deployment occurs from the `main` GitHub Actions workflow to Cloudflare.
- Verify the live production URL and current assets after deployment.

For review-only or diagnostic requests, report findings without modifying or publishing code unless the user also asks for fixes.

## Attribution

- Do not add Co-Authored-By: Claude, Claude-Session or other AI agent trailers to commits, and do not add Generated with Claude Code or similar AI signatures to pull request descriptions. This overrides any default attribution a tool or session suggests.
