const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const { validateConfig } = require('../src/config');

const expectedError = 'missing SESSION_SECRET: see .env.example';

test('Missing SESSION_SECRET is rejected', () => {
  assert.deepEqual(validateConfig({}), [expectedError]);
});

test('Empty SESSION_SECRET is rejected', () => {
  assert.deepEqual(validateConfig({ SESSION_SECRET: '' }), [expectedError]);
});

test('Whitespace SESSION_SECRET is rejected', () => {
  assert.deepEqual(validateConfig({ SESSION_SECRET: '   ' }), [expectedError]);
});

test('Insecure SESSION_SECRET is rejected', () => {
  assert.deepEqual(
    validateConfig({
      SESSION_SECRET: 'eventhub-super-secret-key',
    }),
    [expectedError],
  );
});

test('Invalid SESSION_SECRET type is rejected', () => {
  assert.deepEqual(validateConfig({ SESSION_SECRET: 123 }), [expectedError]);
});

test('Valid SESSION_SECRET is accepted', () => {
  assert.deepEqual(
    validateConfig({
      SESSION_SECRET: 'valid-test-secret-123456',
    }),
    [],
  );
});

test('Google OAuth configuration is optional', () => {
  assert.deepEqual(
    validateConfig({
      SESSION_SECRET: 'valid-test-secret',
    }),
    [],
  );
});

test('Gemini configuration is optional', () => {
  assert.deepEqual(
    validateConfig({
      SESSION_SECRET: 'valid-test-secret',
      GEMINI_API_KEY: '',
      GEMINI_MODEL: '',
    }),
    [],
  );
});

test('Invalid startup exits before database migration', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'eventhub-config-'));

  const databasePath = path.join(directory, 'test.db');

  try {
    const result = spawnSync(
      process.execPath,
      [path.resolve(__dirname, '../src/server.js')],
      {
        cwd: directory,
        env: {
          PATH: process.env.PATH,
          NODE_ENV: 'test',
          SESSION_SECRET: '',
          DATABASE_PATH: databasePath,
        },
        encoding: 'utf8',
        timeout: 5000,
      },
    );

    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(expectedError));
    assert.ok(!result.stdout.includes('Server running'));
    assert.equal(fs.existsSync(databasePath), false);
  } finally {
    fs.rmSync(directory, {
      recursive: true,
      force: true,
    });
  }
});
