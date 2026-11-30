const express = require('express');

const path = require('path');

const organizerService =
  require('../services/organizerService');

const { BusinessError } =
  require('../services/eventService');

const { requireOrganizer } =
  require('../middleware/auth');

const router = express.Router();

const errorStatuses = {
  FORBIDDEN: 403,
  EVENT_NOT_FOUND: 404,
  EVENT_UNAVAILABLE: 409,
  CAPACITY_TOO_LOW: 409,
  INVALID_EVENT: 422,
};

function handleError(res, error) {
  if (
    error instanceof BusinessError &&
    Object.hasOwn(errorStatuses, error.code)
  ) {
    return res.status(
      errorStatuses[error.code]
    ).json({
      code: error.code,
      error: error.message,
    });
  }

  console.error('Organizer API error:', error);

  return res.status(500).json({
    error: 'Internal server error',
  });
}

function parseId(value) {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);

  return Number.isSafeInteger(id) ? id : null;
}

function invalidId(res) {
  return res.status(422).json({
    code: 'INVALID_ID',
    error: 'Invalid event ID',
  });
}

router.get(
  '/api/organizer/events',
  requireOrganizer,
  (req, res) => {
    try {
      const events =
        organizerService.listOrganizerEvents(
          req.session.user.id
        );

      return res.json({ events });
    } catch (error) {
      return handleError(res, error);
    }
  }
);

router.post(
  '/api/organizer/events',
  requireOrganizer,
  (req, res) => {
    try {
      const event = organizerService.createEvent(
        req.session.user.id,
        req.body
      );

      return res.status(201).json({ event });
    } catch (error) {
      return handleError(res, error);
    }
  }
);

router.put(
  '/api/organizer/events/:id',
  requireOrganizer,
  (req, res) => {
    const eventId = parseId(req.params.id);

    if (eventId === null) {
      return invalidId(res);
    }

    try {
      const event = organizerService.updateEvent(
        req.session.user.id,
        eventId,
        req.body
      );

      return res.json({ event });
    } catch (error) {
      return handleError(res, error);
    }
  }
);

router.delete(
  '/api/organizer/events/:id',
  requireOrganizer,
  (req, res) => {
    const eventId = parseId(req.params.id);

    if (eventId === null) {
      return invalidId(res);
    }

    try {
      const event = organizerService.cancelEvent(
        req.session.user.id,
        eventId
      );

      return res.json({ event });
    } catch (error) {
      return handleError(res, error);
    }
  }
);

router.get(
  '/organizer/events',
  requireOrganizer,
  (req, res) => {
    return res.sendFile(
      path.join(
        __dirname,
        '..',
        '..',
        'public',
        'organizer-events.html'
      )
    );
  }
);

module.exports = router;