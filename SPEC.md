# Club Events

<!-- Exercise 2. Write the non-goals first. Every acceptance criterion must be checkable in under a minute.
     Keep these headings exactly as they are: the self-checks look for them by name.
     The full target is on the course site under Resources → The course project. -->

## Project option
<!-- One line: lab booking, study groups, club events, or the own project the lecturer approved. -->

Club events.

## Goals
- Members can sign in and discover upcoming club events.
- Members can register for events with available places.
- Members can cancel their own registrations.
- Organizers can create, edit and cancel club events.
- The system prevents duplicate registrations and overbooking.
- Members can receive event recommendations from an AI model.

## Non-goals
- No online payments or paid tickets.
- No email, SMS or push notifications.
- No native mobile application.
- No live chat between club members.
- No video streaming of club events.

## Constraints
- Backend: Node.js with Express and REST API.
- Database: Use SQLite with better-sqlite3 for persistent data storage. Store users, events and registrations in a relational database.
- Frontend: HTML, CSS and vanilla JavaScript.
- Passwords are stored only as bcrypt hashes.
- Authentication uses secure server-side sessions.
- Authorization is enforced on the backend.
- Secrets are stored in environment variables.
- Event registrations must respect the event capacity.
- The existing MCP server from Exercise 1 must be preserved.

## The model feature
- Model: Google Gemini Flash via the Gemini API, with a configurable model ID.
- Input: User interests and a list of available upcoming events.
- Output: A structured list of up to three recommended event IDs with short explanations.
- When it fails: If the model times out, returns invalid data or exceeds its quota, the application displays the next three available upcoming events ordered by date.

## Auth
- Local: Users sign in with email and password. Passwords are hashed using bcrypt and authentication uses server-side sessions.
- Provider: Google OAuth 2.0 with verified email, state validation and PKCE.
- Linking: An authenticated local user explicitly links their verified Google identity. Both authentication methods resolve to the same internal user ID. Accounts are never merged solely on an unverified email.


## MCP tools
<!-- At least three tools your own MCP server exposes over this project's data.
     Each tool calls the same service functions the HTTP API calls, so the same rules apply.
     A description shorter than 20 characters is not a description. -->

| Tool | Description |
|---|---|
| list_upcoming_events | Returns upcoming club events ordered by their starting date. |
| get_event_details | Returns the title, description, location and capacity of a selected event. |
| get_available_places | Returns the number of remaining available places for a selected event. |
| list_clubs | Returns the registered student clubs and their descriptions. |

## UI
- Frontend: HTML, CSS and JavaScript.
- Backend: Node.js and Express.
- Database: SQLite with better-sqlite3.
- Authentication: bcryptjs and express-session.
- Configuration: dotenv and environment variables.
- Development environment: GitHub Codespaces.

Technologies: HTML5, CSS3 and vanilla JavaScript using the Fetch API.

Screens:

- Login page: /login
- Registration page: /register
- Upcoming events page: /events
- Event details page: /events/:id
- My registrations page: /my-registrations
- Organizer dashboard: /organizer/events
- AI recommendations page: /recommendations

Each data-driven screen handles loading, empty, error and success states.

The interface is responsive and supports desktop and mobile browsers.

## Architecture
<!-- Exercise 3. One request traced through every layer, naming the file for each one,
     plus one place where your own code does not match this layering. -->
- HTTP entry point: src/server.postgres.js starts the Express application.
- Routing layer: src/routes/events.postgres.js handles event listing, details, and registration HTTP requests.
- Authentication layer: src/middleware/auth.js verifies the user's session and role.
- Business logic layer:  src/services/postgres/eventService.js implements event discovery, registration, cancellation, and capacity rules.
- Data access layer: src/data/postgres/eventRepository.js executes parameterized PostgreSQL (Neon) queries.
- Database schema: src/data/postgres/migrations/ defines users, events, registrations, OAuth accounts, and clubs.
- Views: public/*.html contains the HTML templates for the event list and event details.
- Frontend assets: public/css/ contains styles, while JavaScript embedded in HTML files implements client-side behavior.
One request traced through the layers: GET /api/events → src/server.postgres.js → src/routes/events.postgres.js → src/middleware/auth.js → src/services/postgres/eventService.js → src/data/postgres/eventRepository.js → PostgreSQL (Neon) → JSON response → client-side rendering in public/events.html.
Potential layering violation to check: route handlers must not execute SQL queries directly; they must call the service layer.
Known layering violation: the Google OAuth status route in src/routes/googleOAuth.postgres.js accesses the OAuth repository directly instead of using a dedicated service method. A future improvement is to move this operation into the service layer.

### Screen rendering strategy

| Screen | Rendering | Reason | Loading state |
| --- | --- | --- | --- |
| Sign In | Static HTML + JavaScript | Asynchronous authentication | No separate loading indicator confirmed |
| Upcoming Events | CSR | Dynamic event data | Loading events... |
| My Registrations | CSR | Interactive registration management | Loading registrations... |
| Manage Events | CSR | Dynamic organizer operations | Loading events... |
| Clubs | CSR | Dynamic club data | Loading clubs... |
| Recommendations | CSR | Asynchronous AI recommendations | Loading recommendations... |


### Rendering evidence
| Metric | Measured value |
| --- | --- |
| Screen | My Registrations |
| Network throttling | No throttling |
| Disable cache | Enabled |
| HTTP requests | 4 |
| Successful responses | 4 x HTTP 200 |
| Finish | 374 ms |
| DOMContentLoaded | 289 ms |
| Load | 289 ms |
| Transferred | 4.7 kB |
| Resources | 12.6 kB |

## Acceptance criteria
<!-- Every criterion carries an id. A test proves it by naming that id in its title, for example
     test('AC-3 a booking that overlaps another is refused with 409', ...).
     Say who acts, what they see, and what must be true in the database. -->

- [AC-1] A member who enters valid credentials is redirected to /events.
- [AC-2] A user who enters an incorrect password sees an error and receives no authenticated session.
- [AC-3] A signed-in member who opens /events sees upcoming events.
- [AC-4] A member who registers for an available event sees a confirmation and a new row appears in registrations.
- [AC-5] A member who registers for a full event sees "This event is full" and no registration is created.
- [AC-6] A member who registers twice for the same event receives an error and no duplicate row is created.
- [AC-7] A member who cancels their registration sees it removed from their registrations list.
- [AC-8] An organizer who submits valid event details sees the new event in the events list.
- [AC-9] An organizer who edits an owned event sees the updated information.
- [AC-10] A member who attempts to create an event through the organizer API receives HTTP 403.
- [AC-11] An organizer who cancels an owned event sees it marked as cancelled and members cannot register for it.
- [AC-12] A user who links a verified Google account after local authentication retains the same internal user ID.
- [AC-13] A member who requests AI recommendations sees suggestions based on available upcoming events.
- [AC-14] A member who requests recommendations while the AI service is unavailable sees deterministic fallback recommendations.
- [AC-15] An authenticated MCP client can list upcoming events, retrieve event details and check available places.

### Slice 1: sign-in and the upcoming events list

- [AC-16] A visitor who opens /events without signing in is redirected to /login.
- [AC-17] A member who signs in with a seeded account sees three seeded upcoming events with title, date, location and capacity.
- [AC-18] Deleting one seeded event from the SQLite database and reloading /events removes that event from the displayed list.
- [AC-19] A visitor who requests /api/events without a session receives HTTP 401 and no event data.
- [AC-20] A member who signs out is redirected to /login and cannot reopen the protected events page.

### Slice 2: Event registration and cancellation

- [AC-21] An authenticated member can register for an existing published event with available places. The API returns HTTP 201 and exactly one registration is created in the database.
- [AC-22] A member who attempts to register for a full event receives HTTP 409. No additional registration is created.
- [AC-23] A member who attempts to register twice for the same event receives HTTP 409. The original registration remains unchanged.
- [AC-24] A member can cancel their own registration. The API returns HTTP 204, the registration is removed and one place becomes available.
- [AC-25] A member who attempts to cancel another member's registration receives HTTP 403. The registration remains unchanged.
- [AC-26] An unauthenticated visitor who attempts to register or cancel a registration receives HTTP 401. The database remains unchanged.
- [AC-27] A request for a nonexistent event or registration returns HTTP 404. The database remains unchanged.
- [AC-28] Invalid registration input returns HTTP 422. No registration is created.
- [AC-29] Registration for a cancelled or unpublished event is refused with HTTP 409. No registration is created.
- [AC-30] When two members simultaneously request the last available place, only one registration succeeds. The other request returns HTTP 409 and the event capacity is not exceeded.

## Traceability
<!-- Filled in from Exercise 3 onward: each AC id, and the test that names it. -->
| Acceptance criterion | Automated test file | Status |
|---|---|---|
| AC-1 | test/slice1.test.js | PASS |
| AC-2 | test/slice1.test.js | PASS |
| AC-3 | test/slice1.test.js | PASS |
| AC-4 | test/slice2_api.test.js | PASS |
| AC-5 | test/slice2_api.test.js | PASS |
| AC-6 | test/slice2_api.test.js | PASS |
| AC-7 | test/slice2_api.test.js | PASS |
| AC-8 | test/organizer.test.js | PASS |
| AC-9 | test/organizer.test.js | PASS |
| AC-10 | test/organizer.test.js | PASS |
| AC-11 | test/organizer.test.js | PASS |
| AC-12 | test/google_oauth.test.js |
| AC-13 | test/recommendations.test.js, test/recommendations_api.test.js |
| AC-14 | test/recommendations.test.js, test/recommendations_api.test.js |
| AC-15 | test/mcp.test.js |
| AC-16 | test/slice1.test.js | PASS |
| AC-17 | test/slice1.test.js | PASS |
| AC-18 | test/slice1.test.js | PASS |
| AC-19 | test/slice1.test.js | PASS |
| AC-20 | test/slice1.test.js | PASS |
| AC-21 | test/slice2_service.test.js, test/slice2_api.test.js | PASS |
| AC-22 | test/slice2_service.test.js, test/slice2_api.test.js | PASS |
| AC-23 | test/slice2_service.test.js, test/slice2_api.test.js | PASS |
| AC-24 | test/slice2_service.test.js, test/slice2_api.test.js | PASS |
| AC-25 | test/slice2_service.test.js, test/slice2_api.test.js | PASS |
| AC-26 | test/slice2_api.test.js | PASS |
| AC-27 | test/slice2_service.test.js, test/slice2_api.test.js | PASS |
| AC-28 | test/slice2_api.test.js | PASS |
| AC-29 | test/slice2_service.test.js, test/slice2_api.test.js | PASS |
| AC-30 | test/slice2_service.test.js | PASS |

## Spec vs result
<!-- After the agent builds the slice: which criteria passed, which it missed or reinterpreted, and what you changed in this spec because of it. -->
Passed:

- [AC-16] PASS — An unauthenticated visitor requesting /events receives HTTP 302 Found and is redirected to /login.
- [AC-17] PASS — A member can sign in using a seeded account and view three upcoming events, each displaying its title, date, location and capacity.
- [AC-18] PASS — Deleting a seeded event from the SQLite database and reloading /events removes the deleted event from the displayed list, confirming that the application retrieves event data from the database.
- [AC-19] PASS — An unauthenticated request to /api/events returns HTTP 401 Unauthorized without exposing event data.
- [AC-20] PASS — Signing out redirects the member to /login and prevents subsequent access to the protected events page.

Missed:

- None. All five acceptance criteria defined for Slice 1 passed manual verification.

Changed:

- Updated AC-18 to reference SQLite instead of PostgreSQL because the current implementation uses SQLite with the better-sqlite3 library.
- The specification now reflects the actual database technology used in Slice 1 without changing its functional requirements.

Conclusion

- All five acceptance criteria for Slice 1 were successfully verified through manual testing. The sign-in functionality, session-based authentication, protected events page, database integration, API access control and sign-out functionality work as specified.
