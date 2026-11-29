CREATE TABLE admin_planner_tasks (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
  data TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL
);
CREATE INDEX admin_planner_tasks_owner ON admin_planner_tasks(user_id);
CREATE TABLE admin_planner_entries (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES admin_planner_tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id), kind TEXT NOT NULL CHECK(kind IN ('report','change')),
  text TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX admin_planner_entries_task ON admin_planner_entries(user_id,task_id);
CREATE TABLE admin_planner_assets (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES admin_planner_tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id), name TEXT NOT NULL, mime TEXT NOT NULL,
  data TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX admin_planner_assets_task ON admin_planner_assets(user_id,task_id);
