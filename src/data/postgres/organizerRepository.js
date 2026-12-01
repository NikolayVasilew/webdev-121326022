async function findOwnedEvents(db, organizerId) {
  const result = await db.query(`
    SELECT *
    FROM events
    WHERE organizer_id = $1
    ORDER BY event_date ASC, event_time ASC
  `, [organizerId]);

  return result.rows;
}

async function findEvent(db, eventId, lock = false) {
  const result = await db.query(`
    SELECT *
    FROM events
    WHERE id = $1
    ${lock ? 'FOR UPDATE' : ''}
  `, [eventId]);

  return result.rows[0];
}

async function createEvent(db, organizerId, event) {
  const result = await db.query(`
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
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING id
  `, [
    event.title,
    event.description,
    event.event_date,
    event.event_time,
    event.location,
    event.max_capacity,
    event.published,
    organizerId
  ]);

  return result.rows[0].id;
}

async function updateEvent(db, eventId, event) {
  const result = await db.query(`
    UPDATE events
    SET title = $1,
        description = $2,
        event_date = $3,
        event_time = $4,
        location = $5,
        max_capacity = $6,
        published = $7
    WHERE id = $8
  `, [
    event.title,
    event.description,
    event.event_date,
    event.event_time,
    event.location,
    event.max_capacity,
    event.published,
    eventId
  ]);

  return result.rowCount;
}

async function cancelEvent(db, eventId) {
  const result = await db.query(`
    UPDATE events
    SET cancelled = 1
    WHERE id = $1
  `, [eventId]);

  return result.rowCount;
}

module.exports = {
  findOwnedEvents,
  findEvent,
  createEvent,
  updateEvent,
  cancelEvent,
};
