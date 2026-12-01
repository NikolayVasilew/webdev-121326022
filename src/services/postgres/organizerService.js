const { query, withTransaction } = require('../../data/postgres/database');

const organizerRepository =
  require('../../data/postgres/organizerRepository');

const userRepository =
  require('../../data/postgres/userRepository');

const registrationRepository =
  require('../../data/postgres/registrationRepository');

const { BusinessError } = require('./eventService');

function validateEvent(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input)
  ) {
    throw new BusinessError(
      'INVALID_EVENT',
      'Invalid event data'
    );
  }

  const fields = [
    'title',
    'description',
    'event_date',
    'event_time',
    'location',
  ];

  for (const field of fields) {
    if (
      typeof input[field] !== 'string' ||
      !input[field].trim()
    ) {
      throw new BusinessError(
        'INVALID_EVENT',
        `Invalid field: ${field}`
      );
    }
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.event_date)
  ) {
    throw new BusinessError(
      'INVALID_EVENT',
      'Invalid event date'
    );
  }

  const date = new Date(
    `${input.event_date}T00:00:00Z`
  );

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== input.event_date
  ) {
    throw new BusinessError(
      'INVALID_EVENT',
      'Invalid calendar date'
    );
  }

  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(
      input.event_time
    )
  ) {
    throw new BusinessError(
      'INVALID_EVENT',
      'Invalid event time'
    );
  }

  if (
    !Number.isSafeInteger(input.max_capacity) ||
    input.max_capacity <= 0
  ) {
    throw new BusinessError(
      'INVALID_EVENT',
      'Capacity must be a positive integer'
    );
  }

  const published = input.published ?? 1;

  if (published !== 0 && published !== 1) {
    throw new BusinessError(
      'INVALID_EVENT',
      'Published must be 0 or 1'
    );
  }

  return {
    title: input.title.trim(),
    description: input.description.trim(),
    event_date: input.event_date,
    event_time: input.event_time,
    location: input.location.trim(),
    max_capacity: input.max_capacity,
    published,
  };
}

async function requireOrganizer(userId) {
  const user = await userRepository.findUserById(userId);

  if (!user || user.role !== 'admin') {
    throw new BusinessError(
      'FORBIDDEN',
      'Organizer access required'
    );
  }
}

async function requireOwnedEvent(db, userId, eventId) {
  const event = await organizerRepository.findEvent(
    db,
    eventId,
    true
  );

  if (!event) {
    throw new BusinessError(
      'EVENT_NOT_FOUND',
      'Event not found'
    );
  }

  if (event.organizer_id !== userId) {
    throw new BusinessError(
      'FORBIDDEN',
      'You do not own this event'
    );
  }

  return event;
}

async function listOrganizerEvents(userId) {
  await requireOrganizer(userId);

  return organizerRepository.findOwnedEvents(
    { query },
    userId
  );
}

async function createEvent(userId, input) {
  await requireOrganizer(userId);

  const event = validateEvent(input);

  return withTransaction(async db => {
    const eventId = await organizerRepository.createEvent(
      db,
      userId,
      event
    );

    return organizerRepository.findEvent(db, eventId);
  });
}

async function updateEvent(userId, eventId, input) {
  await requireOrganizer(userId);

  return withTransaction(async db => {
    const existing = await requireOwnedEvent(
      db,
      userId,
      eventId
    );

    if (existing.cancelled === 1) {
      throw new BusinessError(
        'EVENT_UNAVAILABLE',
        'Cancelled events cannot be edited'
      );
    }

    const event = validateEvent(input);

    const registered =
      await registrationRepository.countByEvent(
        db,
        eventId
      );

    if (event.max_capacity < registered) {
      throw new BusinessError(
        'CAPACITY_TOO_LOW',
        'Capacity cannot be below existing registrations'
      );
    }

    await organizerRepository.updateEvent(
      db,
      eventId,
      event
    );

    return organizerRepository.findEvent(db, eventId);
  });
}

async function cancelEvent(userId, eventId) {
  await requireOrganizer(userId);

  return withTransaction(async db => {
    await requireOwnedEvent(db, userId, eventId);

    await organizerRepository.cancelEvent(db, eventId);

    return organizerRepository.findEvent(db, eventId);
  });
}

module.exports = {
  listOrganizerEvents,
  createEvent,
  updateEvent,
  cancelEvent,
};
