function findOwnedEvents(db, organizerId) {
  return db.prepare(`
    SELECT *
    FROM events
    WHERE organizer_id = ?
    ORDER BY event_date ASC, event_time ASC
  `).all(organizerId);
}

function findEvent(db, eventId) {
  return db.prepare(`
    SELECT *
    FROM events
    WHERE id = ?
  `).get(eventId);
}

function createEvent(db, organizerId, event) {
  const result = db.prepare(`
    INSERT INTO events (
      title,
      description,
      event_date,
      event_time,
      location,
      max_capacity,
      published,
      organizer_id
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    event.title,
    event.description,
    event.event_date,
    event.event_time,
    event.location,
    event.max_capacity,
    event.published,
    organizerId
  );

  return Number(result.lastInsertRowid);
}

function updateEvent(db, eventId, event) {
  return db.prepare(`
    UPDATE events
    SET title = ?,
        description = ?,
        event_date = ?,
        event_time = ?,
        location = ?,
        max_capacity = ?,
        published = ?
    WHERE id = ?
  `).run(
    event.title,
    event.description,
    event.event_date,
    event.event_time,
    event.location,
    event.max_capacity,
    event.published,
    eventId
  ).changes;
}

function cancelEvent(db, eventId) {
  return db.prepare(`
    UPDATE events
    SET cancelled = 1
    WHERE id = ?
  `).run(eventId).changes;
}

module.exports = {
  findOwnedEvents,
  findEvent,
  createEvent,
  updateEvent,
  cancelEvent,
};