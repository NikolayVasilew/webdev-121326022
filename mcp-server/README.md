# Exercise 1 · MCP server

Your hand-written MCP server lives in this folder. Write it in any language you like. The full task is on the exercise page; this file is the short version plus your notes.

## What is already here

| File | What it is |
|---|---|
| `lectures.json` | The course lectures. Your first tool reads this file. |
| `messages.jsonl` | The messages a client sends, in order, with what your server must answer. |
| `check.mjs` | The self-check. It starts your server, sends those messages and tells you what is wrong. |

## The two tools

1. **`find_lecture`**: everyone writes this one. Input: `number` (1 to 10). It returns the title and topics of that lecture from `lectures.json`. A number outside the range is not a crash and not a protocol error: it is a result with `isError: true` and a readable message.
2. **One of your own**: anything useful that reads local data. Give it a description a model can choose by. Every tool needs one: the self-check applies the same rule to all of them, because a description is the only thing a model reads when it decides what to call.

## Where this goes next

Do not throw this folder away after Exercise 1. From Exercise 3 it becomes **your project's own MCP server**: the same protocol loop, with the tools rewired from `lectures.json` to your real data. Its tools call exactly the same service functions your HTTP routes call, so a tool obeys the same rules an API request does, and it carries a user (the authenticated member session supplied through `MCP_SESSION_TOKEN`) so it may do what that person may do and no more.

That is the whole design, and it is one sentence: **one set of rules, two front doors.** An MCP tool that writes its own database query is a second way into your data with none of your rules on it, and Exercise 5 is very good at finding those.

Add an `mcp` script to `package.json` (`"mcp": "node mcp-server/server.js"`) so your agent, CI and the lecturer can all start the server the same way.

## Run the self-check

```bash
node mcp-server/check.mjs -- <your start command>
# for example
node mcp-server/check.mjs -- node mcp-server/server.js
node mcp-server/check.mjs -- python3 mcp-server/server.py
# once you have added the mcp script
node mcp-server/check.mjs -- npm run --silent mcp
```

It prints one line per check. Fix the failures yourself: the agent may explain a message or review your handler, but it must not write the protocol code for you.

## How to start it
<!-- The exact command, so the lecturer can run your server too. -->

```bash
npm run --silent mcp
```

## Self-check

```bash
node mcp-server/check.mjs -- npm run --silent mcp
```

## Session transcript
<!-- Paste one full session: initialize, the reply, tools/list, one good tools/call, one that fails. -->
@NikolayVasilew ➜ /workspaces/webdev-121326022 (main) $ node mcp-server/server.js
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"manual-client","version":"1.0.0"}}}
got: {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"manual-client","version":"1.0.0"}}}
{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{}},"serverInfo":{"name":"lectures","version":"0.1.0"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
got: {"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
got: {"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"find_lecture","description":"Retrieve the lecture title, topics, and summary for a specific lecture number from the course materials.","inputSchema":{"type":"object","properties":{"number":{"type":"integer","description":"Lecture number, 1 to 12"}},"required":["number"]}},{"name":"list_lectures","description":"List the number and title of every course lecture. Use it when asked what the course covers.","inputSchema":{"type":"object","properties":{}}}]}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"find_lecture","arguments":{"number":5}}}
got: {"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"find_lecture","arguments":{"number":5}}}
{"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"Lecture 5: What the agent built, part 1. Topics: HTTP, REST vs GraphQL, data modeling, ORM, layers"}],"isError":false}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"find_lecture","arguments":{"number":99}}}
got: {"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"find_lecture","arguments":{"number":99}}}
{"jsonrpc":"2.0","id":4,"result":{"content":[{"type":"text","text":"There is no lecture 99. The course has lectures 1 to 12."}],"isError":true}}

## The description experiment
<!-- Three sentences: what you changed in the description, whether the model chose the tool differently, and why you think so. -->
### The description experiment

I changed the description of the `find_lecture` tool to make it less specific and less informative.

During the second session, Gemini still selected the correct tool and successfully retrieved information about lecture 7.

I believe this happened because the tool name and its input schema provided enough information for Gemini to identify the appropriate tool despite the less detailed description.

## Current PostgreSQL implementation — Requirement 20

Актуалната реализация на MCP сървъра се намира
в `mcp-server/server.postgres.js`.

### Архитектура

HTTP приложението и MCP сървърът използват общ
service слой и PostgreSQL база данни.

Потребителските сесии се съхраняват в таблицата
`sessions`, създадена чрез миграция 002.

Миграция 003 добавя механизъм за прекратяване
на сесиите.

### Автентикация

Проектните MCP инструменти използват съществуваща
HTTP потребителска сесия чрез `MCP_SESSION_TOKEN`.

При всяко извикване на защитен инструмент се проверяват:

- HMAC-SHA256 подписът на сесийния токен.
- Наличието на сесията в PostgreSQL.
- Срокът на валидност на сесията.
- Състоянието на прекратяване.
- Наличието на потребителя в базата.
- Актуалната потребителска роля.

Само потребители с роля `user` могат да използват
защитените проектни MCP инструменти.

Администраторските сесии се отхвърлят.

Идентификаторите на сесиите се съхраняват като
SHA-256 хешове.

При Logout потребителските данни се премахват
от сесията и тя се маркира като прекратена.

Защитният маркер се запазва най-малко 48 часа.

Изтеклите записи се изчистват при успешно
стартиране на приложението и периодично
на всеки 60 минути.

### Проектни инструменти

- list_upcoming_events
- get_event_details
- get_available_places
- list_clubs

Инструментите използват същите service функции
като съответните HTTP endpoints.

Учебните инструменти find_lecture и list_lectures
остават публични.

### Стартиране

    npm run --silent mcp

### Проверка

    node mcp-server/check.mjs -- npm run --silent mcp

### Ограничения

MCP сървърът е предназначен за доверена локална
stdio среда.

Сесийните токени, SESSION_SECRET и DATABASE_URL
не трябва да се публикуват или изпращат към AI модел.

MCP_SESSION_TOKEN се предоставя чрез защитената
среда на локалния процес.

Старите статични MCP credentials не се приемат
от PostgreSQL реализацията.

Защитата срещу закъснели записи е ограничена
от периода на съхранение на прекратените сесии.

Историческата SQLite реализация е запазена
за регресионни тестове.
