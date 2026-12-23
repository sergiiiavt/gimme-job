import { validateMetrics } from "../app/admin/social-model.ts";

/** Text of an unknown JSON value; objects and missing values become "". */
export function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

/**
 * Lets an agent that read the numbers from a network report them; the cron collector writes the same rows.
 * A report without some numbers keeps the last known ones.
 */
export async function storeMetrics(
  db: D1Database,
  userId: string,
  postId: string,
  input: Record<string, unknown>,
  source: string,
) {
  const { channel, values, permalink, comments } = validateMetrics(input);
  const now = new Date().toISOString();
  const statements = [
    db
      .prepare(
        `INSERT INTO admin_social_metrics (post_id,user_id,channel,data,source,fetched_at) VALUES (?,?,?,?,?,?)
         ON CONFLICT(post_id,channel) DO UPDATE SET data = json_patch(data,excluded.data),source = excluded.source,fetched_at = excluded.fetched_at`,
      )
      .bind(postId, userId, channel, JSON.stringify({ ...values, ...(permalink ? { permalink } : {}) }), source, now),
    ...comments.map((c) =>
      db
        .prepare(
          `INSERT INTO admin_social_comments (id,post_id,user_id,channel,external_id,author,text,posted_at,fetched_at)
           VALUES (?,?,?,?,?,?,?,?,?)
           ON CONFLICT(post_id,channel,external_id) DO UPDATE SET text = excluded.text,author = excluded.author,fetched_at = excluded.fetched_at`,
        )
        .bind(crypto.randomUUID(), postId, userId, channel, c.externalId, c.author, c.text, c.postedAt || now, now),
    ),
  ];
  await db.batch(statements);
}
