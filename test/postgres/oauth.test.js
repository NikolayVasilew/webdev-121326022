
const { test, after } = require('node:test');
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

const oauth = require(
  '../../src/data/postgres/oauthRepository'
);

const runId = randomUUID();
const createdUsers = [];

async function createUser() {
  const result = await query(`
    INSERT INTO users
      (name, email, password_hash, role)
    VALUES ($1, $2, $3, $4)
    RETURNING id
  `, [
    'OAuth Test User',
    `${randomUUID()}@example.test`,
    'unused-test-hash',
    'user'
  ]);

  const id = result.rows[0].id;

  createdUsers.push(id);

  return id;
}

async function matchingProfile(userId) {
  const result = await query(
    'SELECT email FROM users WHERE id = $1',
    [userId]
  );

  return {
    ...profile(),
    email: result.rows[0].email
  };
}

function profile() {
  return {
    sub: `google-${randomUUID()}`,
    email: `${runId}@example.test`,
    email_verified: true
  };
}

after(async () => {
  try {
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

test('AC-12 PG-OAUTH-01: Link Google account', async () => {
  const userId = await createUser();
  const identity = await matchingProfile(userId);

  const user = await oauth.linkAccount(
    userId,
    identity
  );

  assert.equal(user.id, userId);

  const account = await oauth.findByUserId(
    userId,
    'google'
  );

  assert.equal(account.provider_subject, identity.sub);
  assert.equal(account.provider_email, identity.email);
});

test('AC-12 PG-OAUTH-02: Find linked user', async () => {
  const userId = await createUser();
  const identity = await matchingProfile(userId);

  await oauth.linkAccount(userId, identity);

  const user = await oauth.findByProviderSubject(
    'google',
    identity.sub
  );

  assert.equal(user.id, userId);
  assert.equal(user.role, 'user');
});

test('PG-OAUTH-03: Unknown Google identity', async () => {
  const user = await oauth.findByProviderSubject(
    'google',
    randomUUID()
  );

  assert.equal(user, undefined);
});

test('PG-OAUTH-04: Reject account linked to another user', async () => {
  const firstUser = await createUser();
  const secondUser = await createUser();
  const identity = await matchingProfile(firstUser);
  const secondIdentity = {
    ...await matchingProfile(secondUser),
    sub: identity.sub
  };

  await oauth.linkAccount(firstUser, identity);

  await assert.rejects(
    oauth.linkAccount(secondUser, secondIdentity),
    {
      code: 'OAUTH_ACCOUNT_ALREADY_LINKED'
    }
  );
});

test('PG-OAUTH-05: Reject a different Google account', async () => {
  const userId = await createUser();

  await oauth.linkAccount(userId, await matchingProfile(userId));

  await assert.rejects(
    oauth.linkAccount(userId, await matchingProfile(userId)),
    {
      code: 'OAUTH_PROVIDER_ALREADY_LINKED'
    }
  );
});

test('PG-OAUTH-06: Repeated linking is idempotent', async () => {
  const userId = await createUser();
  const identity = await matchingProfile(userId);

  await oauth.linkAccount(userId, identity);
  await oauth.linkAccount(userId, identity);

  const result = await query(`
    SELECT COUNT(*) AS count
    FROM oauth_accounts
    WHERE user_id = $1
  `, [userId]);

  assert.equal(Number(result.rows[0].count), 1);
});

test('PG-OAUTH-07: Reject nonexistent local user', async () => {
  await assert.rejects(
    oauth.linkAccount(2147483647, profile()),
    {
      code: 'USER_NOT_FOUND'
    }
  );
});

test('PG-OAUTH-08: Concurrent account linking', async () => {
  const firstUser = await createUser();
  const secondUser = await createUser();
  const identity = await matchingProfile(firstUser);
  const secondIdentity = {
    ...await matchingProfile(secondUser),
    sub: identity.sub
  };

  const results = await Promise.allSettled([
    oauth.linkAccount(firstUser, identity),
    oauth.linkAccount(secondUser, secondIdentity)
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
    'OAUTH_ACCOUNT_ALREADY_LINKED'
  );

  const result = await query(`
    SELECT COUNT(*) AS count
    FROM oauth_accounts
    WHERE provider = $1
      AND provider_subject = $2
  `, ['google', identity.sub]);

  assert.equal(Number(result.rows[0].count), 1);
});

test('AC-12 PG-OAUTH-09: Reject mismatching Google email', async () => {
  const userId = await createUser();

  const identity = {
    ...profile(),
    email: `${randomUUID()}@different.example.test`,
    email_verified: true
  };

  await assert.rejects(
    oauth.linkAccount(userId, identity),
    { code: 'OAUTH_EMAIL_MISMATCH' }
  );

  const account = await oauth.findByUserId(
    userId,
    'google'
  );

  assert.equal(account, undefined);
});

test('AC-12 PG-OAUTH-10: Reject unverified Google email', async () => {
  const userId = await createUser();

  const result = await query(
    'SELECT email FROM users WHERE id = $1',
    [userId]
  );

  const identity = {
    ...profile(),
    email: result.rows[0].email,
    email_verified: false
  };

  await assert.rejects(
    oauth.linkAccount(userId, identity),
    { code: 'GOOGLE_EMAIL_NOT_VERIFIED' }
  );

  const account = await oauth.findByUserId(
    userId,
    'google'
  );

  assert.equal(account, undefined);
});

test('AC-12 PG-OAUTH-11: Normalize matching Google email', async () => {
  const userId = await createUser();
  const identity = await matchingProfile(userId);

  identity.email = ` ${identity.email.toUpperCase()} `;

  const user = await oauth.linkAccount(
    userId,
    identity
  );

  assert.equal(user.id, userId);

  const linkedUser = await oauth.findByProviderSubject(
    'google',
    identity.sub
  );

  assert.equal(linkedUser.id, userId);
});

test('AC-12 PG-OAUTH-12: Reject invalid Google email type', async () => {
  const userId = await createUser();

  const identity = {
    ...await matchingProfile(userId),
    email: null
  };

  await assert.rejects(
    oauth.linkAccount(userId, identity),
    { code: 'OAUTH_EMAIL_MISMATCH' }
  );

  assert.equal(
    await oauth.findByUserId(userId, 'google'),
    undefined
  );
});
