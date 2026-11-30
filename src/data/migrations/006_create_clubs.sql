CREATE TABLE clubs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    name TEXT NOT NULL UNIQUE
        CHECK (length(trim(name)) > 0),

    description TEXT NOT NULL DEFAULT '',

    category TEXT NOT NULL
        CHECK (length(trim(category)) > 0),

    active INTEGER NOT NULL DEFAULT 1
        CHECK (active IN (0, 1)),

    created_at TEXT NOT NULL
        DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_clubs_active
    ON clubs(active);