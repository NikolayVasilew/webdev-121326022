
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

async function configureMcp() {
  const result = await query(
    'SELECT id FROM users WHERE email = $1',
    ['member@example.test']
  );

  assert.ok(result.rows[0]);

  const token = crypto.randomBytes(32).toString('hex');

  process.env.MCP_TOKEN = token;

  process.env.MCP_TOKEN_SHA256 = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  process.env.MCP_USER_ID = String(result.rows[0].id);
}

test('MCP-AUTH-01: Valid credentials', async () => {
  await configureMcp();

  const user = await mcp.authenticateMcpCaller();

  assert.equal(user.email, 'member@example.test');
  assert.equal(user.role, 'user');
});

const invalidConfigurations = [
  ['MCP_TOKEN', ''],
  ['MCP_TOKEN_SHA256', ''],
  ['MCP_TOKEN_SHA256', 'invalid-hash'],
  ['MCP_USER_ID', 'invalid'],
  ['MCP_USER_ID', '0'],
  ['MCP_USER_ID', '-1'],
  ['MCP_USER_ID', '1.5'],
];

for (const [index, [key, value]] of invalidConfigurations.entries()) {
  test(`MCP-AUTH-02.${index + 1}: Invalid ${key}`, async () => {
    await configureMcp();

    process.env[key] = value;

    await assert.rejects(
      () => mcp.authenticateMcpCaller(),
      { message: 'MCP authentication required' }
    );
  });
}

test('MCP-AUTH-03: Incorrect token', async () => {
  await configureMcp();

  process.env.MCP_TOKEN = 'incorrect-token';

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'Invalid MCP credentials' }
  );
});

test('MCP-AUTH-04: Missing user', async () => {
  await configureMcp();

  process.env.MCP_USER_ID = '2147483647';

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'MCP user not found' }
  );
});

test.skip('MCP-AUTH-05: Unsupported role', async (t) => {
  await configureMcp();

  t.mock.method(users, 'findUserById', async () => ({
    id: 1,
    name: 'Test User',
    email: 'test@example.test',
    role: 'unsupported'
  }));

  await assert.rejects(
    () => mcp.authenticateMcpCaller(),
    { message: 'MCP access forbidden' }
  );
});
