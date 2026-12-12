
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const testUrl = process.env.TEST_DATABASE_URL;

assert.ok(testUrl, 'TEST_DATABASE_URL is required');

const url = new URL(testUrl);

assert.equal(url.protocol, 'postgresql:');
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.port, '5433');
assert.equal(url.pathname, '/eventhub_test');
assert.equal(url.username, 'eventhub_test');

process.env.DATABASE_URL = testUrl;

const {
  query,
  closePool,
} = require('../../src/data/postgres/database');

const auth = require('../../src/services/postgres/authService');
const clubs = require('../../src/services/postgres/clubService');
const mcp = require('../../src/services/postgres/mcpAuthService');

const users = require('../../src/data/postgres/userRepository');

after(async () => {
  await closePool();
});

// Authentication service

test('AUTH-01: Valid member credentials', async () => {
  const user = await auth.authenticateUser(
    'member@example.test',
    'LocalTestMember123!'
  );

  assert.ok(user);
  assert.equal(user.role, 'user');
  assert.equal(user.email, 'member@example.test');
  assert.equal('password_hash' in user, false);
});

test('AUTH-02: Valid organizer credentials', async () => {
  const user = await auth.authenticateUser(
    'admin@example.test',
    'LocalTestAdmin123!'
  );

  assert.ok(user);
  assert.equal(user.role, 'admin');
});

test('AUTH-03: Missing email', async () => {
  assert.equal(
    await auth.authenticateUser('', 'password'),
    null
  );
});

test('AUTH-04: Missing password', async () => {
  assert.equal(
    await auth.authenticateUser('member@example.test', ''),
    null
  );
});

test('AUTH-05: Unknown user', async () => {
  assert.equal(
    await auth.authenticateUser(
      `${crypto.randomUUID()}@example.test`,
      'password'
    ),
    null
  );
});

test('AUTH-06: Incorrect password', async () => {
  assert.equal(
    await auth.authenticateUser(
      'member@example.test',
      'incorrect-password'
    ),
    null
  );
});

// Club service

test('CLUB-01: Returns public club information', async () => {
  const result = await clubs.listClubs();

  assert.ok(Array.isArray(result));
  assert.ok(result.length >= 5);

  for (const club of result) {
    assert.deepEqual(
      Object.keys(club).sort(),
      ['category', 'description', 'id', 'name']
    );
  }
});

// MCP authentication service

const sessions = require(
  '../../src/data/postgres/sessionRepository'
);

const TEST_SECRET = 'mcp-service-test-only-secret';

const sessionIds = [];

after(async () => {
  delete process.env.MCP_SESSION_TOKEN;
});

async function configureMcp(t, options = {}) {
  const result = await query(
    'SELECT id FROM users WHERE email = $1',
    ['member@example.test']
  );

  assert.ok(result.rows[0]);

  const sid = crypto.randomUUID();

  sessionIds.push(sid);

  const userId = Object.hasOwn(options, 'userId')
    ? options.userId
    : result.rows[0].id;

  const data = Object.hasOwn(options, 'data')
    ? options.data
    : { user: { id: userId } };

  const expires = options.expired
    ? new Date(Date.now() - 60000)
    : new Date(Date.now() + 60000);

  await sessions.saveSession(sid, data, expires);

  process.env.SESSION_SECRET = TEST_SECRET;

  const signature = crypto
    .createHmac('sha256', TEST_SECRET)
    .update(sid)
    .digest('base64')
    .replace(/=+$/, '');

  process.env.MCP_SESSION_TOKEN =
    `s:${sid}.${signature}`;

  t.after(async () => {
    try {
      await sessions.deleteSession(sid);
    } finally {
      delete process.env.MCP_SESSION_TOKEN;
      process.env.SESSION_SECRET = TEST_SECRET;
    }
  });

  return sid;
}

test('MCP-AUTH-01: Valid signed session', async (t) => {
  await configureMcp(t);

  const user = await mcp.authenticateMcpCaller();

  assert.equal(user.email, 'member@example.test');
  assert.equal(user.role, 'user');
});

test('MCP-AUTH-02: Missing session token', async () => {
  delete process.env.MCP_SESSION_TOKEN;

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'MCP authentication required' }
  );
});

test('MCP-AUTH-03: Invalid token prefix', async (t) => {
  await configureMcp(t);

  process.env.MCP_SESSION_TOKEN = 'invalid-token';

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-04: Missing signing secret', async (t) => {
  await configureMcp(t);

  delete process.env.SESSION_SECRET;

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-05: Empty signing secret', async (t) => {
  await configureMcp(t);

  process.env.SESSION_SECRET = ' ';

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-06: Missing signature separator', async (t) => {
  await configureMcp(t);

  process.env.MCP_SESSION_TOKEN = 's:invalid';

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-07: Invalid signature length', async (t) => {
  await configureMcp(t);

  process.env.MCP_SESSION_TOKEN += 'x';

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-08: Invalid signature content', async (t) => {
  await configureMcp(t);

  const token = process.env.MCP_SESSION_TOKEN;

  process.env.MCP_SESSION_TOKEN =
    token.slice(0, -1) +
    (token.endsWith('A') ? 'B' : 'A');

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-09: Expired session', async (t) => {
  await configureMcp(t, { expired: true });

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-10: Deleted session', async (t) => {
  const sid = await configureMcp(t);

  await sessions.deleteSession(sid);

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

for (const userId of [
  undefined,
  null,
  '1',
  0,
  -1,
  1.5,
  2147483648
]) {
  test(`MCP-AUTH: Invalid session user ID ${userId}`, async (t) => {
    await configureMcp(t, { userId });

    await assert.rejects(
      () => mcp.authenticateMcpCaller(),
      { message: 'Invalid MCP session' }
    );
  });
}

test('MCP-AUTH-11: Session without user', async (t) => {
  await configureMcp(t, { data: {} });

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-12: Nonexistent user', async (t) => {
  await configureMcp(t, { userId: 2147483647 });

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP session' }
  );
});

test('MCP-AUTH-13: Administrator role forbidden', async (t) => {
  await configureMcp(t);

  t.mock.method(users, 'findUserById', async () => ({
    id: 1,
    role: 'admin'
  }));

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'MCP access forbidden' }
  );
});

test('MCP-AUTH-14: Unsupported role forbidden', async (t) => {
  await configureMcp(t);

  t.mock.method(users, 'findUserById', async () => ({
    id: 1,
    role: 'unsupported'
  }));

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'MCP access forbidden' }
  );
});
