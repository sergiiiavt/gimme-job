ALTER TABLE admin_planner_entries ADD COLUMN author TEXT NOT NULL DEFAULT '';
CREATE TABLE admin_planner_events (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES admin_planner_tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id), text TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX admin_planner_events_task ON admin_planner_events(user_id,task_id);
