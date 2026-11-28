const { openDatabase } = require('./database');

function getUpcomingEvents() {
  const db = openDatabase();
  try {
    const stmt = db.prepare(`
      SELECT id, title, description, event_date, event_time, location, max_capacity, published, created_at
      FROM events
      WHERE published = 1
      ORDER BY event_date ASC, event_time ASC
    `);
    return stmt.all();
  } finally {
    db.close();
  }
}

function getEventById(id) {
  const db = openDatabase();
  try {
    const stmt = db.prepare(`
      SELECT id, title, description, event_date, event_time, location, max_capacity, published, created_at
      FROM events
      WHERE id = ?
    `);
    return stmt.get(id);
  } finally {
    db.close();
  }
}

module.exports = {
  getUpcomingEvents,
  getEventById,
};
