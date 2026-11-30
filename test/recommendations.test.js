const {
  test,
  before,
  beforeEach,
  after,
} = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'eventhub-ai-')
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

const eventService = require(
  '../src/services/eventService'
);

const recommendationService = require(
  '../src/services/recommendationService'
);

const geminiClient = require(
  '../src/clients/geminiClient'
);

let userId;
let eventIds;

function withDatabase(callback) {
  const db = openDatabase();

  try {
    return callback(db);
  } finally {
    db.close();
  }
}

before(() => {
  withDatabase(db => {
    migrateDatabase(db);
    seedDatabase(db);

    userId = db.prepare(`
      SELECT id
      FROM users
      WHERE email = ?
    `).get('student@example.com').id;

    eventIds = db.prepare(`
      SELECT id
      FROM events
      ORDER BY id
    `).all().map(event => event.id);
  });
});

beforeEach(() => {
  withDatabase(db => {
    db.prepare(`
      DELETE FROM registrations
    `).run();

    const update = db.prepare(`
      UPDATE events
      SET published = 1,
          cancelled = 0,
          max_capacity = 10,
          event_date = ?
      WHERE id = ?
    `);

    eventIds.forEach((id, index) => {
      const date = new Date();

      date.setUTCDate(
        date.getUTCDate() + index + 10
      );

      update.run(
        date.toISOString().slice(0, 10),
        id
      );
    });
  });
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

// AC-13: Successful AI recommendations.

test(
  'AC-13 Gemini recommends existing eligible events',
  async () => {
    const fakeClient = {
      async generateRecommendations(events) {
        assert.equal(events.length, 3);

        assert.equal(
          events[0].email,
          undefined
        );

        return {
          eventIds: [
            events[1].id,
            events[0].id,
          ],
        };
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.source, 'gemini');

    assert.deepEqual(
      result.recommendations.map(e => e.id),
      [eventIds[1], eventIds[0]]
    );
  }
);

// AC-14: Provider failure.

test(
  'AC-14 provider failure returns deterministic fallback',
  async () => {
    const fakeClient = {
      async generateRecommendations() {
        throw new Error('Provider unavailable');
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.source, 'fallback');

    assert.deepEqual(
      result.recommendations.map(e => e.id),
      eventIds
    );
  }
);

// Missing API key.

test(
  'AC-14 missing API key uses fallback without network calls',
  async () => {
    const fakeClient = {
      generateRecommendations(events) {
        return geminiClient
          .generateRecommendations(events, {
            apiKey: '',
            model: 'test-model',

            fetchClient() {
              assert.fail(
                'Network must not be called'
              );
            },
          });
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.source, 'fallback');
    assert.equal(result.recommendations.length, 3);
  }
);

// Timeout.

test(
  'AC-14 timeout triggers fallback',
  async () => {
    const fakeClient = {
      generateRecommendations(events) {
        return geminiClient
          .generateRecommendations(events, {
            apiKey: 'fake-key',
            model: 'test-model',
            timeoutMs: 20,

            fetchClient(url, options) {
              return new Promise(
                (resolve, reject) => {
                  const keepAlive = setTimeout(
                    () => reject(
                      new Error('Test deadline')
                    ),
                    1000
                  );

                  options.signal.addEventListener(
                    'abort',
                    () => {
                      clearTimeout(keepAlive);
                      reject(options.signal.reason);
                    },
                    { once: true }
                  );
                }
              );
            },
          });
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.source, 'fallback');
    assert.equal(result.recommendations.length, 3);
  }
);

// Invalid event ID.

test(
  'AC-14 invented event ID triggers fallback',
  async () => {
    const fakeClient = {
      async generateRecommendations() {
        return {
          eventIds: [99999999],
        };
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.source, 'fallback');

    assert.deepEqual(
      result.recommendations.map(e => e.id),
      eventIds
    );
  }
);

// Duplicate IDs.

test(
  'Duplicate AI event IDs trigger fallback',
  async () => {
    const fakeClient = {
      async generateRecommendations() {
        return {
          eventIds: [
            eventIds[0],
            eventIds[0],
          ],
        };
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.source, 'fallback');
  }
);

// Invalid response structure.

test(
  'Invalid AI response structure triggers fallback',
  async () => {
    const fakeClient = {
      async generateRecommendations() {
        return {
          unexpected: true,
        };
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.source, 'fallback');
  }
);

// Rate limit and provider errors.

for (const status of [429, 500]) {
  test(
    `AC-14 HTTP ${status} triggers fallback`,
    async () => {
      const fakeClient = {
        generateRecommendations(events) {
          return geminiClient
            .generateRecommendations(events, {
              apiKey: 'fake-key',
              model: 'test-model',

              async fetchClient() {
                return new Response('', {
                  status,
                });
              },
            });
        },
      };

      const result =
        await recommendationService
          .getRecommendations(userId, {
            client: fakeClient,
          });

      assert.equal(result.source, 'fallback');
      assert.equal(result.recommendations.length, 3);
    }
  );
}

// Cancelled and unpublished events.

test(
  'Recommendations exclude cancelled and unpublished events',
  async () => {
    withDatabase(db => {
      db.prepare(`
        UPDATE events
        SET cancelled = 1
        WHERE id = ?
      `).run(eventIds[0]);

      db.prepare(`
        UPDATE events
        SET published = 0
        WHERE id = ?
      `).run(eventIds[1]);
    });

    const fakeClient = {
      async generateRecommendations(events) {
        assert.deepEqual(
          events.map(e => e.id),
          [eventIds[2]]
        );

        return {
          eventIds: [eventIds[2]],
        };
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.deepEqual(
      result.recommendations.map(e => e.id),
      [eventIds[2]]
    );
  }
);

// Already registered events.

test(
  'Recommendations exclude already registered events',
  async () => {
    eventService.registerForEvent(
      userId,
      eventIds[0]
    );

    const fakeClient = {
      async generateRecommendations(events) {
        assert.equal(
          events.some(
            e => e.id === eventIds[0]
          ),
          false
        );

        return {
          eventIds: events.map(e => e.id),
        };
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.recommendations.length, 2);
  }
);

// No available events.

test(
  'No eligible events returns an empty list without calling AI',
  async () => {
    withDatabase(db => {
      db.prepare(`
        UPDATE events
        SET cancelled = 1
      `).run();
    });

    const fakeClient = {
      async generateRecommendations() {
        assert.fail(
          'AI must not be called'
        );
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.deepEqual(result, {
      source: 'fallback',
      recommendations: [],
    });
  }
);

// Valid Gemini API response.

test(
  'Gemini client parses a valid provider response',
  async () => {
    const result =
      await geminiClient.generateRecommendations(
        [{ id: 1 }],
        {
          apiKey: 'fake-key',
          model: 'test-model',

          async fetchClient(url, options) {
            assert.ok(
              url.includes(
                'generativelanguage.googleapis.com'
              )
            );

            assert.equal(
              options.headers['x-goog-api-key'],
              'fake-key'
            );

            assert.ok(options.signal);

            return new Response(
              JSON.stringify({
                candidates: [
                  {
                    content: {
                      parts: [
                        {
                          text: '{"eventIds":[1]}',
                        },
                      ],
                    },
                  },
                ],
              }),
              {
                status: 200,
              }
            );
          },
        }
      );

    assert.deepEqual(result, {
      eventIds: [1],
    });
  }
);

// Invalid JSON.

test(
  'AC-14 malformed Gemini JSON triggers fallback',
  async () => {
    const fakeClient = {
      generateRecommendations(events) {
        return geminiClient
          .generateRecommendations(events, {
            apiKey: 'fake-key',
            model: 'test-model',

            async fetchClient() {
              return new Response(
                JSON.stringify({
                  candidates: [
                    {
                      content: {
                        parts: [
                          {
                            text: 'Invalid JSON',
                          },
                        ],
                      },
                    },
                  ],
                }),
                {
                  status: 200,
                }
              );
            },
          });
      },
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient,
        });

    assert.equal(result.source, 'fallback');
  }
);

test(
  'Recommendations exclude full events',
  async () => {
    withDatabase(db => {
      db.prepare(`
        UPDATE events
        SET max_capacity = 1
        WHERE id = ?
      `).run(eventIds[0]);

      const anotherUser = db.prepare(`
        SELECT id
        FROM users
        WHERE id != ?
        LIMIT 1
      `).get(userId);

      db.prepare(`
        INSERT INTO registrations (
          user_id,
          event_id
        )
        VALUES (?, ?)
      `).run(
        anotherUser.id,
        eventIds[0]
      );
    });

    let suppliedIds;

    const fakeClient = {
      async generateRecommendations(events) {
        suppliedIds = events.map(e => e.id);

        return {
          eventIds: suppliedIds
        };
      }
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient
        });

    assert.equal(result.source, 'gemini');

    assert.deepEqual(
      suppliedIds,
      [eventIds[1], eventIds[2]]
    );

    assert.deepEqual(
      result.recommendations.map(e => e.id),
      [eventIds[1], eventIds[2]]
    );
  }
);

test(
  'Recommendations exclude past events',
  async () => {
    withDatabase(db => {
      db.prepare(`
        UPDATE events
        SET event_date = '2000-01-01'
        WHERE id = ?
      `).run(eventIds[0]);
    });

    const fakeClient = {
      async generateRecommendations(events) {
        return {
          eventIds: events.map(e => e.id)
        };
      }
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient
        });

    assert.equal(result.source, 'gemini');

    assert.deepEqual(
      result.recommendations.map(e => e.id),
      [eventIds[1], eventIds[2]]
    );
  }
);

test(
  'Recommendations recheck eligibility after AI response',
  async () => {
    const fakeClient = {
      async generateRecommendations() {
        withDatabase(db => {
          db.prepare(`
            UPDATE events
            SET cancelled = 1
            WHERE id = ?
          `).run(eventIds[0]);
        });

        return {
          eventIds: [
            eventIds[0],
            eventIds[1]
          ]
        };
      }
    };

    const result =
      await recommendationService
        .getRecommendations(userId, {
          client: fakeClient
        });

    assert.equal(result.source, 'gemini');

    assert.deepEqual(
      result.recommendations.map(e => e.id),
      [eventIds[1]]
    );
  }
);