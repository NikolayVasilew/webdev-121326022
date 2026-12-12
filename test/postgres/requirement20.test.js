const { test, before, after } = require('node:test');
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
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'requirement20-test-only-secret';

const { app } = require('../../src/server.postgres');

const mcpAuth = require(
  '../../src/services/postgres/mcpAuthService'
);

const {
  closePool
} = require('../../src/data/postgres/database');

let server;
let baseUrl;

before(async () => {
  app.locals.databaseReady = true;

  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', resolve);
  });

  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise(resolve => server.close(resolve));
  }

  await closePool();
});

async function login(email, password) {
  const response = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  });

  assert.equal(response.status, 200);

  const cookie = response.headers
    .get('set-cookie')
    .split(';')[0];

  const data = await response.json();

  assert.ok(cookie.startsWith('connect.sid='));

  return {
    cookie,
    token: decodeURIComponent(
      cookie.slice('connect.sid='.length)
    ),
    user: data.user
  };
}

async function memberLogin() {
  return login(
    'member@example.test',
    'LocalTestMember123!'
  );
}

async function logout(cookie) {
  const response = await fetch(`${baseUrl}/api/logout`, {
    method: 'POST',
    headers: { Cookie: cookie }
  });

  assert.equal(response.status, 200);
}

function clearCredentials() {
  delete process.env.MCP_SESSION_TOKEN;
  delete process.env.MCP_TOKEN;
  delete process.env.MCP_TOKEN_SHA256;
  delete process.env.MCP_USER_ID;
}

test('REQ-20: Valid HTTP member session authenticates MCP',
  async () => {
    clearCredentials();

    const session = await memberLogin();

    try {
      process.env.MCP_SESSION_TOKEN = session.token;

      const user = await mcpAuth.authenticateMcpCaller();

      assert.equal(user.id, session.user.id);
      assert.equal(user.role, 'user');
    } finally {
      await logout(session.cookie);
      clearCredentials();
    }
  }
);

test('REQ-20: Administrator session cannot authenticate MCP',
  async () => {
    clearCredentials();

    const session = await login(
      'admin@example.test',
      'LocalTestAdmin123!'
    );

    try {
      process.env.MCP_SESSION_TOKEN = session.token;

      await assert.rejects(
        () => mcpAuth.authenticateMcpCaller(),
        { message: 'MCP access forbidden' }
      );
    } finally {
      await logout(session.cookie);
      clearCredentials();
    }
  }
);

test('REQ-20: Missing session token is rejected',
  async () => {
    clearCredentials();

    await assert.rejects(
      () => mcpAuth.authenticateMcpCaller(),
      { message: 'MCP authentication required' }
    );
  }
);

test('REQ-20: Invalid session token is rejected',
  async () => {
    clearCredentials();

    process.env.MCP_SESSION_TOKEN = 'invalid-session-token';

    try {
      await assert.rejects(
        () => mcpAuth.authenticateMcpCaller(),
        { message: 'Invalid MCP session' }
      );
    } finally {
      clearCredentials();
    }
  }
);

test('REQ-20: Logout revokes MCP session access',
  async () => {
    clearCredentials();

    const session = await memberLogin();

    try {
      process.env.MCP_SESSION_TOKEN = session.token;

      const user = await mcpAuth.authenticateMcpCaller();

      assert.equal(user.id, session.user.id);

      await logout(session.cookie);

      await assert.rejects(
        () => mcpAuth.authenticateMcpCaller(),
        { message: 'Invalid MCP session' }
      );
    } finally {
      clearCredentials();
    }
  }
);

test('REQ-20: Legacy static credentials are rejected',
  async () => {
    clearCredentials();

    const session = await memberLogin();

    try {
      const token = crypto.randomBytes(32).toString('hex');

      process.env.MCP_TOKEN = token;

      process.env.MCP_TOKEN_SHA256 = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');

      process.env.MCP_USER_ID = String(session.user.id);

      await assert.rejects(
        () => mcpAuth.authenticateMcpCaller(),
        { message: 'MCP authentication required' }
      );
    } finally {
      await logout(session.cookie);
      clearCredentials();
    }
  }
);

test(
  'REQ-20: Stale session write cannot restore a revoked session',
  async () => {
    clearCredentials();

    const session = await memberLogin();

    const repository = require(
      '../../src/data/postgres/sessionRepository'
    );

    const signedValue = session.token.slice(2);

    const sid = signedValue.slice(
      0,
      signedValue.lastIndexOf('.')
    );

    try {
      const staleSession =
        await repository.findSession(sid);

      assert.ok(staleSession);

      await logout(session.cookie);

      await repository.saveSession(
        sid,
        staleSession,
        new Date(Date.now() + 3600000)
      );

      process.env.MCP_SESSION_TOKEN = session.token;

      await assert.rejects(
        () => mcpAuth.authenticateMcpCaller(),
        { message: 'Invalid MCP session' }
      );
    } finally {
      await repository.deleteSession(sid);
      clearCredentials();
    }
  }
);

test(
  'REQ-20: Database outage prevents MCP authentication',
  async () => {
    clearCredentials();

    const session = await memberLogin();

    try {
      process.env.MCP_SESSION_TOKEN = session.token;

      const user = await mcpAuth.authenticateMcpCaller();

      assert.equal(user.id, session.user.id);

      await closePool();

      process.env.DATABASE_URL =
        'postgresql://invalid:invalid@127.0.0.1:59999/invalid';

      await assert.rejects(
        () => mcpAuth.authenticateMcpCaller()
      );

    } finally {
      await closePool();

      process.env.DATABASE_URL = testUrl;

      try {
        await logout(session.cookie);
      } finally {
        clearCredentials();
      }
    }
  }
);
