CREATE TABLE admin_social_posts (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
  day TEXT NOT NULL, data TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL,
  collected_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX admin_social_posts_day ON admin_social_posts(user_id,day);
CREATE TABLE admin_social_media (
  id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES admin_social_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id), channel TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0, mime TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX admin_social_media_post ON admin_social_media(user_id,post_id);
CREATE TABLE admin_social_metrics (
  post_id TEXT NOT NULL REFERENCES admin_social_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id), channel TEXT NOT NULL,
  data TEXT NOT NULL, source TEXT NOT NULL, fetched_at TEXT NOT NULL,
  PRIMARY KEY (post_id,channel)
);
CREATE TABLE admin_social_comments (
  id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES admin_social_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id), channel TEXT NOT NULL, external_id TEXT NOT NULL,
  author TEXT NOT NULL, text TEXT NOT NULL, posted_at TEXT NOT NULL, fetched_at TEXT NOT NULL,
  UNIQUE (post_id,channel,external_id)
);
CREATE INDEX admin_social_comments_post ON admin_social_comments(user_id,post_id);
CREATE TABLE admin_social_settings (
  user_id TEXT NOT NULL REFERENCES users(id), key TEXT NOT NULL,
  value TEXT NOT NULL, updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id,key)
);
