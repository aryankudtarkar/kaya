CREATE TABLE IF NOT EXISTS ai_usage (
 id TEXT PRIMARY KEY, recorded INTEGER NOT NULL DEFAULT (unixepoch()),
 invocation TEXT NOT NULL, request TEXT NOT NULL, conversation TEXT, stage TEXT NOT NULL,
 model TEXT, status INTEGER, reason TEXT, fallback TEXT, ms INTEGER,
 input INTEGER, output INTEGER, total INTEGER, cached INTEGER, reasoning INTEGER
);
CREATE INDEX IF NOT EXISTS usage_time ON ai_usage(recorded);
CREATE INDEX IF NOT EXISTS usage_request ON ai_usage(request);
