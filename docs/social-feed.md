# Social feed (`/admin`)

`/admin` opens on a private, owner-only feed of social posts: one section per Kyiv day, the post's
images once (or per network when a network has its own images), and an Instagram, Threads and
YouTube cell with state, text, numbers and recent comments. The task planner moved to
`/admin?tab=tasks`.

## Data

D1 tables from `drizzle/0024_social_feed.sql`, all keyed by the owner's `user_id`:

| Table | Holds |
|---|---|
| `admin_social_posts` | day, time, slug, title, format, status (`review`, `changes`, `approved`), owner note, per-network state/text/url |
| `admin_social_media` | PNG/JPEG/WebP up to 600 KB, 12 per post; `channel` empty = shared by all networks |
| `admin_social_metrics` | latest numbers per post and network, `source` = `api` or `manual` |
| `admin_social_comments` | comments and replies, deduplicated by network id |
| `admin_social_settings` | YouTube API key, Threads and Instagram tokens, last collection status |

"Імпорт з папки" takes a local folder of post packs (`<YYYY-MM-DD>_<slug>/` with `ig.txt`, `threads.txt`,
`yt_title.txt`, `yt_desc.txt`, `cover.png`, `slideN.png`) and creates one post per pack with its images
(`app/admin/social-import.ts`). Past packs are stored as published; upcoming ones and anything from a
`*preview*` folder wait for OK. Repeating an import adds only what is missing.

Video files are not stored; the feed shows the cover and slides and links to the network post.

## API (`/api/admin/social/…`, same-origin writes only)

- `GET /` lists posts, media ids, metrics, comments and which keys are set. Secret values never leave the Worker.
- `POST /posts`, `PUT /posts/<id>` (with `version`), `DELETE /posts/<id>`.
- `POST /posts/<id>/media?position=N&channel=` with the raw image body.
- `PUT /posts/<id>/metrics` with `{channel, views, likes, comments, shares, reposts, saves, permalink, commentList:[{id, author, text, postedAt}]}`. Agents that read numbers from a network UI report them here.
- `PUT /settings` with `{key, value}`; an empty value removes the key.
- `POST /collect` runs the collector now.

## Collector

`worker/social-collector.ts` runs from the hourly cron for up to six posts per run (published in the
last 30 days, least recently checked first by `collected_at`), so one run stays within the Workers
subrequest limit. A failing request for one post is reported in the network's status and does not stop
the others; numbers missing from a report keep their last known values.
A network without a key is skipped. It matches a post to a network item by the saved post link,
otherwise by the item published on the same Kyiv day closest to the planned time.

- YouTube Data API v3 with an API key: uploads playlist, `videos.statistics`, `commentThreads`.
- Threads Graph API v1.0 with a long-lived user token: `/me/threads`, `/<id>/insights`, `/<id>/replies`.
- Instagram API with Instagram Login (v23.0) with a long-lived token: `/me/media`, `/<id>/insights`, `/<id>/comments`.

Meta tokens are refreshed when the stored one is older than seven days. Replies by `@gimmejob_qa`
itself are not shown as comments.
