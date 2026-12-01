process.env.SESSION_SECRET = 'eventhub-test-only-secret';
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
  path.join(os.tmpdir(), 'eventhub-clubs-')
);

const oldDbPath = process.env.DATABASE_PATH;

const oldSeedMemberEmail =
  process.env.SEED_MEMBER_EMAIL;

const oldSeedMemberPassword =
  process.env.SEED_MEMBER_PASSWORD;

const oldSeedOrganizerEmail =
  process.env.SEED_ORGANIZER_EMAIL;

const oldSeedOrganizerPassword =
  process.env.SEED_ORGANIZER_PASSWORD;

process.env.SEED_MEMBER_EMAIL =
  'student@example.com';

process.env.SEED_MEMBER_PASSWORD =
  'password123';

process.env.SEED_ORGANIZER_EMAIL =
  'admin@example.com';

process.env.SEED_ORGANIZER_PASSWORD =
  'admin123';

process.env.DATABASE_PATH = path.join(
  tempDir,
  'test.db'
);

const { openDatabase } = require(
  '../src/data/database'
);

const { migrateDatabase } = require(
  '../src/data/migrate'
);

const { seedDatabase } = require(
  '../src/data/seed'
);

const clubService = require(
  '../src/services/clubService'
);

const serverModule = require('../src/server');

const app = serverModule.app || serverModule;

let server;
let baseUrl;
let cookie;

function withDatabase(callback) {
  const db = openDatabase();

  try {
    return callback(db);
  } finally {
    db.close();
  }
}

before(async () => {
  withDatabase(db => {
    migrateDatabase(db);
    seedDatabase(db);
  });

  await new Promise(resolve => {
    server = app.listen(
      0,
      '127.0.0.1',
      resolve
    );
  });

  baseUrl =
    `http://127.0.0.1:${server.address().port}`;

  const response = await fetch(
    `${baseUrl}/api/login`,
    {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
      },

      body: JSON.stringify({
        email: 'student@example.com',
        password: 'password123',
      }),
    }
  );

  assert.equal(response.status, 200);

  cookie = response.headers
    .get('set-cookie')
    .split(';')[0];
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close(error => {
        if (error) reject(error);
        else resolve();
      });
    });
  }

  const originalEnvironment = {
    DATABASE_PATH: oldDbPath,

    SEED_MEMBER_EMAIL:
      oldSeedMemberEmail,

    SEED_MEMBER_PASSWORD:
      oldSeedMemberPassword,

    SEED_ORGANIZER_EMAIL:
      oldSeedOrganizerEmail,

    SEED_ORGANIZER_PASSWORD:
      oldSeedOrganizerPassword,
  };

  for (const [key, value] of Object.entries(
    originalEnvironment
  )) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  fs.rmSync(tempDir, {
    recursive: true,
    force: true,
  });
});

test(
  'Migration 006 creates clubs table',
  () => {
    withDatabase(db => {
      const table = db.prepare(`
        SELECT name
        FROM sqlite_master
        WHERE type = 'table'
          AND name = 'clubs'
      `).get();

      assert.equal(table.name, 'clubs');
    });
  }
);

test(
  'Clubs migration is idempotent',
  () => {
    withDatabase(db => {
      migrateDatabase(db);
      migrateDatabase(db);

      const result = db.prepare(`
        SELECT COUNT(*) AS count
        FROM schema_migrations
        WHERE name = ?
      `).get('006_create_clubs.sql');

      assert.equal(result.count, 1);
    });
  }
);

test(
  'Seed creates five demonstration clubs',
  () => {
    assert.equal(
      clubService.listClubs().length,
      5
    );
  }
);

test(
  'Repeated seed does not duplicate clubs',
  () => {
    withDatabase(db => {
      seedDatabase(db);
      seedDatabase(db);
    });

    assert.equal(
      clubService.listClubs().length,
      5
    );
  }
);

test(
  'Club names must be unique',
  () => {
    withDatabase(db => {
      assert.throws(
        () => {
          db.prepare(`
            INSERT INTO clubs (
              name,
              category
            )
            VALUES (?, ?)
          `).run(
            'Programming Club',
            'Technology'
          );
        },
        /UNIQUE constraint failed/
      );
    });
  }
);

test(
  'Club active field rejects invalid values',
  () => {
    withDatabase(db => {
      assert.throws(
        () => {
          db.prepare(`
            INSERT INTO clubs (
              name,
              category,
              active
            )
            VALUES (?, ?, ?)
          `).run(
            'Invalid Club',
            'Technology',
            2
          );
        },
        /CHECK constraint failed/
      );
    });
  }
);

test(
  'Club Service excludes inactive clubs',
  () => {
    withDatabase(db => {
      db.prepare(`
        INSERT INTO clubs (
          name,
          description,
          category,
          active
        )
        VALUES (?, ?, ?, 0)
      `).run(
        'Inactive Club',
        'Test club',
        'Testing'
      );
    });

    const clubs = clubService.listClubs();

    assert.equal(clubs.length, 5);

    assert.equal(
      clubs.some(
        club => club.name === 'Inactive Club'
      ),
      false
    );
  }
);

test(
  'Club Service exposes only public fields',
  () => {
    const clubs = clubService.listClubs();

    for (const club of clubs) {
      assert.deepEqual(
        Object.keys(club).sort(),
        [
          'category',
          'description',
          'id',
          'name',
        ]
      );
    }
  }
);

test(
  'Clubs API requires authentication',
  async () => {
    const response = await fetch(
      `${baseUrl}/api/clubs`
    );

    assert.equal(response.status, 401);
  }
);

test(
  'Authenticated Clubs API reuses Club Service',
  async () => {
    const response = await fetch(
      `${baseUrl}/api/clubs`,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    assert.equal(response.status, 200);

    const data = await response.json();

    assert.deepEqual(
      data.clubs,
      clubService.listClubs()
    );

    assert.equal(
      response.headers.get('cache-control'),
      'no-store'
    );
  }
);

test(
  'Clubs API handles service failure',
  async () => {
    const original = clubService.listClubs;

    clubService.listClubs = () => {
      throw new Error('Simulated failure');
    };

    try {
      const response = await fetch(
        `${baseUrl}/api/clubs`,
        {
          headers: {
            Cookie: cookie,
          },
        }
      );

      assert.equal(response.status, 500);

      assert.deepEqual(
        await response.json(),
        {
          error: 'Could not load clubs',
        }
      );
    } finally {
      clubService.listClubs = original;
    }
  }
);

test(
  'Club Service returns an empty list when no clubs are active',
  () => {
    withDatabase(db => {
      db.prepare(`
        UPDATE clubs SET active = 0
      `).run();
    });

    try {
      assert.deepEqual(
        clubService.listClubs(),
        []
      );
    } finally {
      withDatabase(db => {
        db.prepare(`
          UPDATE clubs
          SET active = 1
          WHERE name != ?
        `).run('Inactive Club');
      });
    }
  }
);