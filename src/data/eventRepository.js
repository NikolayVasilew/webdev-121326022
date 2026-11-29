const { openDatabase } = require('./database');

function getUpcomingEvents() {
  const db = openDatabase();

  try {
    return db.prepare(`
      SELECT id, title, description,
             event_date, event_time, location,
             max_capacity, published, cancelled,
             created_at
      FROM events
      WHERE published = 1 AND cancelled = 0
      ORDER BY event_date ASC, event_time ASC
    `).all();
  } finally {
    db.close();
  }
}

function findById(db, id) {
  return db.prepare(`
    SELECT id, title, description,
           event_date, event_time, location,
           max_capacity, published, cancelled,
           created_at
    FROM events
    WHERE id = ?
  `).get(id);
}

function getEventById(id) {
  const db = openDatabase();

  try {
    return findById(db, id);
  } finally {
    db.close();
  }
}

module.exports = {
  getUpcomingEvents,
  getEventById,
  findById,
};