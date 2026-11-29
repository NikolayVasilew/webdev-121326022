const { openDatabase } = require('../data/database');

const organizerRepository =
  require('../data/organizerRepository');

const userRepository =
  require('../data/userRepository');

const registrationRepository =
  require('../data/registrationRepository');

const { BusinessError } = require('./eventService');

function requireOrganizer(userId) {
  const user = userRepository.findUserById(userId);

  if (!user || user.role !== 'admin') {
    throw new BusinessError(
      'FORBIDDEN',
      'Organizer access required'
    );
  }
}

function requireOwnedEvent(db, userId, eventId) {
  const event = organizerRepository.findEvent(
    db,
    eventId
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

function listOrganizerEvents(userId) {
  requireOrganizer(userId);

  const db = openDatabase();

  try {
    return organizerRepository.findOwnedEvents(
      db,
      userId
    );
  } finally {
    db.close();
  }
}

function createEvent(userId, input) {
  requireOrganizer(userId);

  const event = validateEvent(input);
  const db = openDatabase();

  try {
    const transaction = db.transaction(() => {
      const eventId = organizerRepository.createEvent(
        db,
        userId,
        event
      );

      return organizerRepository.findEvent(
        db,
        eventId
      );
    });

    return transaction.immediate();
  } finally {
    db.close();
  }
}

function updateEvent(userId, eventId, input) {
  requireOrganizer(userId);

  const db = openDatabase();

  try {
    const transaction = db.transaction(() => {
      const existing = requireOwnedEvent(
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
        registrationRepository.countByEvent(
          db,
          eventId
        );

      if (event.max_capacity < registered) {
        throw new BusinessError(
          'CAPACITY_TOO_LOW',
          'Capacity cannot be below existing registrations'
        );
      }

      organizerRepository.updateEvent(
        db,
        eventId,
        event
      );

      return organizerRepository.findEvent(
        db,
        eventId
      );
    });

    return transaction.immediate();
  } finally {
    db.close();
  }
}

function cancelEvent(userId, eventId) {
  requireOrganizer(userId);

  const db = openDatabase();

  try {
    const transaction = db.transaction(() => {
      requireOwnedEvent(db, userId, eventId);

      organizerRepository.cancelEvent(
        db,
        eventId
      );

      return organizerRepository.findEvent(
        db,
        eventId
      );
    });

    return transaction.immediate();
  } finally {
    db.close();
  }
}

module.exports = {
  listOrganizerEvents,
  createEvent,
  updateEvent,
  cancelEvent,
};