ALTER TABLE events
ADD COLUMN organizer_id INTEGER
REFERENCES users(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_events_organizer_id
ON events(organizer_id);