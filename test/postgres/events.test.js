const {
  test,
  before,
  after,
} = require('node:test');

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const testUrl = process.env.TEST_DATABASE_URL;

if (!testUrl) {
  throw new Error('TEST_DATABASE_URL is required');
}

const url = new URL(testUrl);

if (
  url.protocol !== 'postgresql:' ||
  url.hostname !== '127.0.0.1' ||
  url.port !== '5433' ||
  url.pathname !== '/eventhub_test' ||
  url.username !== 'eventhub_test'
) {
  throw new Error('Unsafe PostgreSQL test database');
}

process.env.DATABASE_URL = testUrl;

const {
  query,
  closePool,
} = require('../../src/data/postgres/database');

const events = require(
  '../../src/services/postgres/eventService'
);

const organizers = require(
  '../../src/services/postgres/organizerService'
);

let memberId;
let adminId;
let secondMemberId;

const createdEvents = [];
const createdUsers = [];

const runId = randomUUID();

before(async () => {
  const result = await query(`
    SELECT current_database() AS name
  `);

  assert.equal(
    result.rows[0].name,
    'eventhub_test'
  );

  const users = await query(`
    SELECT id, role
    FROM users
    WHERE email IN ($1, $2)
  `, [
    'member@example.test',
    'admin@example.test'
  ]);

  memberId = users.rows.find(
    user => user.role === 'user'
  )?.id;

  adminId = users.rows.find(
    user => user.role === 'admin'
  )?.id;

  assert.ok(memberId);
  assert.ok(adminId);

  const second = await query(`
    INSERT INTO users
      (name, email, password_hash, role)
    VALUES ($1, $2, $3, $4)
    RETURNING id
  `, [
    'Second Test Member',
    `${runId}@example.test`,
    'unused-test-hash',
    'user'
  ]);

  secondMemberId = second.rows[0].id;

  createdUsers.push(secondMemberId);
});

after(async () => {
  try {
    for (const id of createdEvents) {
      await query(
        'DELETE FROM events WHERE id = $1',
        [id]
      );
    }

    for (const id of createdUsers) {
      await query(
        'DELETE FROM users WHERE id = $1',
        [id]
      );
    }
  } finally {
    await closePool();
  }
});

function eventInput(overrides = {}) {
  return {
    title: `PostgreSQL Test ${runId}`,
    description: 'Integration test event',
    event_date: '2099-12-20',
    event_time: '10:00',
    location: 'Test Hall',
    max_capacity: 3,
    published: 1,
    ...overrides
  };
}

async function createEvent(overrides = {}) {
  const event = await organizers.createEvent(
    adminId,
    eventInput(overrides)
  );

  assert.ok(event.id);

  createdEvents.push(event.id);

  return event;
}

test('PG-01 Organizer creates an event', async () => {
  const event = await createEvent();

  assert.equal(event.organizer_id, adminId);
  assert.equal(event.max_capacity, 3);

  const stored = await events.getEventDetails(
    event.id
  );

  assert.equal(stored.id, event.id);
});

test('PG-02 Organizer updates an event', async () => {
  const event = await createEvent();

  const updated = await organizers.updateEvent(
    adminId,
    event.id,
    eventInput({
      title: 'Updated PostgreSQL Event',
      max_capacity: 10
    })
  );

  assert.equal(
    updated.title,
    'Updated PostgreSQL Event'
  );

  assert.equal(updated.max_capacity, 10);
});

test('PG-03 Member cannot create events', async () => {
  await assert.rejects(
    () => organizers.createEvent(
      memberId,
      eventInput()
    ),
    { code: 'FORBIDDEN' }
  );
});

test('PG-04 Organizer cancels an event', async () => {
  const event = await createEvent();

  const cancelled = await organizers.cancelEvent(
    adminId,
    event.id
  );

  assert.equal(cancelled.cancelled, 1);

  const visible = await events.listUpcomingEvents();

  assert.ok(
    !visible.some(item => item.id === event.id)
  );
});

test('AC-21 PostgreSQL successful registration', async () => {
  const event = await createEvent();

  const before = await events.getAvailablePlaces(
    event.id
  );

  const result = await events.registerForEvent(
    memberId,
    event.id
  );

  assert.ok(result.registrationId);

  const after = await events.getAvailablePlaces(
    event.id
  );

  assert.equal(after, before - 1);

  const registrations =
    await events.listUserRegistrations(memberId);

  assert.ok(
    registrations.some(
      item => item.event_id === event.id
    )
  );
});

test('AC-22 PostgreSQL full event', async () => {
  const event = await createEvent({
    max_capacity: 1
  });

  await events.registerForEvent(
    memberId,
    event.id
  );

  await assert.rejects(
    () => events.registerForEvent(
      secondMemberId,
      event.id
    ),
    { code: 'EVENT_FULL' }
  );
});

test('AC-23 PostgreSQL duplicate registration', async () => {
  const event = await createEvent();

  await events.registerForEvent(
    memberId,
    event.id
  );

  await assert.rejects(
    () => events.registerForEvent(
      memberId,
      event.id
    ),
    { code: 'ALREADY_REGISTERED' }
  );
});

test('AC-24 PostgreSQL cancellation restores capacity', async () => {
  const event = await createEvent();

  const before = await events.getAvailablePlaces(
    event.id
  );

  const result = await events.registerForEvent(
    memberId,
    event.id
  );

  await events.cancelRegistration(
    memberId,
    result.registrationId
  );

  assert.equal(
    await events.getAvailablePlaces(event.id),
    before
  );

  const registrations =
    await events.listUserRegistrations(memberId);

  assert.ok(
    !registrations.some(
      item => item.event_id === event.id
    )
  );
});

test('AC-25 PostgreSQL unauthorized cancellation', async () => {
  const event = await createEvent();

  const result = await events.registerForEvent(
    memberId,
    event.id
  );

  await assert.rejects(
    () => events.cancelRegistration(
      secondMemberId,
      result.registrationId
    ),
    { code: 'FORBIDDEN' }
  );

  assert.equal(
    await events.getAvailablePlaces(event.id),
    2
  );
});

test('AC-27 PostgreSQL nonexistent records', async () => {
  await assert.rejects(
    () => events.registerForEvent(
      memberId,
      2147483647
    ),
    { code: 'EVENT_NOT_FOUND' }
  );

  await assert.rejects(
    () => events.cancelRegistration(
      memberId,
      2147483647
    ),
    { code: 'REGISTRATION_NOT_FOUND' }
  );
});

test('AC-29 PostgreSQL unpublished event', async () => {
  const event = await createEvent({
    published: 0
  });

  await assert.rejects(
    () => events.registerForEvent(
      memberId,
      event.id
    ),
    { code: 'EVENT_UNAVAILABLE' }
  );
});

test('AC-29 PostgreSQL cancelled event', async () => {
  const event = await createEvent();

  await organizers.cancelEvent(
    adminId,
    event.id
  );

  await assert.rejects(
    () => events.registerForEvent(
      memberId,
      event.id
    ),
    { code: 'EVENT_UNAVAILABLE' }
  );
});

test('PG-05 Capacity cannot be below registrations', async () => {
  const event = await createEvent();

  await events.registerForEvent(
    memberId,
    event.id
  );

  await events.registerForEvent(
    secondMemberId,
    event.id
  );

  await assert.rejects(
    () => organizers.updateEvent(
      adminId,
      event.id,
      eventInput({
        max_capacity: 1
      })
    ),
    { code: 'CAPACITY_TOO_LOW' }
  );
});

test(
  'AC-30 PostgreSQL concurrent registrations',
  { timeout: 30000 },
  async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const event = await createEvent({
        max_capacity: 1
      });

      const results = await Promise.allSettled([
        events.registerForEvent(
          memberId,
          event.id
        ),
        events.registerForEvent(
          secondMemberId,
          event.id
        )
      ]);

      const successful = results.filter(
        result => result.status === 'fulfilled'
      );

      const rejected = results.filter(
        result => result.status === 'rejected'
      );

      assert.equal(successful.length, 1);
      assert.equal(rejected.length, 1);

      assert.equal(
        rejected[0].reason.code,
        'EVENT_FULL'
      );

      const stored = await query(`
        SELECT COUNT(*)::integer AS count
        FROM registrations
        WHERE event_id = $1
      `, [event.id]);

      assert.equal(stored.rows[0].count, 1);

      assert.equal(
        await events.getAvailablePlaces(event.id),
        0
      );
    }
  }
);


test('PG-COV-01: Available places rejects missing event', async () => {
  await assert.rejects(
    () => events.getAvailablePlaces(2147483647),
    { code: 'EVENT_NOT_FOUND' }
  );
});

test('PG-COV-02: Organizer lists owned events', async () => {
  const event = await createEvent();

  const result = await organizers.listOrganizerEvents(adminId);

  assert.ok(result.some(item => item.id === event.id));
  assert.ok(result.every(item => item.organizer_id === adminId));
});

test('PG-COV-03: Missing organizer is rejected', async () => {
  await assert.rejects(
    () => organizers.listOrganizerEvents(2147483647),
    { code: 'FORBIDDEN' }
  );
});

test('PG-COV-04: Member cannot list organizer events', async () => {
  await assert.rejects(
    () => organizers.listOrganizerEvents(memberId),
    { code: 'FORBIDDEN' }
  );
});

const invalidEventInputs = [
  null,
  undefined,
  [],
  'invalid',
  eventInput({ title: 123 }),
  eventInput({ title: '   ' }),
  eventInput({ description: '' }),
  eventInput({ event_date: '20-12-2099' }),
  eventInput({ event_date: '2099-99-99' }),
  eventInput({ event_date: '2099-02-30' }),
  eventInput({ event_time: '25:00' }),
  eventInput({ max_capacity: 1.5 }),
  eventInput({ max_capacity: 0 }),
  eventInput({ max_capacity: -1 }),
  eventInput({ published: 2 }),
];

for (const [index, input] of invalidEventInputs.entries()) {
  test(`PG-COV-05.${index + 1}: Invalid event input`, async () => {
    await assert.rejects(
      () => organizers.createEvent(adminId, input),
      { code: 'INVALID_EVENT' }
    );
  });
}

test('PG-COV-06: Published defaults to 1', async () => {
  const event = await createEvent({ published: undefined });

  assert.equal(event.published, 1);
});

test('PG-COV-07: Cannot update nonexistent event', async () => {
  await assert.rejects(
    () => organizers.updateEvent(
      adminId,
      2147483647,
      eventInput()
    ),
    { code: 'EVENT_NOT_FOUND' }
  );
});

test('PG-COV-08: Cannot edit cancelled event', async () => {
  const event = await createEvent();

  await organizers.cancelEvent(adminId, event.id);

  await assert.rejects(
    () => organizers.updateEvent(
      adminId,
      event.id,
      eventInput()
    ),
    { code: 'EVENT_UNAVAILABLE' }
  );
});

test('PG-COV-09: Cannot manage another organizer event', async () => {
  const event = await createEvent();

  const result = await query(`
    INSERT INTO users
      (name, email, password_hash, role)
    VALUES ($1, $2, $3, $4)
    RETURNING id
  `, [
    'Second Organizer',
    `${randomUUID()}@example.test`,
    'unused-test-hash',
    'admin'
  ]);

  const otherAdminId = result.rows[0].id;

  createdUsers.push(otherAdminId);

  await assert.rejects(
    () => organizers.updateEvent(
      otherAdminId,
      event.id,
      eventInput()
    ),
    { code: 'FORBIDDEN' }
  );

  await assert.rejects(
    () => organizers.cancelEvent(
      otherAdminId,
      event.id
    ),
    { code: 'FORBIDDEN' }
  );
});

