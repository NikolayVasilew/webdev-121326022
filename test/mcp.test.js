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

const { spawnSync } = require('node:child_process');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'eventhub-mcp-')
);

const databasePath = path.join(
  tempDir,
  'test.db'
);

const oldDbPath = process.env.DATABASE_PATH;

process.env.DATABASE_PATH = databasePath;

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

const clubService = require(
  '../src/services/clubService'
);

const token = crypto
  .randomBytes(32)
  .toString('hex');

const tokenHash = crypto
  .createHash('sha256')
  .update(token)
  .digest('hex');

let userId;
let eventId;
let unpublishedEventId;
let cancelledEventId;

// Open an isolated test database.

function withDatabase(callback) {
  const db = openDatabase();

  try {
    return callback(db);
  } finally {
    db.close();
  }
}

// Prepare test data.

before(() => {
  withDatabase(db => {
    migrateDatabase(db);
    seedDatabase(db);

    userId = db.prepare(`
      SELECT id
      FROM users
      WHERE email = ?
    `).get('student@example.com').id;

    const events = db.prepare(`
      SELECT id
      FROM events
      ORDER BY id
    `).all();

    eventId = events[0].id;
    unpublishedEventId = events[1].id;
    cancelledEventId = events[2].id;

    db.prepare(`
      UPDATE events
      SET published = 0
      WHERE id = ?
    `).run(unpublishedEventId);

    db.prepare(`
      UPDATE events
      SET cancelled = 1
      WHERE id = ?
    `).run(cancelledEventId);
  });
});

// Clean up the temporary database.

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

// Send a real JSON-RPC request to the MCP server.

function sendMcpRequest(
  method,
  params = {},
  envOverrides = {}
) {
  const request = {
    jsonrpc: '2.0',
    id: 1,
    method,
    params,
  };

  const result = spawnSync(
    process.execPath,
    [
      path.join(
        __dirname,
        '..',
        'mcp-server',
        'server.js'
      ),
    ],
    {
      cwd: path.join(__dirname, '..'),

      input:
        JSON.stringify(request) + '\n',

      encoding: 'utf8',

      timeout: 10000,

      env: {
        ...process.env,

        DATABASE_PATH: databasePath,

        MCP_TOKEN: token,

        MCP_TOKEN_SHA256: tokenHash,

        MCP_USER_ID: String(userId),

        ...envOverrides,
      },
    }
  );

  assert.ifError(result.error);

  assert.equal(
    result.status,
    0,
    result.stderr
  );

  const lines = result.stdout
    .trim()
    .split(/\r?\n/);

  assert.equal(
    lines.length,
    1,
    'MCP stdout must contain one JSON reply'
  );

  return JSON.parse(lines[0]);
}

// Execute an MCP tool.

function callTool(
  name,
  args = {},
  envOverrides = {}
) {
  return sendMcpRequest(
    'tools/call',
    {
      name,
      arguments: args,
    },
    envOverrides
  );
}

// Read successful tool data.

function readToolData(response) {
  assert.equal(
    response.result.isError,
    false
  );

  return JSON.parse(
    response.result.content[0].text
  );
}

// Verify an MCP tool error.

function assertToolError(
  response,
  expectedMessage
) {
  assert.equal(
    response.result.isError,
    true
  );

  assert.equal(
    response.result.content[0].text,
    expectedMessage
  );
}

// --------------------------------------------------
// MCP protocol tests
// --------------------------------------------------

test(
  'MCP server supports initialize',
  () => {
    const response = sendMcpRequest(
      'initialize',
      {
        protocolVersion: '2025-11-25',
      }
    );

    assert.equal(
      response.result.protocolVersion,
      '2025-11-25'
    );

    assert.ok(
      response.result.capabilities.tools
    );
  }
);

test(
  'MCP preserves Exercise 1 tools and lists project tools',
  () => {
    const response = sendMcpRequest(
      'tools/list'
    );

    const names = response.result.tools.map(
      tool => tool.name
    );

    for (const name of [
      'find_lecture',
      'list_lectures',
      'list_upcoming_events',
      'get_event_details',
      'get_available_places',
      'list_clubs',
    ]) {
      assert.ok(
        names.includes(name),
        `Missing MCP tool: ${name}`
      );
    }
  }
);

test(
  'Exercise 1 lecture tool works without project authentication',
  () => {
    const response = callTool(
      'find_lecture',
      { number: 7 },
      { MCP_TOKEN: '' }
    );

    assert.equal(
      response.result.isError,
      false
    );

    assert.match(
      response.result.content[0].text,
      /Lecture 7/
    );
  }
);

// --------------------------------------------------
// AC-15: Event MCP tools
// --------------------------------------------------

test(
  'AC-15 authenticated MCP lists events through Event Service',
  () => {
    const response = callTool(
      'list_upcoming_events'
    );

    const events = readToolData(response);

    assert.deepEqual(
      events,
      eventService.listUpcomingEvents()
    );

    assert.ok(events.length > 0);

    assert.equal(
      events.some(
        event => event.id === unpublishedEventId
      ),
      false
    );

    assert.equal(
      events.some(
        event => event.id === cancelledEventId
      ),
      false
    );
  }
);

test(
  'AC-15 authenticated MCP retrieves event details',
  () => {
    const response = callTool(
      'get_event_details',
      { eventId }
    );

    assert.deepEqual(
      readToolData(response),
      eventService.getEventDetails(eventId)
    );
  }
);

test(
  'AC-15 authenticated MCP retrieves available places',
  () => {
    const response = callTool(
      'get_available_places',
      { eventId }
    );

    assert.deepEqual(
      readToolData(response),
      {
        eventId,

        availablePlaces:
          eventService.getAvailablePlaces(
            eventId
          ),
      }
    );
  }
);

test(
  'AC-15 available places reflect a real registration',
  () => {
    const beforeRegistration =
      eventService.getAvailablePlaces(
        eventId
      );

    const registration =
      eventService.registerForEvent(
        userId,
        eventId
      );

    try {
      const response = callTool(
        'get_available_places',
        { eventId }
      );

      assert.equal(
        readToolData(response).availablePlaces,
        beforeRegistration - 1
      );
    } finally {
      eventService.cancelRegistration(
        userId,
        registration.registrationId
      );
    }
  }
);

// --------------------------------------------------
// AC-15: Authentication and authorization
// --------------------------------------------------

for (const name of [
  'list_upcoming_events',
  'get_event_details',
  'get_available_places',
]) {
  test(
    `AC-15 ${name} refuses unauthenticated callers`,
    () => {
      const args =
        name === 'list_upcoming_events'
          ? {}
          : { eventId };

      const response = callTool(
        name,
        args,
        { MCP_TOKEN: '' }
      );

      assertToolError(
        response,
        'MCP authentication required'
      );
    }
  );
}

test(
  'AC-15 invalid MCP credentials are refused',
  () => {
    const response = callTool(
      'list_upcoming_events',
      {},
      { MCP_TOKEN: 'incorrect-token' }
    );

    assertToolError(
      response,
      'Invalid MCP credentials'
    );
  }
);

test(
  'AC-15 nonexistent MCP user is refused',
  () => {
    const response = callTool(
      'list_upcoming_events',
      {},
      { MCP_USER_ID: '99999999' }
    );

    assertToolError(
      response,
      'MCP user not found'
    );
  }
);

test(
  'AC-15 tool arguments cannot override caller identity',
  () => {
    const response = callTool(
      'list_upcoming_events',
      { userId: 999 }
    );

    assertToolError(
      response,
      'Unexpected tool arguments'
    );
  }
);

// --------------------------------------------------
// AC-15: Validation and protected event data
// --------------------------------------------------

test(
  'AC-15 invalid event ID is refused',
  () => {
    const response = callTool(
      'get_event_details',
      { eventId: -1 }
    );

    assertToolError(
      response,
      'Invalid event ID'
    );
  }
);

test(
  'AC-15 nonexistent event is refused',
  () => {
    const response = callTool(
      'get_event_details',
      { eventId: 99999999 }
    );

    assertToolError(
      response,
      'Event not found'
    );
  }
);

test(
  'AC-15 unpublished event details are protected',
  () => {
    const response = callTool(
      'get_event_details',
      { eventId: unpublishedEventId }
    );

    assertToolError(
      response,
      'Event not found'
    );
  }
);

test(
  'AC-15 cancelled event details are protected',
  () => {
    const response = callTool(
      'get_event_details',
      { eventId: cancelledEventId }
    );

    assertToolError(
      response,
      'Event not found'
    );
  }
);

test(
  'AC-15 hidden event capacity is protected',
  () => {
    const response = callTool(
      'get_available_places',
      { eventId: unpublishedEventId }
    );

    assertToolError(
      response,
      'Event not found'
    );
  }
);

test(
  'Unknown MCP tool returns protocol error',
  () => {
    const response = callTool(
      'unknown_tool'
    );

    assert.equal(
      response.error.code,
      -32602
    );
  }
);

// --------------------------------------------------
// AC-15: Club MCP tools
// --------------------------------------------------

test(
  'AC-15 authenticated MCP lists active clubs',
  () => {
    const response = callTool(
      'list_clubs'
    );

    const clubs = readToolData(response);

    assert.deepEqual(
      clubs,
      clubService.listClubs()
    );

    assert.equal(
      clubs.length,
      5
    );
  }
);

test(
  'AC-15 list_clubs refuses unauthenticated callers',
  () => {
    const response = callTool(
      'list_clubs',
      {},
      { MCP_TOKEN: '' }
    );

    assertToolError(
      response,
      'MCP authentication required'
    );
  }
);

test(
  'AC-15 list_clubs refuses invalid credentials',
  () => {
    const response = callTool(
      'list_clubs',
      {},
      { MCP_TOKEN: 'incorrect-token' }
    );

    assertToolError(
      response,
      'Invalid MCP credentials'
    );
  }
);

test(
  'AC-15 list_clubs refuses forged caller identity',
  () => {
    const response = callTool(
      'list_clubs',
      { userId: 999 }
    );

    assertToolError(
      response,
      'Unexpected tool arguments'
    );
  }
);

test(
  'AC-15 list_clubs excludes inactive clubs',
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
        'Hidden MCP Club',
        'Test club',
        'Testing'
      );
    });

    try {
      const response = callTool(
        'list_clubs'
      );

      const clubs = readToolData(response);

      assert.equal(
        clubs.some(
          club => club.name === 'Hidden MCP Club'
        ),
        false
      );

      assert.equal(
        clubs.length,
        5
      );
    } finally {
      withDatabase(db => {
        db.prepare(`
          DELETE FROM clubs
          WHERE name = ?
        `).run('Hidden MCP Club');
      });
    }
  }
);