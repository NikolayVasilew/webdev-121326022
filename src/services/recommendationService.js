const eventService = require('./eventService');

const geminiClient = require(
  '../clients/geminiClient'
);

const MAX_RECOMMENDATIONS = 3;

function getEligibleEvents(userId) {
  const events =
    eventService.listUpcomingEvents();

  const registrations =
    eventService.listUserRegistrations(userId);

  const registeredIds = new Set(
    registrations.map(
      registration => registration.event_id
    )
  );

  const now = new Date();

  return events
    .filter(event => {
      const startsAt = new Date(
        `${event.event_date}T${event.event_time}`
      );

      return (
        event.published === 1 &&
        event.cancelled === 0 &&
        startsAt > now &&
        !registeredIds.has(event.id)
      );
    })

    .map(event => ({
      ...event,

      availablePlaces:
        eventService.getAvailablePlaces(event.id),
    }))

    .filter(event => event.availablePlaces > 0)

    .sort((a, b) => {
      const dateA =
        `${a.event_date}T${a.event_time}`;

      const dateB =
        `${b.event_date}T${b.event_time}`;

      return (
        dateA.localeCompare(dateB) ||
        a.id - b.id
      );
    });
}

function fallbackRecommendations(events) {
  return {
    source: 'fallback',

    recommendations: events.slice(
      0,
      MAX_RECOMMENDATIONS
    ),
  };
}

function validateModelResponse(result, events) {
  if (
    !result ||
    !Array.isArray(result.eventIds)
  ) {
    throw new Error('INVALID_MODEL_RESPONSE');
  }

  const ids = result.eventIds;

  if (
    ids.length === 0 ||
    ids.length > MAX_RECOMMENDATIONS
  ) {
    throw new Error('INVALID_RECOMMENDATION_COUNT');
  }

  if (new Set(ids).size !== ids.length) {
    throw new Error('DUPLICATE_EVENT_IDS');
  }

  const eventsById = new Map(
    events.map(event => [event.id, event])
  );

  return ids.map(id => {
    if (
      !Number.isSafeInteger(id) ||
      !eventsById.has(id)
    ) {
      throw new Error('INVALID_EVENT_ID');
    }

    return eventsById.get(id);
  });
}

async function getRecommendations(
  userId,
  {
    client = geminiClient,
  } = {}
) {
  const events = getEligibleEvents(userId);

  if (events.length === 0) {
    return fallbackRecommendations(events);
  }

  try {
    // Send only public event information.
    const modelInput = events.map(event => ({
      id: event.id,
      title: event.title,
      description: event.description,
      date: event.event_date,
      time: event.event_time,
      availablePlaces: event.availablePlaces,
    }));

    const result =
      await client.generateRecommendations(
        modelInput
      );

    const recommendations =
      validateModelResponse(result, events);

    // Recheck eligibility after the external call.
    const currentEvents =
      getEligibleEvents(userId);

    const currentById = new Map(
      currentEvents.map(event => [
        event.id,
        event,
      ])
    );

    const stillAvailable = recommendations
      .map(event => currentById.get(event.id))
      .filter(Boolean);

    if (stillAvailable.length === 0) {
      return fallbackRecommendations(
        currentEvents
      );
    }

    return {
      source: 'gemini',

      recommendations: stillAvailable,
    };
  } catch (error) {
    // The application remains usable when AI fails.
    return fallbackRecommendations(
      getEligibleEvents(userId)
    );
  }
}

module.exports = {
  getRecommendations,
  getEligibleEvents,
  fallbackRecommendations,
  validateModelResponse,
};