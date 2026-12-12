
const { test } = require('node:test');
const assert = require('node:assert/strict');

const events = require(
  '../../src/services/postgres/eventService'
);

const recommendations = require(
  '../../src/services/postgres/recommendationService'
);

const gemini = require(
  '../../src/clients/geminiClient'
);

function event(id, overrides = {}) {
  return {
    id,
    title: `Event ${id}`,
    description: 'Test event',
    event_date: '2099-12-20',
    event_time: '10:00',
    published: 1,
    cancelled: 0,
    max_capacity: 10,
    ...overrides
  };
}

function setup(t, items, registrations = [], capacity = 5) {
  t.mock.method(
    events,
    'listUpcomingEvents',
    async () => items
  );

  t.mock.method(
    events,
    'listUserRegistrations',
    async () => registrations
  );

  t.mock.method(
    events,
    'getAvailablePlaces',
    async id => typeof capacity === 'function'
      ? capacity(id)
      : capacity
  );
}

function client(result) {
  return {
    generateRecommendations: async () => result
  };
}

test('REC-01: Filter ineligible events and sort results', async (t) => {
  setup(t, [
    event(3),
    event(2),
    event(1, { event_date: '2099-12-19' }),
    event(4, { published: 0 }),
    event(5, { cancelled: 1 }),
    event(6, { event_date: '2000-01-01' }),
    event(7),
    event(8)
  ], [
    { event_id: 7 }
  ], id => id === 8 ? 0 : 5);

  const result = await recommendations.getEligibleEvents(1);

  assert.deepEqual(
    result.map(item => item.id),
    [1, 2, 3]
  );

  assert.ok(result.every(item => item.availablePlaces === 5));
});

test('REC-02: Fallback returns at most three events', () => {
  const result = recommendations.fallbackRecommendations([
    event(1),
    event(2),
    event(3),
    event(4)
  ]);

  assert.equal(result.source, 'fallback');
  assert.equal(result.recommendations.length, 3);
});

test('REC-03: Invalid model response', () => {
  for (const result of [null, {}, { eventIds: 'invalid' }]) {
    assert.throws(
      () => recommendations.validateModelResponse(
        result,
        [event(1)]
      ),
      { message: 'INVALID_MODEL_RESPONSE' }
    );
  }
});

test('REC-04: Invalid recommendation count', () => {
  for (const eventIds of [[], [1, 2, 3, 4]]) {
    assert.throws(
      () => recommendations.validateModelResponse(
        { eventIds },
        [event(1)]
      ),
      { message: 'INVALID_RECOMMENDATION_COUNT' }
    );
  }
});

test('REC-05: Duplicate event IDs', () => {
  assert.throws(
    () => recommendations.validateModelResponse(
      { eventIds: [1, 1] },
      [event(1)]
    ),
    { message: 'DUPLICATE_EVENT_IDS' }
  );
});

test('REC-06: Invalid event IDs', () => {
  for (const id of ['1', 1.5, 999]) {
    assert.throws(
      () => recommendations.validateModelResponse(
        { eventIds: [id] },
        [event(1)]
      ),
      { message: 'INVALID_EVENT_ID' }
    );
  }
});

test('REC-07: Valid model response', () => {
  const result = recommendations.validateModelResponse(
    { eventIds: [2, 1] },
    [event(1), event(2)]
  );

  assert.deepEqual(
    result.map(item => item.id),
    [2, 1]
  );
});

test('REC-08: No eligible events', async (t) => {
  setup(t, []);

  let calls = 0;

  const result = await recommendations.getRecommendations(1, {
    client: {
      generateRecommendations: async () => {
        calls++;
        return { eventIds: [1] };
      }
    }
  });

  assert.equal(calls, 0);

  assert.deepEqual(result, {
    source: 'fallback',
    recommendations: []
  });
});

test('AC-13 REC-09: Successful AI recommendations', async (t) => {
  setup(t, [event(1), event(2)]);

  const result = await recommendations.getRecommendations(1, {
    client: client({ eventIds: [2, 1] })
  });

  assert.equal(result.source, 'gemini');

  assert.deepEqual(
    result.recommendations.map(item => item.id),
    [2, 1]
  );
});

test('AC-14 REC-10: Model failure uses fallback', async (t) => {
  setup(t, [event(1)]);

  const result = await recommendations.getRecommendations(1, {
    client: {
      generateRecommendations: async () => {
        throw new Error('Model unavailable');
      }
    }
  });

  assert.equal(result.source, 'fallback');
  assert.equal(result.recommendations[0].id, 1);
});

test('AC-14 REC-11: Invalid model output uses fallback', async (t) => {
  setup(t, [event(1)]);

  const result = await recommendations.getRecommendations(1, {
    client: client({ eventIds: [999] })
  });

  assert.equal(result.source, 'fallback');
});

test('REC-12: Event becomes unavailable during AI request', async (t) => {
  const items = [event(1), event(2)];

  setup(t, items);

  const result = await recommendations.getRecommendations(1, {
    client: {
      generateRecommendations: async () => {
        items[0].cancelled = 1;

        return { eventIds: [1] };
      }
    }
  });

  assert.equal(result.source, 'fallback');
  assert.equal(result.recommendations[0].id, 2);
});

test('REC-13: Partially available recommendations', async (t) => {
  const items = [event(1), event(2)];

  setup(t, items);

  const result = await recommendations.getRecommendations(1, {
    client: {
      generateRecommendations: async () => {
        items[0].cancelled = 1;

        return { eventIds: [1, 2] };
      }
    }
  });

  assert.equal(result.source, 'gemini');

  assert.deepEqual(
    result.recommendations.map(item => item.id),
    [2]
  );
});

test('REC-14: Model receives only public event fields', async (t) => {
  setup(t, [
    event(1, {
      organizer_id: 42,
      privateEmail: 'private@example.test'
    })
  ]);

  let receivedInput;

  const result = await recommendations.getRecommendations(1, {
    client: {
      generateRecommendations: async input => {
        receivedInput = input;
        return { eventIds: [1] };
      }
    }
  });

  assert.ok(Array.isArray(receivedInput));
  assert.equal(receivedInput.length, 1);

  assert.deepEqual(
    Object.keys(receivedInput[0]).sort(),
    [
      'availablePlaces',
      'date',
      'description',
      'id',
      'time',
      'title'
    ]
  );

  assert.equal(result.source, 'gemini');
  assert.equal(result.recommendations[0].id, 1);
});

test('REC-15: Default model client', async (t) => {
  setup(t, [event(1)]);

  t.mock.method(
    gemini,
    'generateRecommendations',
    async () => ({ eventIds: [1] })
  );

  const result = await recommendations.getRecommendations(1);

  assert.equal(result.source, 'gemini');
});
