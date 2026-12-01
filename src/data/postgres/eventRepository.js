const { query } = require('./database');

async function getUpcomingEvents() {
  const result = await query(`
    SELECT id, title, description,
           event_date, event_time, location,
           max_capacity, published, cancelled,
           created_at
    FROM events
    WHERE published = 1 AND cancelled = 0
    ORDER BY event_date ASC, event_time ASC
  `);

  return result.rows;
}

async function findById(db, id, lock = false) {
  const result = await db.query(`
    SELECT id, title, description,
           event_date, event_time, location,
           max_capacity, published, cancelled,
           created_at
    FROM events
    WHERE id = $1
    ${lock ? 'FOR UPDATE' : ''}
  `, [id]);

  return result.rows[0];
}

async function getEventById(id) {
  return findById({ query }, id);
}

module.exports = {
  getUpcomingEvents,
  getEventById,
  findById,
};
