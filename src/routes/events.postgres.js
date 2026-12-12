const express = require('express');
const path = require('path');
const eventService = require('../services/postgres/eventService');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const errorStatuses = {
  EVENT_NOT_FOUND: 404,
  REGISTRATION_NOT_FOUND: 404,
  FORBIDDEN: 403,
  EVENT_FULL: 409,
  ALREADY_REGISTERED: 409,
  EVENT_UNAVAILABLE: 409,
};

function parseId(value) {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);

  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
}

function invalidId(res) {
  return res.status(422).json({
    code: 'INVALID_ID',
    error: 'ID must be a positive integer',
  });
}

function handleError(res, err) {
  if (
    err instanceof eventService.BusinessError &&
    Object.hasOwn(errorStatuses, err.code)
  ) {
    return res.status(errorStatuses[err.code]).json({
      code: err.code,
      error: err.message,
    });
  }

  console.error('Event API error:', err);

  return res.status(500).json({
    error: 'Internal server error',
  });
}

// List upcoming events.
router.get('/api/events', requireAuth, async (req, res) => {
  try {
    const events = await eventService.listUpcomingEvents();

    return res.json({ events });
  } catch (err) {
    return handleError(res, err);
  }
});


// Retrieve visible event details.
router.get('/api/events/:id', requireAuth, async (req, res) => {
  const eventId = parseId(req.params.id);

  if (eventId === null) {
    return invalidId(res);
  }

  try {
    const event =
      await eventService.getVisibleEventDetails(eventId);

    return res.status(200).json({ event });
  } catch (err) {
    return handleError(res, err);
  }
});

// Retrieve available places for a visible event.
router.get(
  '/api/events/:id/available-places',
  requireAuth,
  async (req, res) => {
    const eventId = parseId(req.params.id);

    if (eventId === null) {
      return invalidId(res);
    }

    try {
      const availablePlaces =
        await eventService.getVisibleAvailablePlaces(
          eventId
        );

      return res.status(200).json({
        eventId,
        availablePlaces
      });
    } catch (err) {
      return handleError(res, err);
    }
  }
);

// Register for an event.
router.post(
  '/api/events/:id/registrations',
  requireAuth,
  async (req, res) => {
    const eventId = parseId(req.params.id);

    if (eventId === null) {
      return invalidId(res);
    }

    if (
      req.body !== undefined &&
      (
        req.body === null ||
        typeof req.body !== 'object' ||
        Array.isArray(req.body) ||
        Object.keys(req.body).length > 0
      )
    ) {
      return res.status(422).json({
        code: 'INVALID_BODY',
        error: 'Registration does not accept body fields',
      });
    }

    try {
      const userId = req.session.user.id;

      const registration = await eventService.registerForEvent(
        userId,
        eventId
      );

      return res.status(201).json({
        success: true,
        registration,
      });
    } catch (err) {
      return handleError(res, err);
    }
  }
);

// Cancel an existing registration.
router.delete(
  '/api/registrations/:id',
  requireAuth,
  async (req, res) => {
    const registrationId = parseId(req.params.id);

    if (registrationId === null) {
      return invalidId(res);
    }

    try {
      const userId = req.session.user.id;

      await eventService.cancelRegistration(
        userId,
        registrationId
      );

      return res.status(204).end();
    } catch (err) {
      return handleError(res, err);
    }
  }
);

// List registrations belonging to the current user.
router.get(
  '/api/my-registrations',
  requireAuth,
  async (req, res) => {
    try {
      const userId = req.session.user.id;

      const registrations =
        await eventService.listUserRegistrations(userId);

      return res.status(200).json({
        registrations,
      });
    } catch (err) {
      return handleError(res, err);
    }
  }
);

// Protected events page.
router.get('/events', requireAuth, async (req, res) => {
  return res.sendFile(
    path.join(__dirname, '..', '..', 'public', 'events.html')
  );
});

router.get('/my-registrations', requireAuth, async (req, res) => {
  return res.sendFile(
    path.join(
      __dirname,
      '..',
      '..',
      'public',
      'my-registrations.html'
    )
  );
});

module.exports = router;