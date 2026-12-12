
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');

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
  throw new Error('Unsafe test database');
}

const token = crypto.randomBytes(32).toString('hex');

const tokenHash = crypto
  .createHash('sha256')
  .update(token)
  .digest('hex');

function callTool(name, args = {}, overrides = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['mcp-server/server.postgres.js'],
      {
        env: {
          ...process.env,
          DATABASE_URL: testUrl,
          MCP_TOKEN: token,
          MCP_TOKEN_SHA256: tokenHash,
          MCP_USER_ID: '1',
          ...overrides
        },
        stdio: ['pipe', 'pipe', 'pipe']
      }
    );

    let output = '';
    let finished = false;

    function finish(error, result) {
      if (finished) return;

      finished = true;
      clearTimeout(timer);
      child.kill();

      if (error) {
        reject(error);
      } else {
        resolve(result);
      }
    }

    const timer = setTimeout(() => {
      finish(new Error('MCP request timed out'));
    }, 10000);

    child.on('error', error => finish(error));

    child.on('exit', code => {
      finish(new Error(`MCP exited early: ${code}`));
    });

    child.stderr.resume();

    child.stdout.on('data', chunk => {
      output += chunk.toString();

      const newline = output.indexOf('\n');

      if (newline === -1) return;

      try {
        const response = JSON.parse(
          output.slice(0, newline)
        );

        assert.equal(response.id, 1);

        finish(null, response);
      } catch (error) {
        finish(error);
      }
    });

    child.stdin.on('error', error => finish(error));

    child.stdin.write(JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name,
        arguments: args
      }
    }) + '\n');
  });
}

function readData(response) {
  assert.equal(response.result.isError, false);

  return JSON.parse(
    response.result.content[0].text
  );
}

function assertToolError(response, message) {
  assert.equal(response.result.isError, true);

  assert.equal(
    response.result.content[0].text,
    message
  );
}

test('AC-15 PG-MCP-01: List upcoming events', async () => {
  const events = readData(
    await callTool('list_upcoming_events')
  );

  assert.ok(Array.isArray(events));
  assert.ok(events.length >= 3);

  assert.ok(events.every(event =>
    event.published === 1 &&
    event.cancelled === 0
  ));
});

test('AC-15 PG-MCP-02: Get event details', async () => {
  const event = readData(
    await callTool('get_event_details', {
      eventId: 1
    })
  );

  assert.equal(event.id, 1);
});

test('AC-15 PG-MCP-03: Get available places', async () => {
  const result = readData(
    await callTool('get_available_places', {
      eventId: 1
    })
  );

  assert.equal(result.eventId, 1);
  assert.ok(Number.isInteger(result.availablePlaces));
  assert.ok(result.availablePlaces >= 0);
});

test('PG-MCP-04: List active clubs', async () => {
  const clubs = readData(
    await callTool('list_clubs')
  );

  assert.ok(Array.isArray(clubs));
  assert.ok(clubs.length >= 5);
});

test('PG-MCP-05: Reject missing token', async () => {
  assertToolError(
    await callTool('list_upcoming_events', {}, {
      MCP_TOKEN: ''
    }),
    'MCP authentication required'
  );
});

test('PG-MCP-06: Reject invalid token', async () => {
  assertToolError(
    await callTool('list_clubs', {}, {
      MCP_TOKEN: 'invalid-test-token'
    }),
    'Invalid MCP credentials'
  );
});

test('PG-MCP-07: Reject nonexistent user', async () => {
  assertToolError(
    await callTool('list_upcoming_events', {}, {
      MCP_USER_ID: '2147483647'
    }),
    'MCP user not found'
  );
});

test('PG-MCP-08: Reject invalid event ID', async () => {
  assertToolError(
    await callTool('get_event_details', {
      eventId: -1
    }),
    'Invalid event ID'
  );
});

test('PG-MCP-09: Reject unexpected arguments', async () => {
  assertToolError(
    await callTool('list_clubs', {
      userId: 2
    }),
    'Unexpected tool arguments'
  );
});

test('PG-MCP-10: Reject nonexistent event', async () => {
  assertToolError(
    await callTool('get_event_details', {
      eventId: 2147483647
    }),
    'Event not found'
  );
});


test('PG-MCP-11: Reject cancelled event', async () => {
  const { Client } = require('pg');

  const client = new Client({
    connectionString: testUrl
  });

  await client.connect();

  let eventId;

  try {
    const organizer = await client.query(`
      SELECT id
      FROM users
      WHERE role = 'admin'
      ORDER BY id
      LIMIT 1
    `);

    assert.ok(organizer.rows.length > 0);

    const result = await client.query(`
      INSERT INTO events (
        title,
        description,
        event_date,
        event_time,
        location,
        max_capacity,
        published,
        cancelled,
        organizer_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, 1, 1, $7)
      RETURNING id
    `, [
      'MCP Cancelled Event Test',
      'Temporary automated test event',
      '2099-12-20',
      '12:00',
      'Test Hall',
      10,
      organizer.rows[0].id
    ]);

    eventId = result.rows[0].id;

    assertToolError(
      await callTool('get_event_details', {
        eventId
      }),
      'Event not found'
    );
  } finally {
    try {
      if (eventId !== undefined) {
        await client.query(
          'DELETE FROM events WHERE id = $1',
          [eventId]
        );
      }
    } finally {
      await client.end();
    }
  }
});


test('PG-MCP-12: All project tools require authentication', async () => {
  const tools = [
    ['list_upcoming_events', {}],
    ['get_event_details', { eventId: 1 }],
    ['get_available_places', { eventId: 1 }],
    ['list_clubs', {}]
  ];

  for (const [name, args] of tools) {
    assertToolError(
      await callTool(name, args, {
        MCP_TOKEN: '',
        MCP_TOKEN_SHA256: '',
        MCP_USER_ID: ''
      }),
      'MCP authentication required'
    );
  }
});
