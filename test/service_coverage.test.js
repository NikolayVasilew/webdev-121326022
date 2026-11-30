const {
  test,
  before,
  after,
} = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'service-coverage-')
);

const databasePath = path.join(
  tempDir,
  'test.db'
);

const oldEnvironment = {
  ...process.env,
};

process.env.DATABASE_PATH = databasePath;

process.env.GOOGLE_CLIENT_ID =
  'test-google-client';

process.env.GOOGLE_CLIENT_SECRET =
  'test-google-secret';

process.env.GOOGLE_CALLBACK_URL =
  'http://localhost:3000/auth/google/callback';

const {
  openDatabase,
} = require('../src/data/database');

const {
  migrateDatabase,
} = require('../src/data/migrate');

const {
  seedDatabase,
} = require('../src/data/seed');

const userRepository = require(
  '../src/data/userRepository'
);

const eventService = require(
  '../src/services/eventService'
);

const organizerService = require(
  '../src/services/organizerService'
);

const googleOAuthService = require(
  '../src/services/googleOAuthService'
);

const mcpAuthService = require(
  '../src/services/mcpAuthService'
);

const recommendationService = require(
  '../src/services/recommendationService'
);

let memberId;
let organizerId;

function withDatabase(callback) {
  const db = openDatabase(databasePath);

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

    memberId = db.prepare(`
      SELECT id
      FROM users
      WHERE email = ?
    `).get('student@example.com').id;

    organizerId = db.prepare(`
      SELECT id
      FROM users
      WHERE email = ?
    `).get('admin@example.com').id;
  });
});

after(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in oldEnvironment)) {
      delete process.env[key];
    }
  }

  for (const [key, value] of Object.entries(
    oldEnvironment
  )) {
    process.env[key] = value;
  }

  fs.rmSync(tempDir, {
    recursive: true,
    force: true,
  });
});

// ========================================
// Event Service
// ========================================

test(
  'Available places refuses nonexistent event',
  () => {
    assert.throws(
      () => eventService.getAvailablePlaces(
        999999
      ),
      {
        code: 'EVENT_NOT_FOUND',
      }
    );
  }
);

// ========================================
// Organizer Service
// ========================================

function validEvent(overrides = {}) {
  return {
    title: 'Coverage Test Event',
    description: 'Service coverage test',
    event_date: '2030-12-10',
    event_time: '10:00',
    location: 'Technical University',
    max_capacity: 20,
    published: 1,
    ...overrides,
  };
}

test(
  'Organizer Service rejects regular member',
  () => {
    assert.throws(
      () => organizerService.listOrganizerEvents(
        memberId
      ),
      {
        code: 'FORBIDDEN',
      }
    );
  }
);

test(
  'Organizer Service rejects nonexistent user',
  () => {
    assert.throws(
      () => organizerService.listOrganizerEvents(
        999999
      ),
      {
        code: 'FORBIDDEN',
      }
    );
  }
);

for (const input of [
  null,
  undefined,
  [],
  'invalid',
]) {
  test(
    `Organizer rejects invalid input: ${String(input)}`,
    () => {
      assert.throws(
        () => organizerService.createEvent(
          organizerId,
          input
        ),
        {
          code: 'INVALID_EVENT',
        }
      );
    }
  );
}

for (const field of [
  'title',
  'description',
  'event_date',
  'event_time',
  'location',
]) {
  test(
    `Organizer rejects empty ${field}`,
    () => {
      assert.throws(
        () => organizerService.createEvent(
          organizerId,
          validEvent({
            [field]: '   ',
          })
        ),
        {
          code: 'INVALID_EVENT',
        }
      );
    }
  );
}

test(
  'Organizer rejects non-string title',
  () => {
    assert.throws(
      () => organizerService.createEvent(
        organizerId,
        validEvent({
          title: 123,
        })
      ),
      {
        code: 'INVALID_EVENT',
      }
    );
  }
);

test(
  'Organizer rejects invalid date format',
  () => {
    assert.throws(
      () => organizerService.createEvent(
        organizerId,
        validEvent({
          event_date: '10/12/2030',
        })
      ),
      {
        code: 'INVALID_EVENT',
      }
    );
  }
);

test(
  'Organizer rejects invalid calendar date',
  () => {
    assert.throws(
      () => organizerService.createEvent(
        organizerId,
        validEvent({
          event_date: '2030-02-30',
        })
      ),
      {
        code: 'INVALID_EVENT',
      }
    );
  }
);

test(
  'Organizer rejects invalid month',
  () => {
    assert.throws(
      () => organizerService.createEvent(
        organizerId,
        validEvent({
          event_date: '2030-13-10',
        })
      ),
      {
        code: 'INVALID_EVENT',
      }
    );
  }
);

test(
  'Organizer rejects invalid event time',
  () => {
    assert.throws(
      () => organizerService.createEvent(
        organizerId,
        validEvent({
          event_time: '25:70',
        })
      ),
      {
        code: 'INVALID_EVENT',
      }
    );
  }
);

test(
  'Organizer rejects fractional capacity',
  () => {
    assert.throws(
      () => organizerService.createEvent(
        organizerId,
        validEvent({
          max_capacity: 1.5,
        })
      ),
      {
        code: 'INVALID_EVENT',
      }
    );
  }
);

test(
  'Organizer rejects invalid published value',
  () => {
    assert.throws(
      () => organizerService.createEvent(
        organizerId,
        validEvent({
          published: 2,
        })
      ),
      {
        code: 'INVALID_EVENT',
      }
    );
  }
);

test(
  'Organizer defaults published to one',
  () => {
    const input = validEvent();

    delete input.published;

    const event =
      organizerService.createEvent(
        organizerId,
        input
      );

    assert.equal(event.published, 1);
  }
);

// ========================================
// Google OAuth Service
// ========================================

function validFlow(overrides = {}) {
  return {
    state: 'test-state',
    nonce: 'test-nonce',
    codeVerifier: 'test-verifier',
    mode: 'login',
    userId: null,
    createdAt: Date.now(),
    ...overrides,
  };
}

function validProfile(overrides = {}) {
  return {
    sub: 'google-test-subject',
    email: 'google@example.com',
    iss: 'https://accounts.google.com',
    aud: process.env.GOOGLE_CLIENT_ID,
    exp: Math.floor(Date.now() / 1000) + 3600,
    email_verified: true,
    nonce: 'test-nonce',
    ...overrides,
  };
}

test(
  'OAuth rejects invalid authorization mode',
  () => {
    assert.throws(
      () => googleOAuthService
        .createAuthorizationRequest({
          mode: 'invalid',
        }),
      {
        code: 'INVALID_OAUTH_MODE',
      }
    );
  }
);

test(
  'OAuth linking requires valid user ID',
  () => {
    assert.throws(
      () => googleOAuthService
        .createAuthorizationRequest({
          mode: 'link',
          userId: 0,
        }),
      {
        code: 'AUTHENTICATION_REQUIRED',
      }
    );
  }
);

test(
  'OAuth authorization defaults to login',
  () => {
    const result = googleOAuthService
      .createAuthorizationRequest();

    assert.equal(
      result.flow.mode,
      'login'
    );

    const url = new URL(
      result.authorizationUrl
    );

    assert.equal(
      url.searchParams.get(
        'code_challenge_method'
      ),
      'S256'
    );

    assert.equal(
      url.searchParams.get('code_challenge'),
      googleOAuthService.createCodeChallenge(
        result.flow.codeVerifier
      )
    );
  }
);

for (const flow of [
  null,
  validFlow({ createdAt: NaN }),
  validFlow({ createdAt: Date.now() + 60000 }),
  validFlow({ createdAt: Date.now() - 600000 }),
]) {
  test(
    'OAuth rejects missing or expired flow',
    () => {
      assert.throws(
        () => googleOAuthService.validateFlow(
          flow,
          'test-state'
        ),
        {
          code: 'OAUTH_FLOW_EXPIRED',
        }
      );
    }
  );
}

test(
  'OAuth rejects non-string state',
  () => {
    assert.throws(
      () => googleOAuthService.validateFlow(
        validFlow(),
        123
      ),
      {
        code: 'INVALID_OAUTH_STATE',
      }
    );
  }
);

test(
  'OAuth rejects different state length',
  () => {
    assert.throws(
      () => googleOAuthService.validateFlow(
        validFlow(),
        'wrong'
      ),
      {
        code: 'INVALID_OAUTH_STATE',
      }
    );
  }
);

test(
  'OAuth rejects invalid stored mode',
  () => {
    assert.throws(
      () => googleOAuthService.validateFlow(
        validFlow({
          mode: 'invalid',
        }),
        'test-state'
      ),
      {
        code: 'INVALID_OAUTH_MODE',
      }
    );
  }
);

for (const currentUserId of [
  null,
  0,
  999999,
]) {
  test(
    'OAuth rejects invalid linking identity',
    () => {
      assert.throws(
        () => googleOAuthService.validateFlow(
          validFlow({
            mode: 'link',
            userId: memberId,
          }),
          'test-state',
          currentUserId
        ),
        {
          code: 'AUTHENTICATION_REQUIRED',
        }
      );
    }
  );
}

test(
  'OAuth rejects missing authorization code',
  async () => {
    await assert.rejects(
      () => googleOAuthService.exchangeCode(
        '',
        'verifier'
      ),
      {
        code: 'INVALID_AUTHORIZATION_CODE',
      }
    );
  }
);

test(
  'OAuth rejects failed token exchange',
  async () => {
    const fakeFetch = async () => ({
      ok: false,
      status: 400,
    });

    await assert.rejects(
      () => googleOAuthService.exchangeCode(
        'code',
        'verifier',
        fakeFetch
      ),
      {
        code: 'OAUTH_TOKEN_EXCHANGE_FAILED',
      }
    );
  }
);

test(
  'OAuth rejects missing ID token',
  async () => {
    const fakeFetch = async () => ({
      ok: true,
      json: async () => ({}),
    });

    await assert.rejects(
      () => googleOAuthService.exchangeCode(
        'code',
        'verifier',
        fakeFetch
      ),
      {
        code: 'MISSING_ID_TOKEN',
      }
    );
  }
);

test(
  'OAuth rejects empty ID token',
  async () => {
    const fakeFetch = async () => ({
      ok: true,
      json: async () => ({
        id_token: '',
      }),
    });

    await assert.rejects(
      () => googleOAuthService.exchangeCode(
        'code',
        'verifier',
        fakeFetch
      ),
      {
        code: 'MISSING_ID_TOKEN',
      }
    );
  }
);

for (const profile of [
  null,
  validProfile({ sub: 123 }),
  validProfile({ sub: '' }),
  validProfile({ email: 123 }),
  validProfile({ email: '' }),
]) {
  test(
    'OAuth rejects invalid Google profile',
    () => {
      assert.throws(
        () => googleOAuthService.validateProfile(
          profile,
          'test-nonce'
        ),
        {
          code: 'INVALID_GOOGLE_PROFILE',
        }
      );
    }
  );
}

test(
  'OAuth rejects invalid issuer',
  () => {
    assert.throws(
      () => googleOAuthService.validateProfile(
        validProfile({
          iss: 'https://invalid.example.com',
        }),
        'test-nonce'
      ),
      {
        code: 'INVALID_GOOGLE_ISSUER',
      }
    );
  }
);

test(
  'OAuth accepts alternate Google issuer',
  () => {
    const profile =
      googleOAuthService.validateProfile(
        validProfile({
          iss: 'accounts.google.com',
        }),
        'test-nonce'
      );

    assert.equal(
      profile.email_verified,
      true
    );
  }
);

test(
  'OAuth rejects invalid audience',
  () => {
    assert.throws(
      () => googleOAuthService.validateProfile(
        validProfile({
          aud: 'wrong-client',
        }),
        'test-nonce'
      ),
      {
        code: 'INVALID_GOOGLE_AUDIENCE',
      }
    );
  }
);

for (const exp of [
  0,
  NaN,
]) {
  test(
    'OAuth rejects expired or invalid token',
    () => {
      assert.throws(
        () => googleOAuthService.validateProfile(
          validProfile({ exp }),
          'test-nonce'
        ),
        {
          code: 'EXPIRED_GOOGLE_TOKEN',
        }
      );
    }
  );
}

// ========================================
// MCP Authentication Service
// ========================================

function configureMcp() {
  const token = 'coverage-test-token';

  process.env.MCP_TOKEN = token;

  process.env.MCP_TOKEN_SHA256 = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  process.env.MCP_USER_ID =
    String(memberId);
}

test(
  'MCP rejects missing token hash',
  () => {
    configureMcp();

    delete process.env.MCP_TOKEN_SHA256;

    assert.throws(
      () => mcpAuthService.authenticateMcpCaller(),
      /MCP authentication required/
    );
  }
);

test(
  'MCP rejects malformed token hash',
  () => {
    configureMcp();

    process.env.MCP_TOKEN_SHA256 = 'invalid';

    assert.throws(
      () => mcpAuthService.authenticateMcpCaller(),
      /MCP authentication required/
    );
  }
);

for (const id of [
  'invalid',
  '0',
  '-1',
  '1.5',
]) {
  test(
    `MCP rejects invalid user ID: ${id}`,
    () => {
      configureMcp();

      process.env.MCP_USER_ID = id;

      assert.throws(
        () => mcpAuthService.authenticateMcpCaller(),
        /MCP authentication required/
      );
    }
  );
}

test(
  'MCP rejects unsupported user role',
  () => {
    configureMcp();

    const original =
      userRepository.findUserById;

    try {
      userRepository.findUserById = () => ({
        id: memberId,
        role: 'unsupported-role',
      });

      assert.throws(
        () => mcpAuthService.authenticateMcpCaller(),
        /MCP access forbidden/
      );
    } finally {
      userRepository.findUserById = original;
    }
  }
);

// ========================================
// Recommendation Service
// ========================================

test(
  'AI rejects empty recommendation array',
  () => {
    assert.throws(
      () => recommendationService
        .validateModelResponse(
          {
            eventIds: [],
          },
          []
        ),
      /INVALID_RECOMMENDATION_COUNT/
    );
  }
);

test(
  'AI rejects more than three recommendations',
  () => {
    assert.throws(
      () => recommendationService
        .validateModelResponse(
          {
            eventIds: [1, 2, 3, 4],
          },
          []
        ),
      /INVALID_RECOMMENDATION_COUNT/
    );
  }
);

test(
  'AI rejects null response',
  () => {
    assert.throws(
      () => recommendationService
        .validateModelResponse(null, []),
      /INVALID_MODEL_RESPONSE/
    );
  }
);

test(
  'AI rejects non-integer event ID',
  () => {
    assert.throws(
      () => recommendationService
        .validateModelResponse(
          {
            eventIds: ['1'],
          },
          [{ id: 1 }]
        ),
      /INVALID_EVENT_ID/
    );
  }
);

test(
  'AI uses fallback when all selected events become unavailable',
  async () => {
    const originalList =
      eventService.listUpcomingEvents;

    const originalRegistrations =
      eventService.listUserRegistrations;

    const originalPlaces =
      eventService.getAvailablePlaces;

    const events = [
      {
        id: 1,
        title: 'Event One',
        description: 'Test',
        event_date: '2030-12-10',
        event_time: '10:00',
        published: 1,
        cancelled: 0,
      },
      {
        id: 2,
        title: 'Event Two',
        description: 'Test',
        event_date: '2030-12-10',
        event_time: '10:00',
        published: 1,
        cancelled: 0,
      },
    ];

    let modelCalled = false;

    try {
      eventService.listUpcomingEvents = () =>
        modelCalled
          ? [events[1]]
          : events;

      eventService.listUserRegistrations =
        () => [];

      eventService.getAvailablePlaces =
        () => 10;

      const client = {
        async generateRecommendations() {
          modelCalled = true;

          return {
            eventIds: [1],
          };
        },
      };

      const result =
        await recommendationService
          .getRecommendations(
            memberId,
            { client }
          );

      assert.equal(
        result.source,
        'fallback'
      );

      assert.equal(
        result.recommendations.length,
        1
      );

      assert.equal(
        result.recommendations[0].id,
        2
      );
    } finally {
      eventService.listUpcomingEvents =
        originalList;

      eventService.listUserRegistrations =
        originalRegistrations;

      eventService.getAvailablePlaces =
        originalPlaces;
    }
  }
);