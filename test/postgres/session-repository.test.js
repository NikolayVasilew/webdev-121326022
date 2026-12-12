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

const repository = require(
  '../../src/data/postgres/sessionRepository'
);

const { query, closePool } = require(
  '../../src/data/postgres/database'
);

function hash(sid) {
  return crypto
    .createHash('sha256')
    .update(sid)
    .digest('hex');
}

function future() {
  return new Date(Date.now() + 60000);
}

function past() {
  return new Date(Date.now() - 60000);
}

function createFixture(t) {
  const sid = crypto.randomUUID();

  t.after(async () => {
    await query(
      'DELETE FROM sessions WHERE sid = $1',
      [hash(sid)]
    );
  });

  return sid;
}

after(async () => {
  await closePool();
});

test('REQ-20: Session identifiers are hashed', async (t) => {
  const sid = createFixture(t);

  await repository.saveSession(
    sid,
    { user: { id: 1 } },
    future()
  );

  const result = await query(
    'SELECT sid FROM sessions WHERE sid = $1 OR sid = $2',
    [sid, hash(sid)]
  );

  assert.equal(result.rowCount, 1);
  assert.equal(result.rows[0].sid, hash(sid));
  assert.notEqual(result.rows[0].sid, sid);
});

test('REQ-20: Expired sessions are rejected', async (t) => {
  const sid = createFixture(t);

  await repository.saveSession(
    sid,
    { user: { id: 1 } },
    past()
  );

  assert.equal(
    await repository.findSession(sid),
    null
  );
});

test('REQ-20: Logout removes session user data', async (t) => {
  const sid = createFixture(t);

  await repository.saveSession(
    sid,
    { user: { id: 1 } },
    future()
  );

  await repository.deleteSession(sid);

  const result = await query(
    'SELECT sess, revoked FROM sessions WHERE sid = $1',
    [hash(sid)]
  );

  assert.equal(result.rowCount, 1);
  assert.equal(result.rows[0].revoked, true);
  assert.deepEqual(result.rows[0].sess, {});
});

test('REQ-20: Concurrent writes cannot restore revoked session',
  async (t) => {
    const sid = createFixture(t);
    const data = { user: { id: 1 } };

    await repository.saveSession(sid, data, future());

    await Promise.all([
      repository.saveSession(sid, data, future()),
      repository.deleteSession(sid),
      repository.saveSession(sid, data, future()),
      repository.touchSession(sid, future())
    ]);

    assert.equal(
      await repository.findSession(sid),
      null
    );

    const result = await query(
      'SELECT revoked FROM sessions WHERE sid = $1',
      [hash(sid)]
    );

    assert.equal(result.rows[0].revoked, true);
  }
);

test('REQ-20: Touch cannot reactivate revoked session',
  async (t) => {
    const sid = createFixture(t);

    await repository.saveSession(
      sid,
      { user: { id: 1 } },
      future()
    );

    await repository.deleteSession(sid);

    await repository.touchSession(
      sid,
      new Date(Date.now() + 86400000)
    );

    assert.equal(
      await repository.findSession(sid),
      null
    );
  }
);

test('REQ-20: Cleanup removes expired sessions',
  async (t) => {
    const expired = createFixture(t);
    const active = createFixture(t);
    const revoked = createFixture(t);

    await repository.saveSession(
      expired,
      { user: { id: 1 } },
      past()
    );

    await repository.saveSession(
      active,
      { user: { id: 1 } },
      future()
    );

    await repository.deleteSession(revoked);

    await repository.deleteExpiredSessions();

    const result = await query(
      'SELECT sid FROM sessions WHERE sid = $1',
      [hash(expired)]
    );

    assert.equal(result.rowCount, 0);

    assert.ok(
      await repository.findSession(active)
    );

    const marker = await query(
      'SELECT revoked FROM sessions WHERE sid = $1',
      [hash(revoked)]
    );

    assert.equal(marker.rowCount, 1);
    assert.equal(marker.rows[0].revoked, true);
  }
);
