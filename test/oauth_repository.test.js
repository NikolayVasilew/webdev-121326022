const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'eventhub-oauth-')
);

const databasePath = path.join(tempDir, 'test.db');
const oldDbPath = process.env.DATABASE_PATH;

process.env.DATABASE_PATH = databasePath;

const { openDatabase } = require('../src/data/database');
const { migrateDatabase } = require('../src/data/migrate');
const { seedDatabase } = require('../src/data/seed');

const oauthRepository = require(
  '../src/data/oauthRepository'
);

let memberId;
let organizerId;

const profile = {
  sub: 'google-test-subject-123',
  email: 'student@example.com',
  email_verified: true,
};

test.before(() => {
  const db = openDatabase(databasePath);

  try {
    migrateDatabase(db);
    seedDatabase(db);

    memberId = db.prepare(`
      SELECT id FROM users
      WHERE role = 'user'
      LIMIT 1
    `).get().id;

    organizerId = db.prepare(`
      SELECT id FROM users
      WHERE role = 'admin'
      LIMIT 1
    `).get().id;
  } finally {
    db.close();
  }
});

test.beforeEach(() => {
  const db = openDatabase(databasePath);

  try {
    db.prepare('DELETE FROM oauth_accounts').run();
  } finally {
    db.close();
  }
});

test.after(() => {
  if (oldDbPath === undefined) {
    delete process.env.DATABASE_PATH;
  } else {
    process.env.DATABASE_PATH = oldDbPath;
  }

  fs.rmSync(tempDir, {
    recursive: true,
    force: true,
  });
});

test('Migration 005 creates the OAuth accounts table', () => {
  const db = openDatabase(databasePath);

  try {
    const table = db.prepare(`
      SELECT name
      FROM sqlite_master
      WHERE type = 'table'
        AND name = 'oauth_accounts'
    `).get();

    assert.ok(table);
  } finally {
    db.close();
  }
});

test('Linking a Google account preserves the local user ID', () => {
  const user = oauthRepository.linkAccount(
    memberId,
    profile
  );

  assert.equal(user.id, memberId);

  const linked = oauthRepository.findByProviderSubject(
    'google',
    profile.sub
  );

  assert.equal(linked.id, memberId);
  assert.equal(linked.role, 'user');
});

test('A linked account can be retrieved by local user ID', () => {
  oauthRepository.linkAccount(memberId, profile);

  const account = oauthRepository.findByUserId(
    memberId,
    'google'
  );

  assert.equal(account.user_id, memberId);
  assert.equal(account.provider, 'google');
  assert.equal(account.provider_subject, profile.sub);
});

test('Linking the same account twice is idempotent', () => {
  oauthRepository.linkAccount(memberId, profile);
  oauthRepository.linkAccount(memberId, profile);

  const db = openDatabase(databasePath);

  try {
    const result = db.prepare(`
      SELECT COUNT(*) AS total
      FROM oauth_accounts
      WHERE user_id = ?
    `).get(memberId);

    assert.equal(result.total, 1);
  } finally {
    db.close();
  }
});

test('A Google account cannot belong to two local users', () => {
  oauthRepository.linkAccount(memberId, profile);

  assert.throws(
    () => oauthRepository.linkAccount(
      organizerId,
      profile
    ),
    {
      code: 'OAUTH_ACCOUNT_ALREADY_LINKED',
    }
  );
});

test('A different Google account cannot replace an existing link', () => {
  oauthRepository.linkAccount(memberId, profile);

  assert.throws(
    () => oauthRepository.linkAccount(memberId, {
      sub: 'another-google-subject',
      email: 'another@example.com',
      email_verified: true,
    }),
    {
      code: 'OAUTH_PROVIDER_ALREADY_LINKED',
    }
  );
});

test('Linking to a nonexistent local user is refused', () => {
  assert.throws(
    () => oauthRepository.linkAccount(
      999999999,
      profile
    ),
    {
      code: 'USER_NOT_FOUND',
    }
  );
});

test('An unknown Google identity returns no user', () => {
  const user = oauthRepository.findByProviderSubject(
    'google',
    'unknown-subject'
  );

  assert.equal(user, undefined);
});

test('OAuth account is deleted when its local user is deleted', () => {
  oauthRepository.linkAccount(memberId, profile);

  const db = openDatabase(databasePath);

  try {
    const transaction = db.transaction(() => {
      db.prepare(`
        DELETE FROM users
        WHERE id = ?
      `).run(memberId);

      const account = db.prepare(`
        SELECT id
        FROM oauth_accounts
        WHERE user_id = ?
      `).get(memberId);

      assert.equal(account, undefined);

      // Roll back to preserve the seeded test user.
      throw new Error('TEST_ROLLBACK');
    });

    assert.throws(transaction, {
      message: 'TEST_ROLLBACK',
    });
  } finally {
    db.close();
  }
});