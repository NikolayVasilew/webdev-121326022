function findById(db, registrationId) {
  return db.prepare(`
    SELECT id, user_id, event_id, created_at
    FROM registrations
    WHERE id = ?
  `).get(registrationId);
}

function findByUserAndEvent(db, userId, eventId) {
  return db.prepare(`
    SELECT id, user_id, event_id, created_at
    FROM registrations
    WHERE user_id = ? AND event_id = ?
  `).get(userId, eventId);
}

function countByEvent(db, eventId) {
  return db.prepare(`
    SELECT COUNT(*) AS count
    FROM registrations
    WHERE event_id = ?
  `).get(eventId).count;
}

function create(db, userId, eventId) {
  const result = db.prepare(`
    INSERT INTO registrations (user_id, event_id)
    VALUES (?, ?)
  `).run(userId, eventId);

  return Number(result.lastInsertRowid);
}

function remove(db, registrationId) {
  return db.prepare(`
    DELETE FROM registrations
    WHERE id = ?
  `).run(registrationId).changes;
}

function findByUser(db, userId) {
  return db.prepare(`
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
    WHERE r.user_id = ?
    ORDER BY e.event_date ASC, e.event_time ASC
  `).all(userId);
}

module.exports = {
  findById,
  findByUserAndEvent,
  countByEvent,
  create,
  remove,
  findByUser,
};