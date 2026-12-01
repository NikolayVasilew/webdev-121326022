const readline = require('node:readline');
const fs = require('node:fs');
const path = require('node:path');

require('dotenv').config({
  path: path.join(__dirname, '..', '.env'),
  quiet: true,
});

const eventService = require('../src/services/postgres/eventService');
const clubService = require('../src/services/postgres/clubService');
const mcpAuthService = require('../src/services/postgres/mcpAuthService');

const lectures = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, 'lectures.json'),
    'utf8'
  )
);

function textResult(id, text, isError = false) {
  return {
    jsonrpc: '2.0',
    id,
    result: {
      content: [
        {
          type: 'text',
          text,
        },
      ],
      isError,
    },
  };
}

function jsonResult(id, data) {
  return textResult(
    id,
    JSON.stringify(data, null, 2)
  );
}

function protocolError(id, code, message) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: {
      code,
      message,
    },
  };
}

const tools = [
  {
    name: 'find_lecture',
    description: 'Retrieve a lecture by its number.',
    inputSchema: {
      type: 'object',
      properties: {
        number: {
          type: 'integer',
          description: 'Lecture number, 1 to 12',
        },
      },
      required: ['number'],
    },
  },

  {
    name: 'list_lectures',
    description:
      'List the number and title of every course lecture.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },

  {
    name: 'list_upcoming_events',
    description:
      'List published and non-cancelled club events available to the authenticated user.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },

  {
    name: 'get_event_details',
    description:
      'Retrieve details about a published and non-cancelled event by its ID.',
    inputSchema: {
      type: 'object',
      properties: {
        eventId: {
          type: 'integer',
          minimum: 1,
          description: 'Event ID',
        },
      },
      required: ['eventId'],
      additionalProperties: false,
    },
  },

  {
    name: 'get_available_places',
    description:
      'Return the number of available registration places for a visible event.',
    inputSchema: {
      type: 'object',
      properties: {
        eventId: {
          type: 'integer',
          minimum: 1,
          description: 'Event ID',
        },
      },
      required: ['eventId'],
      additionalProperties: false,
    },
  },

  {
    name: 'list_clubs',
    description:
      'List active student clubs available to the authenticated user.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
];

function validateArguments(args, allowedKeys) {
  if (
    !args ||
    typeof args !== 'object' ||
    Array.isArray(args)
  ) {
    throw new Error('Invalid tool arguments');
  }

  if (
    Object.keys(args).some(
      key => !allowedKeys.includes(key)
    )
  ) {
    throw new Error('Unexpected tool arguments');
  }
}

function validateEventId(eventId) {
  if (
    !Number.isSafeInteger(eventId) ||
    eventId <= 0 || eventId > 2147483647
  ) {
    throw new Error('Invalid event ID');
  }
}

async function getVisibleEvent(eventId) {
  validateEventId(eventId);

  const event = await eventService.getEventDetails(eventId);

  if (
    !event ||
    event.published !== 1 ||
    event.cancelled === 1
  ) {
    throw new Error('Event not found');
  }

  return event;
}

async function handleToolCall(id, name, args) {
  // Preserve the Exercise 1 tools.

  if (name === 'find_lecture') {
    const lecture = lectures.find(
      item => item.number === args.number
    );

    if (!lecture) {
      return textResult(
        id,
        'There is no lecture ' +
          args.number +
          '. The course has lectures 1 to 12.',
        true
      );
    }

    return textResult(
      id,
      'Lecture ' +
        lecture.number +
        ': ' +
        lecture.title +
        '. Topics: ' +
        lecture.topics
    );
  }

  if (name === 'list_lectures') {
    return textResult(
      id,
      lectures
        .map(
          item => item.number + '. ' + item.title
        )
        .join('\n')
    );
  }

  // Authenticated project tools.

  const projectTools = [
    'list_upcoming_events',
    'get_event_details',
    'get_available_places',
    'list_clubs',
  ];

  if (!projectTools.includes(name)) {
    return protocolError(
      id,
      -32602,
      'Unknown tool: ' + name
    );
  }

  try {
    // Authenticate before accessing project data.

    await mcpAuthService.authenticateMcpCaller();

    // List active student clubs.

    if (name === 'list_clubs') {
      validateArguments(args, []);

      const clubs = await clubService.listClubs();

      return jsonResult(id, clubs);
    }

    // List upcoming events.

    if (name === 'list_upcoming_events') {
      validateArguments(args, []);

      return jsonResult(
        id,
        await eventService.listUpcomingEvents()
      );
    }

    // Retrieve event details.

    if (name === 'get_event_details') {
      validateArguments(args, ['eventId']);

      return jsonResult(
        id,
        await getVisibleEvent(args.eventId)
      );
    }

    // Retrieve available registration places.

    if (name === 'get_available_places') {
      validateArguments(args, ['eventId']);

      await getVisibleEvent(args.eventId);

      return jsonResult(id, {
        eventId: args.eventId,

        availablePlaces:
          await eventService.getAvailablePlaces(
            args.eventId
          ),
      });
    }
  } catch (error) {
    const publicErrors = [
      'MCP authentication required',
      'Invalid MCP credentials',
      'MCP user not found',
      'MCP access forbidden',
      'Invalid tool arguments',
      'Unexpected tool arguments',
      'Invalid event ID',
      'Event not found',
    ];

    return textResult(
      id,
      publicErrors.includes(error.message)
        ? error.message
        : 'Project tool failed',
      true
    );
  }
}

async function handle(msg) {
  if (
    !msg ||
    typeof msg !== 'object' ||
    Array.isArray(msg) ||
    msg.jsonrpc !== '2.0'
  ) {
    return protocolError(
      null,
      -32600,
      'Invalid request'
    );
  }

  // Initialize the MCP protocol.

  if (msg.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id: msg.id,

      result: {
        protocolVersion:
          msg.params?.protocolVersion ??
          '2025-11-25',

        capabilities: {
          tools: {},
        },

        serverInfo: {
          name: 'lectures',
          version: '0.2.0',
        },
      },
    };
  }

  // Notifications do not require a response.

  if (msg.id === undefined) {
    return null;
  }

  // MCP ping request.

  if (msg.method === 'ping') {
    return {
      jsonrpc: '2.0',
      id: msg.id,
      result: {},
    };
  }

  // Return all available MCP tools.

  if (msg.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id: msg.id,
      result: {
        tools,
      },
    };
  }

  // Execute an MCP tool.

  if (msg.method === 'tools/call') {
    if (
      typeof msg.params?.name !== 'string'
    ) {
      return protocolError(
        msg.id,
        -32602,
        'Invalid tool name'
      );
    }

    return handleToolCall(
      msg.id,
      msg.params.name,
      msg.params.arguments ?? {}
    );
  }

  return protocolError(
    msg.id,
    -32601,
    'Unknown method: ' + msg.method
  );
}

// Send one JSON-RPC response per line.

function send(reply) {
  process.stdout.write(
    JSON.stringify(reply) + '\n'
  );
}

// Read incoming MCP requests.

const lines = readline.createInterface({
  input: process.stdin,
});

lines.on('line', async line => {
  let message;

  try {
    message = JSON.parse(line);
  } catch {
    send(
      protocolError(
        null,
        -32700,
        'Parse error'
      )
    );

    return;
  }

  try {
    const reply = await handle(message);

    if (reply) {
      send(reply);
    }
  } catch {
    if (message?.id !== undefined) {
      send(
        protocolError(
          message.id,
          -32603,
          'Internal error'
        )
      );
    }
  }
});