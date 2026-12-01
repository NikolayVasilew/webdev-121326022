async function findById(db, registrationId, lock = false) {
  const result = await db.query(`
    SELECT id, user_id, event_id, created_at
    FROM registrations
    WHERE id = $1
    ${lock ? 'FOR UPDATE' : ''}
  `, [registrationId]);

  return result.rows[0];
}

async function findByUserAndEvent(db, userId, eventId) {
  const result = await db.query(`
    SELECT id, user_id, event_id, created_at
    FROM registrations
    WHERE user_id = $1 AND event_id = $2
  `, [userId, eventId]);

  return result.rows[0];
}

async function countByEvent(db, eventId) {
  const result = await db.query(`
    SELECT COUNT(*) AS count
    FROM registrations
    WHERE event_id = $1
  `, [eventId]);

  return Number(result.rows[0].count);
}

async function create(db, userId, eventId) {
  const result = await db.query(`
    INSERT INTO registrations (user_id, event_id)
    VALUES ($1, $2)
    RETURNING id
  `, [userId, eventId]);

  return result.rows[0].id;
}

async function remove(db, registrationId) {
  const result = await db.query(`
    DELETE FROM registrations
    WHERE id = $1
  `, [registrationId]);

  return result.rowCount;
}

async function findByUser(db, userId) {
  const result = await db.query(`
    SELECT
      r.id,
      r.user_id,
      r.event_id,
      r.created_at,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.location,
      e.max_capacity,
      e.published,
      e.cancelled
    FROM registrations r
    INNER JOIN events e ON e.id = r.event_id
    WHERE r.user_id = $1
    ORDER BY e.event_date ASC, e.event_time ASC
  `, [userId]);

  return result.rows;
}

module.exports = {
  findById,
  findByUserAndEvent,
  countByEvent,
  create,
  remove,
  findByUser,
};
