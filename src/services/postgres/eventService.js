const {
  query,
  withTransaction,
} = require('../../data/postgres/database');

const eventRepository = require(
  '../../data/postgres/eventRepository'
);

const registrationRepository = require(
  '../../data/postgres/registrationRepository'
);

class BusinessError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'BusinessError';
    this.code = code;
  }
}

async function listUpcomingEvents() {
  return eventRepository.getUpcomingEvents();
}

async function getEventDetails(id) {
  return eventRepository.getEventById(id);
}

async function registerForEvent(userId, eventId) {
  return withTransaction(async (db) => {
    const event = await eventRepository.findById(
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

    if (event.published !== 1 || event.cancelled === 1) {
      throw new BusinessError(
        'EVENT_UNAVAILABLE',
        'This event is unavailable'
      );
    }

    const existing =
      await registrationRepository.findByUserAndEvent(
        db,
        userId,
        eventId
      );

    if (existing) {
      throw new BusinessError(
        'ALREADY_REGISTERED',
        'You are already registered for this event'
      );
    }

    const count =
      await registrationRepository.countByEvent(
        db,
        eventId
      );

    if (count >= event.max_capacity) {
      throw new BusinessError(
        'EVENT_FULL',
        'This event is full'
      );
    }

    const registrationId =
      await registrationRepository.create(
        db,
        userId,
        eventId
      );

    return {
      registrationId,
      userId,
      eventId,
      availablePlaces:
        event.max_capacity - count - 1,
    };
  });
}

async function cancelRegistration(
  userId,
  registrationId
) {
  return withTransaction(async (db) => {
    const registration =
      await registrationRepository.findById(
        db,
        registrationId,
        true
      );

    if (!registration) {
      throw new BusinessError(
        'REGISTRATION_NOT_FOUND',
        'Registration not found'
      );
    }

    if (registration.user_id !== userId) {
      throw new BusinessError(
        'FORBIDDEN',
        'You cannot cancel another member registration'
      );
    }

    await registrationRepository.remove(
      db,
      registrationId
    );

    return {
      registrationId,
      cancelled: true,
    };
  });
}

async function listUserRegistrations(userId) {
  return registrationRepository.findByUser(
    { query },
    userId
  );
}

async function getAvailablePlaces(eventId) {
  return withTransaction(async (db) => {
    const event = await eventRepository.findById(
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

    const count =
      await registrationRepository.countByEvent(
        db,
        eventId
      );

    return Math.max(
      0,
      event.max_capacity - count
    );
  });
}


function requireVisibleEvent(event) {
  if (
    !event ||
    event.published !== 1 ||
    event.cancelled === 1
  ) {
    throw new BusinessError(
      'EVENT_NOT_FOUND',
      'Event not found'
    );
  }

  return event;
}

async function getVisibleEventDetails(eventId) {
  const event = await getEventDetails(eventId);

  return requireVisibleEvent(event);
}

async function getVisibleAvailablePlaces(eventId) {
  return withTransaction(async (db) => {
    const event = requireVisibleEvent(
      await eventRepository.findById(
        db,
        eventId,
        true
      )
    );

    const count =
      await registrationRepository.countByEvent(
        db,
        eventId
      );

    return Math.max(
      0,
      event.max_capacity - count
    );
  });
}

module.exports = {
  getVisibleEventDetails,
  getVisibleAvailablePlaces,
  BusinessError,
  listUpcomingEvents,
  getEventDetails,
  registerForEvent,
  cancelRegistration,
  listUserRegistrations,
  getAvailablePlaces,
};
