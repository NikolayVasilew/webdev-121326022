
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const testUrl = process.env.TEST_DATABASE_URL;

assert.ok(testUrl, 'TEST_DATABASE_URL is required');

const parsed = new URL(testUrl);

assert.equal(parsed.protocol, 'postgresql:');
assert.equal(parsed.hostname, '127.0.0.1');
assert.equal(parsed.port, '5433');
assert.equal(parsed.pathname, '/eventhub_test');
assert.equal(parsed.username, 'eventhub_test');

process.env.DATABASE_URL = testUrl;
process.env.SESSION_SECRET = 'local-health-test-only';
process.env.NODE_ENV = 'test';

const express = require('express');

const { app } = require('../../src/server.postgres');

const {
  closePool,
} = require('../../src/data/postgres/database');

const {
  errorHandler,
} = require('../../src/middleware/errors');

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
  try {
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }
  } finally {
    await closePool();
  }
});

test('HEALTH-01: Healthy PostgreSQL returns 200', async () => {
  const response = await fetch(`${baseUrl}/health`);

  assert.equal(response.status, 200);

  assert.deepEqual(await response.json(), {
    status: 'ok',
    db: 'ok',
  });

  assert.equal(
    response.headers.get('cache-control'),
    'no-store'
  );
});

test('HEALTH-02: Database not ready returns 503', async () => {
  app.locals.databaseReady = false;

  try {
    const response = await fetch(`${baseUrl}/health`);

    assert.equal(response.status, 503);

    assert.deepEqual(await response.json(), {
      status: 'error',
      db: 'down',
    });
  } finally {
    app.locals.databaseReady = true;
  }
});

test('HEALTH-03: Unreachable PostgreSQL returns 503', async () => {
  await closePool();

  process.env.DATABASE_URL =
    'postgresql://invalid:invalid@127.0.0.1:59999/invalid';

  try {
    const response = await fetch(`${baseUrl}/health`);

    assert.equal(response.status, 503);

    assert.deepEqual(await response.json(), {
      status: 'error',
      db: 'down',
    });
  } finally {
    await closePool();
    process.env.DATABASE_URL = testUrl;
  }
});

test('HEALTH-04: Unknown route returns 404', async () => {
  const response = await fetch(
    `${baseUrl}/api/nonexistent`
  );

  assert.equal(response.status, 404);

  assert.deepEqual(await response.json(), {
    error: 'Not found',
  });
});

test('HEALTH-05: Malformed JSON returns 400', async () => {
  const response = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: '{"email":',
  });

  assert.equal(response.status, 400);

  assert.deepEqual(await response.json(), {
    error: 'Invalid JSON',
  });
});

test('HEALTH-06: Unauthenticated request returns 401', async () => {
  const response = await fetch(`${baseUrl}/api/events`);

  assert.equal(response.status, 401);
});

test('HEALTH-07: Business requests blocked before migration', async () => {
  app.locals.databaseReady = false;

  try {
    const response = await fetch(`${baseUrl}/api/events`);

    assert.equal(response.status, 503);

    assert.deepEqual(await response.json(), {
      error: 'Service temporarily unavailable',
    });
  } finally {
    app.locals.databaseReady = true;
  }
});

test('HEALTH-08: Internal errors hide sensitive details', async () => {
  const testApp = express();

  testApp.get('/failure', () => {
    throw new Error('Sensitive internal test information');
  });

  testApp.use(errorHandler);

  let testServer;

  try {
    await new Promise(resolve => {
      testServer = testApp.listen(
        0,
        '127.0.0.1',
        resolve
      );
    });

    const response = await fetch(
      `http://127.0.0.1:${testServer.address().port}/failure`
    );

    assert.equal(response.status, 500);

    assert.deepEqual(await response.json(), {
      error: 'Internal server error',
    });
  } finally {
    if (testServer) {
      await new Promise(resolve =>
        testServer.close(resolve)
      );
    }
  }
});

test('HEALTH-09: Express version header is disabled', async () => {
  const response = await fetch(`${baseUrl}/health`);

  assert.equal(
    response.headers.get('x-powered-by'),
    null
  );
});
