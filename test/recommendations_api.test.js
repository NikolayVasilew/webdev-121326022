process.env.SESSION_SECRET = 'eventhub-test-only-secret';
const {
  test,
  before,
  after
} = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'eventhub-ai-api-')
);

const oldDbPath = process.env.DATABASE_PATH;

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

const geminiClient = require(
  '../src/clients/geminiClient'
);

const { app } = require('../src/server');

const originalGenerate =
  geminiClient.generateRecommendations;

let server;
let baseUrl;
let cookie;

before(async () => {
  const db = openDatabase();

  try {
    migrateDatabase(db);
    seedDatabase(db);

    const events = db.prepare(`
      SELECT id
      FROM events
      ORDER BY id
    `).all();

    const update = db.prepare(`
      UPDATE events
      SET event_date = ?
      WHERE id = ?
    `);

    events.forEach((event, index) => {
      const date = new Date();

      date.setUTCDate(
        date.getUTCDate() + 10 + index
      );

      update.run(
        date.toISOString().slice(0, 10),
        event.id
      );
    });
  } finally {
    db.close();
  }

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
        'Content-Type': 'application/json'
      },

      body: JSON.stringify({
        email: 'student@example.com',
        password: 'password123'
      })
    }
  );

  assert.equal(response.status, 200);

  cookie = response.headers
    .get('set-cookie')
    .split(';')[0];
});

after(async () => {
  geminiClient.generateRecommendations =
    originalGenerate;

  if (server) {
    await new Promise((resolve, reject) => {
      server.close(error => {
        if (error) reject(error);
        else resolve();
      });
    });
  }

  if (oldDbPath === undefined) {
    delete process.env.DATABASE_PATH;
  } else {
    process.env.DATABASE_PATH = oldDbPath;
  }

  fs.rmSync(tempDir, {
    recursive: true,
    force: true
  });
});

test(
  'Recommendations API requires authentication',
  async () => {
    const response = await fetch(
      `${baseUrl}/api/recommendations`
    );

    assert.equal(response.status, 401);
  }
);

test(
  'Recommendations page redirects visitors to login',
  async () => {
    const response = await fetch(
      `${baseUrl}/recommendations`,
      {
        redirect: 'manual'
      }
    );

    assert.equal(response.status, 302);

    assert.equal(
      response.headers.get('location'),
      '/login'
    );
  }
);

test(
  'Authenticated member can open recommendations page',
  async () => {
    const response = await fetch(
      `${baseUrl}/recommendations`,
      {
        headers: {
          Cookie: cookie
        }
      }
    );

    assert.equal(response.status, 200);

    const html = await response.text();

    assert.match(
      html,
      /AI Recommendations/
    );

    assert.match(
      html,
      /\/api\/recommendations/
    );
  }
);

test(
  'Direct HTML access cannot bypass authentication',
  async () => {
    const response = await fetch(
      `${baseUrl}/recommendations.html`
    );

    assert.equal(response.status, 404);
  }
);

test(
  'AC-13 authenticated API returns AI recommendations',
  async () => {
    let called = false;

    geminiClient.generateRecommendations =
      async events => {
        called = true;

        return {
          eventIds: [events[0].id]
        };
      };

    try {
      const response = await fetch(
        `${baseUrl}/api/recommendations`,
        {
          headers: {
            Cookie: cookie
          }
        }
      );

      assert.equal(response.status, 200);

      const data = await response.json();

      assert.equal(called, true);
      assert.equal(data.source, 'gemini');

      assert.equal(
        data.recommendations.length,
        1
      );

      assert.ok(
        data.recommendations[0]
          .availablePlaces > 0
      );

      assert.equal(
        response.headers.get('cache-control'),
        'no-store'
      );
    } finally {
      geminiClient.generateRecommendations =
        originalGenerate;
    }
  }
);

test(
  'AC-14 authenticated API returns fallback when AI fails',
  async () => {
    geminiClient.generateRecommendations =
      async () => {
        throw new Error(
          'Simulated provider failure'
        );
      };

    try {
      const response = await fetch(
        `${baseUrl}/api/recommendations`,
        {
          headers: {
            Cookie: cookie
          }
        }
      );

      assert.equal(response.status, 200);

      const data = await response.json();

      assert.equal(data.source, 'fallback');

      assert.equal(
        data.recommendations.length,
        3
      );
    } finally {
      geminiClient.generateRecommendations =
        originalGenerate;
    }
  }
);