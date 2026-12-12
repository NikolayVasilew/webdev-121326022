
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const testUrl = process.env.TEST_DATABASE_URL;

assert.ok(testUrl, 'TEST_DATABASE_URL is required');

const url = new URL(testUrl);

assert.equal(url.protocol, 'postgresql:');
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.port, '5433');
assert.equal(url.pathname, '/eventhub_test');
assert.equal(url.username, 'eventhub_test');

process.env.DATABASE_URL = testUrl;
process.env.SESSION_SECRET = 'local-http-test-only';
process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = '';
process.env.GOOGLE_CLIENT_ID = 'test-client';
process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
process.env.GOOGLE_CALLBACK_URL =
  'http://localhost:3000/auth/google/callback';

const { app } = require('../../src/server.postgres');

const {
  query,
  closePool
} = require('../../src/data/postgres/database');

const {
  migrateDatabase
} = require('../../src/data/postgres/migrate');

const eventService = require(
  '../../src/services/postgres/eventService'
);

const organizerService = require(
  '../../src/services/postgres/organizerService'
);

const clubService = require(
  '../../src/services/postgres/clubService'
);

const authService = require(
  '../../src/services/postgres/authService'
);

const recommendationService = require(
  '../../src/services/postgres/recommendationService'
);

const googleService = require(
  '../../src/services/postgres/googleOAuthService'
);

const oauthRepository = require(
  '../../src/data/postgres/oauthRepository'
);

let server;
let baseUrl;
let memberCookie;
let adminCookie;
let eventId;
let registrationId;

const createdEvents = [];

async function request(path, options = {}) {
  const {
    cookie,
    body,
    headers = {},
    ...rest
  } = options;

  return fetch(`${baseUrl}${path}`, {
    redirect: 'manual',
    ...rest,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...headers
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {})
  });
}

async function login(email, password) {
  const response = await request('/api/login', {
    method: 'POST',
    body: { email, password }
  });

  assert.equal(response.status, 200);

  const cookie = response.headers.get('set-cookie');

  assert.ok(cookie);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);

  return cookie.split(';')[0];
}

function eventInput(overrides = {}) {
  return {
    title: `HTTP Test ${randomUUID()}`,
    description: 'Automated integration test',
    event_date: '2099-12-20',
    event_time: '12:00',
    location: 'Test Hall',
    max_capacity: 1,
    published: 1,
    ...overrides
  };
}

before(async () => {
  await migrateDatabase();

  app.locals.databaseReady = true;

  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', resolve);
  });

  baseUrl =
    `http://127.0.0.1:${server.address().port}`;

  memberCookie = await login(
    'member@example.test',
    'LocalTestMember123!'
  );

  adminCookie = await login(
    'admin@example.test',
    'LocalTestAdmin123!'
  );
});

after(async () => {
  try {
    for (const id of createdEvents) {
      await query(
        'DELETE FROM events WHERE id = $1',
        [id]
      );
    }
  } finally {
    try {
      if (server) {
        await new Promise(resolve =>
          server.close(resolve)
        );
      }
    } finally {
      await closePool();
    }
  }
});

test('HTTP-01: Login page is accessible', async () => {
  const response = await request('/login');

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get('content-type'),
    /text\/html/
  );
});

test('HTTP-02: Anonymous home redirects to login', async () => {
  const response = await request('/');

  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/login');
});

test('AC-1 HTTP-03: Authenticated home redirects to events', async () => {
  const response = await request('/', {
    cookie: memberCookie
  });

  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/events');
});

test('AC-2 HTTP-04: Invalid login is rejected', async () => {
  const response = await request('/api/login', {
    method: 'POST',
    body: {
      email: 'member@example.test',
      password: 'wrong-password'
    }
  });

  assert.equal(response.status, 401);
});

test('HTTP-05: Current user is returned', async () => {
  const response = await request('/api/me', {
    cookie: memberCookie
  });

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(data.user.role, 'user');
  assert.equal('password_hash' in data.user, false);
});

test('HTTP-06: Anonymous current user is rejected', async () => {
  const response = await request('/api/me');

  assert.equal(response.status, 401);
});

for (const path of [
  '/events',
  '/my-registrations',
  '/clubs',
  '/recommendations'
]) {
  test(`HTTP-PAGE: ${path}`, async () => {
    const response = await request(path, {
      cookie: memberCookie
    });

    assert.equal(response.status, 200);

    assert.match(
      response.headers.get('content-type'),
      /text\/html/
    );
  });

  test(`HTTP-PAGE-AUTH: ${path}`, async () => {
    const response = await request(path);

    assert.equal(response.status, 302);

    assert.equal(
      response.headers.get('location'),
      '/login'
    );
  });
}

for (const [path, key] of [
  ['/api/events', 'events'],
  ['/api/clubs', 'clubs'],
  ['/api/my-registrations', 'registrations']
]) {
  test(`HTTP-API: ${path}`, async () => {
    const response = await request(path, {
      cookie: memberCookie
    });

    assert.equal(response.status, 200);

    const data = await response.json();

    assert.ok(Array.isArray(data[key]));
  });

  test(`HTTP-API-AUTH: ${path}`, async () => {
    const response = await request(path);

    assert.equal(response.status, 401);
  });
}

test('AC-14 HTTP-07: Recommendations use fallback', async () => {
  const response = await request('/api/recommendations', {
    cookie: memberCookie
  });

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(data.source, 'fallback');
  assert.ok(Array.isArray(data.recommendations));
});

test('HTTP-08: Member cannot manage events', async () => {
  const response = await request('/api/organizer/events', {
    cookie: memberCookie
  });

  assert.equal(response.status, 403);
});

test('HTTP-09: Member cannot open organizer page', async () => {
  const response = await request('/organizer/events', {
    cookie: memberCookie
  });

  assert.equal(response.status, 403);
});

test('HTTP-10: Organizer page is accessible', async () => {
  const response = await request('/organizer/events', {
    cookie: adminCookie
  });

  assert.equal(response.status, 200);
});

test('HTTP-11: Organizer lists events', async () => {
  const response = await request('/api/organizer/events', {
    cookie: adminCookie
  });

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.ok(Array.isArray(data.events));
});

test('AC-8 HTTP-12: Organizer creates event', async () => {
  const response = await request('/api/organizer/events', {
    method: 'POST',
    cookie: adminCookie,
    body: eventInput()
  });

  assert.equal(response.status, 201);

  const data = await response.json();

  eventId = data.event.id;
  createdEvents.push(eventId);

  assert.ok(eventId);
});

test('AC-9 HTTP-13: Organizer updates event', async () => {
  const response = await request(
    `/api/organizer/events/${eventId}`,
    {
      method: 'PUT',
      cookie: adminCookie,
      body: eventInput({
        title: 'Updated HTTP test event'
      })
    }
  );

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(
    data.event.title,
    'Updated HTTP test event'
  );
});

test('AC-4 AC-21 HTTP-14: Member registers for event', async () => {
  const response = await request(
    `/api/events/${eventId}/registrations`,
    {
      method: 'POST',
      cookie: memberCookie,
      body: {}
    }
  );

  assert.equal(response.status, 201);

  const data = await response.json();

  registrationId = data.registration.registrationId;

  assert.ok(registrationId);
  assert.equal(data.registration.availablePlaces, 0);
});

test('AC-6 AC-23 HTTP-15: Duplicate registration is rejected', async () => {
  const response = await request(
    `/api/events/${eventId}/registrations`,
    {
      method: 'POST',
      cookie: memberCookie
    }
  );

  assert.equal(response.status, 409);

  const data = await response.json();

  assert.equal(data.code, 'ALREADY_REGISTERED');
});

test('HTTP-16: Registration belongs to current user', async () => {
  const response = await request('/api/my-registrations', {
    cookie: memberCookie
  });

  const data = await response.json();

  assert.equal(response.status, 200);

  assert.ok(
    data.registrations.some(
      item => item.id === registrationId
    )
  );
});

test('AC-25 HTTP-17: Another user cannot cancel registration', async () => {
  const response = await request(
    `/api/registrations/${registrationId}`,
    {
      method: 'DELETE',
      cookie: adminCookie
    }
  );

  assert.equal(response.status, 403);
});

test('AC-26 HTTP-18: Anonymous cancellation is rejected', async () => {
  const response = await request(
    `/api/registrations/${registrationId}`,
    {
      method: 'DELETE'
    }
  );

  assert.equal(response.status, 401);
});

test('AC-7 AC-24 HTTP-19: Owner cancels registration', async () => {
  const response = await request(
    `/api/registrations/${registrationId}`,
    {
      method: 'DELETE',
      cookie: memberCookie
    }
  );

  assert.equal(response.status, 204);
});

test('AC-28 HTTP-20: Invalid registration body', async () => {
  const response = await request(
    `/api/events/${eventId}/registrations`,
    {
      method: 'POST',
      cookie: memberCookie,
      body: { userId: 999 }
    }
  );

  assert.equal(response.status, 422);
});

for (const id of ['abc', '0', '2147483648']) {
  test(`HTTP-ID: Reject invalid ID ${id}`, async () => {
    for (const [path, method, cookie] of [
      [
        `/api/events/${id}/registrations`,
        'POST',
        memberCookie
      ],
      [
        `/api/registrations/${id}`,
        'DELETE',
        memberCookie
      ],
      [
        `/api/organizer/events/${id}`,
        'PUT',
        adminCookie
      ],
      [
        `/api/organizer/events/${id}`,
        'DELETE',
        adminCookie
      ]
    ]) {
      const response = await request(path, {
        method,
        cookie
      });

      assert.equal(response.status, 422);
    }
  });
}

test('AC-27 HTTP-21: Missing event returns 404', async () => {
  const response = await request(
    '/api/events/2147483647/registrations',
    {
      method: 'POST',
      cookie: memberCookie
    }
  );

  assert.equal(response.status, 404);
});

test('HTTP-22: Invalid event returns 422', async () => {
  const response = await request('/api/organizer/events', {
    method: 'POST',
    cookie: adminCookie,
    body: {}
  });

  assert.equal(response.status, 422);
});

test('AC-11 HTTP-23: Organizer cancels event', async () => {
  const response = await request(
    `/api/organizer/events/${eventId}`,
    {
      method: 'DELETE',
      cookie: adminCookie
    }
  );

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(data.event.cancelled, 1);
});

test('AC-11 AC-29 HTTP-24: Cancelled event rejects registration', async () => {
  const response = await request(
    `/api/events/${eventId}/registrations`,
    {
      method: 'POST',
      cookie: memberCookie
    }
  );

  assert.equal(response.status, 409);
});


for (const [service, method, path, role] of [
  [
    eventService,
    'listUpcomingEvents',
    '/api/events',
    'member'
  ],
  [
    clubService,
    'listClubs',
    '/api/clubs',
    'member'
  ],
  [
    organizerService,
    'listOrganizerEvents',
    '/api/organizer/events',
    'admin'
  ],
  [
    recommendationService,
    'getRecommendations',
    '/api/recommendations',
    'member'
  ],
  [
    oauthRepository,
    'findByUserId',
    '/api/auth/google/status',
    'member'
  ]
]) {
  test(`HTTP-ERROR: ${path}`, async t => {
    const cookie =
      role === 'admin'
        ? adminCookie
        : memberCookie;

    assert.ok(cookie, 'Session cookie is required');

    const mockedMethod = t.mock.method(
      service,
      method,
      async () => {
        throw new Error('Internal test failure');
      }
    );

    const response = await request(path, {
      cookie
    });

    assert.equal(response.status, 500);

    assert.doesNotMatch(
      await response.text(),
      /Internal test failure/
    );

    assert.equal(
      mockedMethod.mock.callCount(),
      1
    );
  });
}


test('HTTP-25: Authentication failure is sanitized', async t => {
  t.mock.method(
    authService,
    'authenticateUser',
    async () => {
      throw new Error('Internal test failure');
    }
  );

  const response = await request('/api/login', {
    method: 'POST',
    body: {
      email: 'member@example.test',
      password: 'test'
    }
  });

  assert.equal(response.status, 500);

  assert.deepEqual(await response.json(), {
    error: 'Internal server error'
  });
});

test('HTTP-26: Google status and CSRF token', async () => {
  const response = await request('/api/auth/google/status', {
    cookie: memberCookie
  });

  assert.equal(response.status, 200);

  const data = await response.json();

  assert.equal(data.canLink, true);
  assert.equal(data.configured, true);
  assert.ok(data.csrfToken);
});

test('HTTP-27: Anonymous Google linking is rejected', async () => {
  const response = await request('/auth/google/link', {
    method: 'POST'
  });

  assert.equal(response.status, 401);
});

test('HTTP-28: Invalid CSRF token is rejected', async () => {
  const response = await request('/auth/google/link', {
    method: 'POST',
    cookie: memberCookie,
    headers: {
      'X-CSRF-Token': 'invalid-token'
    }
  });

  assert.equal(response.status, 403);
});

test('AC-12 HTTP-29: Google linking callback', async t => {
  const status = await request('/api/auth/google/status', {
    cookie: memberCookie
  });

  const data = await status.json();

  const response = await request('/auth/google/link', {
    method: 'POST',
    cookie: memberCookie,
    headers: {
      'X-CSRF-Token': data.csrfToken
    }
  });

  assert.equal(response.status, 200);

  const authorization = await response.json();
  const url = new URL(authorization.authorizationUrl);
  const state = url.searchParams.get('state');

  const me = await request('/api/me', {
    cookie: memberCookie
  });

  const { user } = await me.json();

  t.mock.method(
    googleService,
    'completeAuthentication',
    async () => user
  );

  const callback = await request(
    `/auth/google/callback?state=${encodeURIComponent(state)}&code=test`,
    { cookie: memberCookie }
  );

  assert.equal(callback.status, 302);

  assert.equal(
    callback.headers.get('location'),
    '/events?google=linked'
  );

  memberCookie = callback.headers
    .get('set-cookie')
    .split(';')[0];
});

test('AC-12 HTTP-30: Google login callback', async t => {
  const start = await request('/auth/google');

  assert.equal(start.status, 302);

  const cookie = start.headers
    .get('set-cookie')
    .split(';')[0];

  const url = new URL(start.headers.get('location'));
  const state = url.searchParams.get('state');

  const me = await request('/api/me', {
    cookie: memberCookie
  });

  const { user } = await me.json();

  t.mock.method(
    googleService,
    'completeAuthentication',
    async () => user
  );

  const response = await request(
    `/auth/google/callback?state=${encodeURIComponent(state)}&code=test`,
    { cookie }
  );

  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/events');
});


test('REQ-20: Google OAuth session authenticates MCP and logout revokes access',
  async t => {
    const mcpAuth = require(
      '../../src/services/postgres/mcpAuthService'
    );

    const previousToken = process.env.MCP_SESSION_TOKEN;
    let googleCookie;

    try {
      const me = await request('/api/me', {
        cookie: memberCookie
      });

      assert.equal(me.status, 200);

      const { user } = await me.json();

      const start = await request('/auth/google');

      assert.equal(start.status, 302);

      const cookie = start.headers
        .get('set-cookie')
        .split(';')[0];

      const url = new URL(
        start.headers.get('location')
      );

      const state = url.searchParams.get('state');

      assert.ok(state);

      t.mock.method(
        googleService,
        'completeAuthentication',
        async () => user
      );

      const response = await request(
        `/auth/google/callback?state=${encodeURIComponent(state)}&code=test`,
        { cookie }
      );

      assert.equal(response.status, 302);
      assert.equal(
        response.headers.get('location'),
        '/events'
      );

      googleCookie = response.headers
        .get('set-cookie')
        .split(';')[0];

      assert.ok(
        googleCookie.startsWith('connect.sid=')
      );

      assert.notEqual(googleCookie, cookie);

      const googleMe = await request('/api/me', {
        cookie: googleCookie
      });

      assert.equal(googleMe.status, 200);

      const googleData = await googleMe.json();

      assert.equal(googleData.user.id, user.id);

      process.env.MCP_SESSION_TOKEN =
        decodeURIComponent(
          googleCookie.slice('connect.sid='.length)
        );

      const mcpUser =
        await mcpAuth.authenticateMcpCaller();

      assert.equal(mcpUser.id, user.id);
      assert.equal(mcpUser.role, 'user');

      const logoutResponse = await request(
        '/api/logout',
        {
          method: 'POST',
          cookie: googleCookie
        }
      );

      assert.equal(logoutResponse.status, 200);

      googleCookie = undefined;

      await assert.rejects(
        () => mcpAuth.authenticateMcpCaller(),
        { message: 'Invalid MCP session' }
      );

    } finally {
      if (googleCookie) {
        await request('/api/logout', {
          method: 'POST',
          cookie: googleCookie
        });
      }

      if (previousToken === undefined) {
        delete process.env.MCP_SESSION_TOKEN;
      } else {
        process.env.MCP_SESSION_TOKEN = previousToken;
      }
    }
  }
);

test('HTTP-31: Missing OAuth flow is rejected', async () => {
  const response = await request('/auth/google/callback');

  assert.equal(response.status, 400);
});

test('AC-20 HTTP-32: Logout destroys session', async () => {
  const response = await request('/api/logout', {
    method: 'POST',
    cookie: memberCookie
  });

  assert.equal(response.status, 200);

  const me = await request('/api/me', {
    cookie: memberCookie
  });

  assert.equal(me.status, 401);
});

test(
  'AC-30 PostgreSQL concurrent HTTP registrations return 201 and 409',
  { timeout: 30000 },
  async () => {
    const firstCookie = await login(
      'member@example.test',
      'LocalTestMember123!'
    );

    const secondCookie = await login(
      'admin@example.test',
      'LocalTestAdmin123!'
    );

    const created = await request(
      '/api/organizer/events',
      {
        method: 'POST',
        cookie: secondCookie,
        body: eventInput({
          max_capacity: 1
        })
      }
    );

    assert.equal(created.status, 201);

    const data = await created.json();
    const concurrentEventId = data.event.id;

    createdEvents.push(concurrentEventId);

    const endpoint =
      `/api/events/${concurrentEventId}/registrations`;

    const responses = await Promise.all([
      request(endpoint, {
        method: 'POST',
        cookie: firstCookie,
        body: {}
      }),
      request(endpoint, {
        method: 'POST',
        cookie: secondCookie,
        body: {}
      })
    ]);

    assert.deepEqual(
      responses.map(response => response.status)
        .sort((a, b) => a - b),
      [201, 409]
    );

    const successful = responses.find(
      response => response.status === 201
    );

    const rejected = responses.find(
      response => response.status === 409
    );

    const successData = await successful.json();
    const errorData = await rejected.json();

    assert.ok(
      successData.registration.registrationId
    );

    assert.equal(
      successData.registration.availablePlaces,
      0
    );

    assert.equal(errorData.code, 'EVENT_FULL');

    const stored = await query(`
      SELECT COUNT(*)::integer AS count
      FROM registrations
      WHERE event_id = $1
    `, [concurrentEventId]);

    assert.equal(stored.rows[0].count, 1);

    assert.equal(
      await eventService.getAvailablePlaces(
        concurrentEventId
      ),
      0
    );
  }
);

test(
  'AC-27 PostgreSQL nonexistent records return 404 without database changes',
  async () => {
    const freshMemberCookie = await login(
      'member@example.test',
      'LocalTestMember123!'
    );

    const freshAdminCookie = await login(
      'admin@example.test',
      'LocalTestAdmin123!'
    );

    const created = await request(
      '/api/organizer/events',
      {
        method: 'POST',
        cookie: freshAdminCookie,
        body: eventInput()
      }
    );

    assert.equal(created.status, 201);

    const data = await created.json();
    const id = data.event.id;

    createdEvents.push(id);

    const registered = await request(
      `/api/events/${id}/registrations`,
      {
        method: 'POST',
        cookie: freshMemberCookie,
        body: {}
      }
    );

    assert.equal(registered.status, 201);

    const before = await query(
      'SELECT * FROM registrations WHERE event_id = $1 ORDER BY id',
      [id]
    );

    assert.equal(before.rows.length, 1);

    const missingEvent = await request(
      '/api/events/2147483647/registrations',
      {
        method: 'POST',
        cookie: freshMemberCookie,
        body: {}
      }
    );

    assert.equal(missingEvent.status, 404);

    const eventError = await missingEvent.json();

    assert.equal(
      eventError.code,
      'EVENT_NOT_FOUND'
    );

    const missingRegistration = await request(
      '/api/registrations/2147483647',
      {
        method: 'DELETE',
        cookie: freshMemberCookie
      }
    );

    assert.equal(missingRegistration.status, 404);

    const registrationError =
      await missingRegistration.json();

    assert.equal(
      registrationError.code,
      'REGISTRATION_NOT_FOUND'
    );

    const after = await query(
      'SELECT * FROM registrations WHERE event_id = $1 ORDER BY id',
      [id]
    );

    assert.deepEqual(after.rows, before.rows);
  }
);

test('REQ-19: HTTP event details use the shared service', async t => {
  const cookie = await login(
    'member@example.test',
    'LocalTestMember123!'
  );

  const expected = {
    id: 1,
    title: 'Shared service test'
  };

  const mocked = t.mock.method(
    eventService,
    'getVisibleEventDetails',
    async () => expected
  );

  const response = await request('/api/events/1', {
    cookie
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    event: expected
  });

  assert.equal(mocked.mock.callCount(), 1);
  assert.deepEqual(
    mocked.mock.calls[0].arguments,
    [1]
  );
});

test('REQ-19: HTTP available places use the shared service', async t => {
  const cookie = await login(
    'member@example.test',
    'LocalTestMember123!'
  );

  const mocked = t.mock.method(
    eventService,
    'getVisibleAvailablePlaces',
    async () => 7
  );

  const response = await request(
    '/api/events/1/available-places',
    { cookie }
  );

  assert.equal(response.status, 200);

  assert.deepEqual(await response.json(), {
    eventId: 1,
    availablePlaces: 7
  });

  assert.equal(mocked.mock.callCount(), 1);
  assert.deepEqual(
    mocked.mock.calls[0].arguments,
    [1]
  );
});

test('REQ-19: Event detail endpoints require authentication', async () => {
  for (const endpoint of [
    '/api/events/1',
    '/api/events/1/available-places'
  ]) {
    const response = await request(endpoint);
    assert.equal(response.status, 401);
  }
});

test('REQ-19: Event detail endpoints reject invalid IDs', async () => {
  const cookie = await login(
    'member@example.test',
    'LocalTestMember123!'
  );

  for (const id of ['abc', '0', '2147483648']) {
    for (const suffix of ['', '/available-places']) {
      const response = await request(
        `/api/events/${id}${suffix}`,
        { cookie }
      );

      assert.equal(response.status, 422);
    }
  }
});

test('REQ-19: Event detail endpoints hide nonexistent events', async () => {
  const cookie = await login(
    'member@example.test',
    'LocalTestMember123!'
  );

  for (const suffix of ['', '/available-places']) {
    const response = await request(
      `/api/events/2147483647${suffix}`,
      { cookie }
    );

    assert.equal(response.status, 404);

    const data = await response.json();

    assert.equal(data.code, 'EVENT_NOT_FOUND');
  }
});

test('REQ-19: HTTP hides unpublished and cancelled events', async () => {
  const member = await login(
    'member@example.test',
    'LocalTestMember123!'
  );

  const admin = await login(
    'admin@example.test',
    'LocalTestAdmin123!'
  );

  for (const state of ['unpublished', 'cancelled']) {
    const created = await request(
      '/api/organizer/events',
      {
        method: 'POST',
        cookie: admin,
        body: eventInput({
          published: state === 'unpublished' ? 0 : 1
        })
      }
    );

    assert.equal(created.status, 201);

    const data = await created.json();
    const id = data.event.id;

    createdEvents.push(id);

    if (state === 'cancelled') {
      const cancelled = await request(
        `/api/organizer/events/${id}`,
        {
          method: 'DELETE',
          cookie: admin
        }
      );

      assert.equal(cancelled.status, 200);
    }

    for (const suffix of ['', '/available-places']) {
      const response = await request(
        `/api/events/${id}${suffix}`,
        { cookie: member }
      );

      assert.equal(response.status, 404);

      const result = await response.json();

      assert.equal(result.code, 'EVENT_NOT_FOUND');
    }
  }
});

test('REQ-19: Real service returns visible event details', async () => {
  const cookie = await login(
    'member@example.test',
    'LocalTestMember123!'
  );

  const response = await request('/api/events/1', {
    headers: {
      Cookie: cookie
    }
  });

  assert.equal(response.status, 200);

  const result = await response.json();

  assert.equal(result.event.id, 1);
  assert.equal(result.event.published, 1);
  assert.equal(result.event.cancelled, 0);
});

test('REQ-19: Real service returns available places', async () => {
  const cookie = await login(
    'member@example.test',
    'LocalTestMember123!'
  );

  const response = await request(
    '/api/events/1/available-places',
    {
      headers: {
        Cookie: cookie
      }
    }
  );

  assert.equal(response.status, 200);

  const result = await response.json();

  assert.equal(result.eventId, 1);
  assert.equal(
    Number.isInteger(result.availablePlaces),
    true
  );
  assert.ok(result.availablePlaces >= 0);
});
