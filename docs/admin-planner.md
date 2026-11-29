# Private AI social planner

`/admin` is an owner-only coordination board, not a publisher or background AI runner.
The owner is the existing `legacy_workspace_claims.id = 1` account, also used by the
private resume. The Worker resolves the session and owner from D1 for every admin
page, API and image request. All browser identity headers are stripped first.
No owner claim, no session, another user, or disabled multi-user auth returns 404.
No extra owner can be assigned through this UI.

The claim is normally created when the old `APP_PASSWORD` is entered at registration.
That password was rotated to an unknown random value, so on 29.11.2026 the owner row
was inserted directly in D1 for the owner's existing account (with explicit approval).
If the planner and resume both return 404 while signed in, check that row first.

## What the board shows

- Overview: waiting for the owner's OK, change requests, overdue, today, next 7 days.
  Each counter is a quick filter and switches to the list view.
- List (default on narrow screens): overdue first, then today onwards by Kyiv day,
  then undated work. Finished tasks from previous days leave the list but stay in the
  calendar. An explicit type, status or quick filter lists matching tasks from any day,
  so «Відповіді» shows comments already left as well as planned ones.
- Calendar: month grid with drag-and-drop between days (Kyiv time is preserved) and
  onto "Без дати" to clear the date. On phones the cells show only a coloured time.
- The chosen view is remembered per browser.

## Workflow

Statuses: `idea` (Ідея) → `review` (Чекає OK) → `changes` (Правки) → `planned`
(Погоджено) → `done` (Готово). An AI prepares drafts and reports and moves work to
review; only the owner approves (`planned`) and confirms completion (`done`). A post can
track each network separately in `channels` (`todo`, `scheduled`, `published`,
`skipped`) for Instagram, Threads, YouTube, Telegram, LinkedIn and DOU.

Reports and change requests are append-only entries with an optional author
(`claude`, `chatgpt`, `owner`). Every save that changes status, time, title, type,
place, channels, text, instructions or link appends an automatic history line
(`admin_planner_events`), so the owner can see who moved what and when.
"Копіювати для AI" exports the task with Kyiv wall time, channel states and history;
screenshots must be shared with the AI separately. There is no automatic connection
to ChatGPT, Claude, or social network accounts.

## Storage and safety

D1 migration 0022 adds private tasks, entries and image attachments; 0023 adds entry
authors and the change log. Every query is scoped to the authenticated owner.
Concurrent task updates use version checks (409), and mutation requests require an
exact same-origin Origin header. Text is rendered as plain React text, never HTML.
Uploads accept PNG/JPEG/WebP signatures only, 500,000 bytes each, 12 per task; the
browser shrinks larger screenshots to WebP/JPEG first, and the 12-image limit is
enforced inside the INSERT so parallel uploads cannot exceed it. SVG and remote URL
imports are not supported. Images are served through the authenticated API with
no-store, nosniff and sandbox headers. Private page responses also carry no-store and
noindex. There is no public object-storage URL. D1 stores image bytes as base64 in a
separate table so listing tasks never returns image data. Task deletion removes its
entries, history and attachments. Unexpected runtime errors return 503, not 400.

The board records plans and user-supplied reports; a report is not independent proof
that an external action happened. Marking a task done is a manual decision.

Validation: `tests/admin-planner.test.mjs` exercises SQLite-backed storage and the
actual session/owner boundary, spoofed headers, legacy-mode denial, CSRF, image
isolation, version conflicts, deletion, validation, and Kyiv DST conversion.
`tests/admin-planner-history.test.mjs` covers channels, authors, the change log, the
race-safe image limit and the agenda/summary/export helpers.
