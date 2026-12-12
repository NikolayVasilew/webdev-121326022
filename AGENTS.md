# Instructions for the agent

Прочети този файл в началото на всяка сесия.
Поддържай го кратък, точен и актуален.

## Project

EventHub е уеб приложение за студентски клубове,
откриване на събития, регистрации, управление
на събития и AI препоръки.

Целите, ограниченията и acceptance criteria
са описани в SPEC.md.

## Commands

- Install: `npm ci`
- Database migration: `npm run db:migrate`
- Database seed: `npm run db:seed`
- Run: `npm start`
- Test: `npm test`
- Coverage: `npm run coverage`
- MCP server: `npm run --silent mcp`

Допълнителни команди:

- PostgreSQL tests: `npm run test:pg`
- SQLite tests: `npm run test:sqlite`
- Service coverage: `npm run coverage:services`
- Application coverage: `npm run coverage:app`
- Exercise 2: `node checks/ex2.mjs`
- Exercise 3: `node checks/ex3.mjs`
- Exercise 4: `node checks/ex4.mjs`
- Exercise 5: `node checks/ex5.mjs`
- Project check: `node checks/project.mjs`
- MCP check: `node mcp-server/check.mjs -- npm run --silent mcp`
- Docker build: `docker build -t eventhub:local .`

PostgreSQL тестовете изискват изолирана локална
база, конфигурирана чрез TEST_DATABASE_URL.

Не изпълнявай разрушителни тестове върху Neon.

## Conventions

- Backend: Node.js 22 и Express.
- Frontend: HTML, CSS и vanilla JavaScript.
- Основна база: PostgreSQL чрез pg.
- Production: Neon, Docker и Render.
- Основен сървър: src/server.postgres.js.
- HTTP маршрути: src/routes/*.postgres.js.
- Бизнес логика: src/services/postgres/.
- Data access: src/data/postgres/.
- Миграции: src/data/postgres/migrations/.
- Frontend: public/.
- Общи CSS стилове: public/css/style.css.
- Тестове: test/ и test/postgres/.
- CI: .github/workflows/ci.yml.
- Документация: SPEC.md, READINESS.md и docs/.
- DATABASE_URL конфигурира PostgreSQL.
- DATABASE_PATH се използва от старата SQLite реализация.
- SQLite кодът се запазва за регресионни тестове.
- Използвай параметризирани SQL заявки.
- Бизнес правилата принадлежат на service layer.
- SQL заявките принадлежат на repository layer.
- HTTP маршрутите обработват заявки и отговори.
- Използвай номерирани миграции.
- Не разкривай вътрешни грешки или тайни.
- Запазвай loading, empty, error и success състоянията.
- Запазвай responsive design и keyboard accessibility.
- Не дублирай бизнес логика между HTTP и MCP.

## The model feature

- Реализирана функционалност: AI event recommendations.
- Provider: Google Gemini API.
- Model: GEMINI_MODEL.
- API key: GEMINI_API_KEY.
- Client: src/clients/geminiClient.js.
- Service: src/services/postgres/recommendationService.js.
- Endpoint: GET /api/recommendations.
- Timeout: 5000 ms.
- Input: id, title, description, date, time, availablePlaces.
- Output: JSON обект с до три уникални eventIds.
- Не изпращай потребителски идентификатори, пароли,
  имейли, сесии или история на регистрации.
- Не допускай лични данни в изпращаните описания.
- Валидирай всички идентификатори от модела.
- Проверявай повторно наличността след AI заявката.
- При отказ използвай детерминистичен fallback.
- Запазвай видимите loading, error и fallback състояния.
- Използвай fake model client при тестовете.
- Не извиквай реалния Gemini API от автоматизирани тестове.

## The MCP server

- Основен файл: mcp-server/server.postgres.js.
- Transport: STDIO.
- Protocol: JSON-RPC 2.0.
- Запази инструментите от упражнение 1.
- Проектни инструменти: list_upcoming_events,
  get_event_details, get_available_places и list_clubs.
- Authentication: src/services/postgres/mcpAuthService.js.
- Текуща конфигурация: MCP_SESSION_TOKEN от валидна потребителска HTTP сесия.
- Използвай service layer за проектните операции.
- Валидирай аргументите на инструментите.
- Не допускай директен достъп до базата от MCP слоя.
- Използвай единствено валиден подписан HTTP сесиен токен.
- Текущата MCP автентикация допуска единствено роля user.
- Проверката за видимост се изпълнява в общия service слой.
- Не добавяй нови инструменти без разрешение.
- При промяна на инструмент актуализирай SPEC.md.

## Authentication and authorization

- Локален вход чрез email и bcrypt password hash.
- Сървърни сесии чрез express-session.
- Google OAuth 2.0 с PKCE S256.
- Проверявай state, nonce и email_verified.
- Свързването изисква локална автентикация и CSRF.
- Google входът използва предварително свързан subject.
- Регенерирай сесията след автентикация.
- Проверявай ролите и собствеността на сървъра.
- Не отслабвай съществуващите проверки за сигурност.

## Tests and coverage

- Всеки acceptance criterion трябва да има уникален ID.
- Заглавието на съответния тест трябва да съдържа ID.
- Не приемай наличието на тестов файл за доказателство,
  че всички критерии в него са проверени.
- Проверявай Traceability в SPEC.md.
- Service coverage: 100% lines, branches и functions.
- Application coverage: минимум 80% lines.
- Изпълнявай npm test и npm run coverage.
- Не отслабвай тестове, за да премине CI.
- Използвай изолирани тестови данни.
- При корекция на дефект добавяй regression test.
- Запазвай доказателствата за RED и GREEN фазите.

## Always ask before

- deleting files or folders
- editing a migration that has already run
- installing or removing dependencies
- pushing, tagging, or changing CI
- anything that touches secrets or .env
- changing authentication or authorization rules
- adding, renaming, or removing an MCP tool
- changing a coverage threshold
- sending user data to a third-party model
- changing event capacity or registration business rules
- running destructive database or Git commands
- modifying acceptance criteria in SPEC.md

## Never

- commit secrets, passwords, API keys or OAuth secrets
- commit .env files or database files
- print or log credentials
- weaken or delete a test to make it pass
- lower coverage thresholds to make CI green
- disable a CI job to hide a failure
- run destructive tests against production
- bypass authentication or ownership checks
- add MCP tools that bypass the service layer
- log prompts containing personal data
- claim a check passed without actual evidence

## Shared HTTP and MCP service layer

HTTP маршрутите и MCP инструментите трябва да
използват едни и същи service функции.

- listUpcomingEvents()
- getVisibleEventDetails(eventId)
- getVisibleAvailablePlaces(eventId)
- listClubs()

Бизнес правилата за видимост на събитията се
реализират в src/services/postgres/eventService.js.

Не дублирай тези правила в HTTP или MCP слоя.

При промяна на общия service слой изпълнявай
HTTP тестовете, MCP тестовете и пълната проверка
на покритието.

Минималното покритие на PostgreSQL service слоя
остава 100% за редове, разклонения и функции.

## MCP session security

- Актуален MCP сървър: mcp-server/server.postgres.js.
- MCP използва обикновена автентикирана HTTP сесия.
- Не допускай администраторски сесии до MCP.
- Не приемай userId или role от аргументите на MCP.
- Не записвай реални сесийни токени в Git.
- Не извеждай SESSION_SECRET или сесийни токени.
- Не заобикаляй проверките за срок и отмяна на сесията.
- Използвай общите service функции за HTTP и MCP.
- Изпълнявай PostgreSQL тестовете само върху
  изолираната локална тестова база.
- Не изпълнявай регресионни тестове върху Neon.
