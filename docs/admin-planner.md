# Private AI social planner

`/admin` is an owner-only coordination board, not a publisher or background AI runner.
The owner is the existing `legacy_workspace_claims.id = 1` account, also used by the
private resume. The Worker resolves the session and owner from D1 for every admin
page, API and image request. All browser identity headers are stripped first.
No owner claim, no session, another user, or disabled multi-user auth returns 404.
No extra owner can be assigned through this UI.

Tasks support posts, replies and research, instructions, drafts, links, statuses,
and optional Kyiv scheduling. Dragging changes the day while preserving Kyiv time;
the date/time editor also works with keyboard and touch. Reports and change requests
are append-only entries with timestamps. Copy for AI exports the current instructions,
draft and history as plain text; screenshots must be shared with the AI separately.
There is no automatic connection to ChatGPT, Claude, or social network accounts.

D1 migration 0022 adds private tasks, entries and image attachments. Every query is
scoped to the authenticated owner. Concurrent task updates use version checks (409),
and mutation requests require an exact same-origin Origin header. Text is rendered
as plain React text, never HTML. Uploads accept PNG/JPEG/WebP signatures only,
500,000 bytes each, 12 per task; SVG and remote URL imports are not supported.
Images are served through the authenticated API with no-store, nosniff and sandbox
headers. Private page responses also carry no-store and noindex. There is no public
object-storage URL. D1 stores image bytes as base64 in a separate table so listing
tasks never returns image data. Task deletion removes its entries and attachments.

The board records plans and user-supplied reports; a report is not independent proof
that an external action happened. Marking a task done is a manual decision.

Validation: `tests/admin-planner.test.mjs` exercises SQLite-backed storage and the
actual session/owner boundary, spoofed headers, legacy-mode denial, CSRF, image
isolation, version conflicts, deletion, validation, and Kyiv DST conversion.
