# Instructions for the agent
Read this file at the start of every session.
Keep it short and correct; update it when the project changes.

## Project
<!-- One or two sentences: what the app does and for whom. Link SPEC.md. -->
- EventHub is a web application for student clubs that allows members
to discover upcoming events and register for available places.
- Organizers manage club events and their registrations.
- See `SPEC.md` for goals, non-goals and acceptance criteria.

## Commands
<!-- How to install, run, test. Keep these exact and working. -->
- Install: `npm install`
- Database migration: `npm run db:migrate`
- Database seed: `npm run db:seed`
- Run: `npm start`
- Test: `npm test`
- Coverage: `npm run coverage`
- MCP server: `npm run --silent mcp`

## Conventions
<!-- Folder layout, naming, where business rules live, how errors are returned to the client. -->
- Application source code is located in `src/`.
- Frontend files are located in `public/`.
- Database migrations and seed scripts are located in `db/`.
- Tests are located in `tests/`.
- Business rules belong in the service layer.
- Database queries belong in the repository layer.
- Routes and controllers handle HTTP requests and responses.
- All SQL queries must use parameterized values.
- Secrets must never be committed.
- Preserve the existing `mcp-server/` directory.
- Use SQLite with better-sqlite3 for persistent storage.
- Database access belongs in the data layer.
- Database schema is defined in src/data/schema.sql.
- Database migrations are executed through npm run db:migrate.
- Initial test data is created through npm run db:seed.
- The database location is configured through DATABASE_PATH.
- Never commit database files, passwords or API keys.
- Use parameterized SQL statements to prevent SQL injection.

## Layers
<!-- Fill in the file or folder for each layer. -->
- Routes: HTTP endpoint definitions.
- Controllers: request validation and responses.
- Services: business logic and authorization.
- Repositories: database access.
- Database: PostgreSQL tables and relationships.
- Frontend: user interface and API communication.

## The model feature
<!-- Provider, env var, and the call site. -->
- The provider is Gemini 2.5 Flash with vision, implemented in src/services/posterAssistanceService.js.
- The key comes from the GEMINI_API_KEY environment variable and is never committed or logged.
- Every call has a timeout and a deterministic fallback, so the app still works when the provider is down or rate-limited.
- The model's suggested event details are validated and reviewed by an administrator before saving.
- Tests never call the provider: they pass in a fake client.

## The MCP server
<!-- Where it lives and how it authenticates. -->
- Lives in mcp-server/, based on the project requirements in SPEC.md.
- Every tool calls a service function; none touches the data layer or the database directly.
- It carries a user and enforces exactly the same authorization rules as the HTTP API.
- Adding a tool means adding a row to the table in SPEC.md.

## Tests and coverage
- Every acceptance criterion in SPEC.md has an id like AC-3 and a test whose title contains that id.
- The coverage gate runs in CI: 100% of the service layer, 80% overall.
- A test is evidence. Changing a test so the code passes destroys the evidence.
- Run tests with npm test and coverage with npm run coverage.

## Always ask before
- deleting files or folders
- editing a migration that has already run
- installing or removing dependencies
- pushing, tagging, or changing CI
- anything that touches secrets or .env
- changing an authentication or authorization rule
- adding, renaming, or removing an MCP tool
- changing a coverage threshold
- sending user data to a third-party model

## Never
- commit secrets, passwords, API keys, or an OAuth client secret
- weaken or delete a test to make it pass
- lower a coverage threshold or switch off a CI job to make the build green
- add an MCP tool that reaches past the service layer
- log a prompt that contains somebody's personal data
