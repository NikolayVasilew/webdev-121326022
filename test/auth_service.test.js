const {
  test,
  before,
  after,
} = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'auth-service-test-')
);

const databasePath = path.join(
  tempDir,
  'test.db'
);

const oldDbPath = process.env.DATABASE_PATH;

process.env.DATABASE_PATH = databasePath;

const {
  openDatabase,
} = require('../src/data/database');

const {
  migrateDatabase,
} = require('../src/data/migrate');

const {
  seedDatabase,
} = require('../src/data/seed');

const {
  authenticateUser,
} = require('../src/services/authService');

before(() => {
  const db = openDatabase(databasePath);

  try {
    migrateDatabase(db);
    seedDatabase(db);
  } finally {
    db.close();
  }
});

after(() => {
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

// ========================================
// Missing email
// ========================================

test(
  'Auth Service rejects missing email',
  async () => {
    const result = await authenticateUser(
      undefined,
      'password123'
    );

    assert.equal(result, null);
  }
);

// ========================================
// Missing password
// ========================================

test(
  'Auth Service rejects missing password',
  async () => {
    const result = await authenticateUser(
      'student@example.com',
      undefined
    );

    assert.equal(result, null);
  }
);

// ========================================
// Unknown user
// ========================================

test(
  'Auth Service rejects nonexistent user',
  async () => {
    const result = await authenticateUser(
      'nonexistent@example.com',
      'password123'
    );

    assert.equal(result, null);
  }
);

// ========================================
// Incorrect password
// ========================================

test(
  'AC-2 Auth Service rejects incorrect password',
  async () => {
    const result = await authenticateUser(
      'student@example.com',
      'incorrect-password'
    );

    assert.equal(result, null);
  }
);

// ========================================
// Successful authentication
// ========================================

test(
  'AC-1 Auth Service authenticates valid member',
  async () => {
    const result = await authenticateUser(
      'student@example.com',
      'password123'
    );

    assert.ok(result);

    assert.equal(
      result.email,
      'student@example.com'
    );

    assert.equal(result.role, 'user');

    assert.ok(
      Number.isSafeInteger(result.id)
    );

    assert.equal(
      typeof result.name,
      'string'
    );
  }
);

// ========================================
// Sensitive data protection
// ========================================

test(
  'Auth Service does not expose password hash',
  async () => {
    const result = await authenticateUser(
      'student@example.com',
      'password123'
    );

    assert.ok(result);

    assert.deepEqual(
      Object.keys(result).sort(),
      ['id', 'name', 'email', 'role'].sort()
    );

    assert.equal(
      Object.hasOwn(result, 'password_hash'),
      false
    );

    assert.equal(
      Object.hasOwn(result, 'password'),
      false
    );
  }
);