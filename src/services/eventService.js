const { openDatabase } = require('../data/database');
const eventRepository = require('../data/eventRepository');
const registrationRepository = require('../data/registrationRepository');

class BusinessError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'BusinessError';
    this.code = code;
  }
}

function listUpcomingEvents() {
  return eventRepository.getUpcomingEvents();
}

function getEventDetails(id) {
  return eventRepository.getEventById(id);
}

function registerForEvent(userId, eventId) {
  const db = openDatabase();

  try {
    const transaction = db.transaction(() => {
      const event = eventRepository.findById(db, eventId);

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
        registrationRepository.findByUserAndEvent(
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

      const count = registrationRepository.countByEvent(
        db,
        eventId
      );

      if (count >= event.max_capacity) {
        throw new BusinessError(
          'EVENT_FULL',
          'This event is full'
        );
      }

      const registrationId = registrationRepository.create(
        db,
        userId,
        eventId
      );

      return {
        registrationId,
        userId,
        eventId,
        availablePlaces: event.max_capacity - count - 1,
      };
    });

    return transaction.immediate();
  } finally {
    db.close();
  }
}

function cancelRegistration(userId, registrationId) {
  const db = openDatabase();

  try {
    const transaction = db.transaction(() => {
      const registration =
        registrationRepository.findById(
          db,
          registrationId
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

      registrationRepository.remove(
        db,
        registrationId
      );

      return {
        registrationId,
        cancelled: true,
      };
    });

    return transaction.immediate();
  } finally {
    db.close();
  }
}

function listUserRegistrations(userId) {
  const db = openDatabase();

  try {
    return registrationRepository.findByUser(
      db,
      userId
    );
  } finally {
    db.close();
  }
}

function getAvailablePlaces(eventId) {
  const db = openDatabase();

  try {
    const transaction = db.transaction(() => {
      const event = eventRepository.findById(
        db,
        eventId
      );

      if (!event) {
        throw new BusinessError(
          'EVENT_NOT_FOUND',
          'Event not found'
        );
      }

      const count = registrationRepository.countByEvent(
        db,
        eventId
      );

      return Math.max(
        0,
        event.max_capacity - count
      );
    });

    return transaction();
  } finally {
    db.close();
  }
}

module.exports = {
  BusinessError,
  listUpcomingEvents,
  getEventDetails,
  registerForEvent,
  cancelRegistration,
  listUserRegistrations,
  getAvailablePlaces,
};
