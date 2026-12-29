-- BriefReady 2.0 workspace persistence schema.
-- All project data is partitioned by an anonymous workspace ID. This is a demo
-- namespace, not an authentication or authorization system.

CREATE TABLE IF NOT EXISTS briefready_projects (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  project_type TEXT NOT NULL DEFAULT 'Website',
  request_text TEXT NOT NULL DEFAULT '',
  analysis JSONB,
  local_drafts JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS briefready_projects_updated_idx
  ON briefready_projects (workspace_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS briefready_project_versions (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  label TEXT NOT NULL DEFAULT 'Checkpoint',
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, id),
  UNIQUE (workspace_id, project_id, version_number),
  FOREIGN KEY (workspace_id, project_id)
    REFERENCES briefready_projects (workspace_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS briefready_versions_project_idx
  ON briefready_project_versions (workspace_id, project_id, version_number DESC);

CREATE TABLE IF NOT EXISTS briefready_reviews (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  review_decisions JSONB NOT NULL DEFAULT '{}'::jsonb,
  review_notes JSONB NOT NULL DEFAULT '{}'::jsonb,
  overall_review_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, id),
  FOREIGN KEY (workspace_id, project_id)
    REFERENCES briefready_projects (workspace_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS briefready_question_answers (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  answer_text TEXT NOT NULL,
  answer_status TEXT NOT NULL DEFAULT 'ANSWERED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, id),
  UNIQUE (workspace_id, project_id, question_id),
  FOREIGN KEY (workspace_id, project_id)
    REFERENCES briefready_projects (workspace_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS briefready_project_events (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, id),
  FOREIGN KEY (workspace_id, project_id)
    REFERENCES briefready_projects (workspace_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS briefready_events_project_idx
  ON briefready_project_events (workspace_id, project_id, created_at DESC);
