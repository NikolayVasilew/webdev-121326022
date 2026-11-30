# Exercise 3 – Feature Architecture

## 1. Feature overview

The implemented feature allows authenticated members to register for published events, view their registrations and cancel their own registrations. The application prevents duplicate registrations, registrations for unavailable events and registrations that exceed the maximum event capacity. Cancelling a registration restores an available place for another member.

## 2. HTTP and presentation layer

The HTTP layer is implemented using Express.js in `src/routes/events.js`. Authentication is handled by `src/middleware/auth.js`.

The main REST API endpoints are:

- `GET /api/events` – retrieves available published events.
- `POST /api/events/:id/registrations` – creates a registration.
- `GET /api/my-registrations` – retrieves the current member's registrations.
- `DELETE /api/registrations/:id` – cancels a registration.

The HTTP layer validates request parameters, delegates business operations to the service layer and translates business errors into appropriate HTTP status codes: 201, 204, 401, 403, 404, 409 and 422.

## 3. Service layer

The business logic is implemented in `src/services/eventService.js`.

The `registerForEvent()` function checks event availability, maximum capacity and existing registrations. The `cancelRegistration()` function verifies registration ownership before allowing cancellation.

These rules are independent of the HTTP layer. Business errors are represented by explicit error codes, including `EVENT_FULL`, `ALREADY_REGISTERED` and `FORBIDDEN`.

## 4. Data access layer

The data access layer uses SQLite and the `better-sqlite3` library. Database operations are encapsulated in repository files, including `eventRepository.js` and `registrationRepository.js`.

Numbered database migrations introduce new tables and constraints without modifying previously applied migrations. A UNIQUE constraint prevents duplicate registrations, while foreign keys maintain referential integrity.

Immediate SQLite transactions protect registration and cancellation operations against concurrent modifications and prevent the event capacity from being exceeded.

## 5. Browser state and REST communication

The presentation layer uses HTML, CSS and JavaScript. The main pages are `public/events.html` and `public/my-registrations.html`.

Communication with the REST API is performed through the Fetch API. The browser manages loading, empty, success and error states. After successful registration or cancellation, the displayed information is refreshed. Unauthorized requests redirect the user to the login page.

## 6. AI and MCP integration

AI-powered event recommendations are implemented in `src/services/recommendationService.js`, while communication with the Gemini API is handled by `src/clients/geminiClient.js`.

The model integration includes a request timeout, response validation and deterministic fallback recommendations. Automated tests use simulated model responses without requiring external API calls.

The MCP server in `mcp-server/server.js` exposes four project tools:

- `list_upcoming_events`
- `get_event_details`
- `get_available_places`
- `list_clubs`

The MCP tools reuse existing service functions instead of executing SQL queries directly. Project tool access is restricted through the configured MCP process identity.

## 7. Architectural deviation

One architectural deviation is that the MCP transport layer performs event visibility validation through its `getVisibleEvent()` helper instead of delegating the complete visibility rule to the service layer.

This is a current limitation of the implementation. Although the helper uses existing service functions and does not access the database directly, visibility rules should ideally be centralized in the service layer to ensure consistent behaviour across all application interfaces.

The current implementation is retained for this exercise, with centralization of the visibility rule identified as a future improvement.

A second architectural deviation exists in `src/routes/googleOAuth.js`, where the Google account status endpoint directly calls `oauthRepository.findByUserId()` instead of accessing the repository through `googleOAuthService.js`.

This creates a direct dependency between the HTTP layer and the data access layer. The operation is currently read-only and restricted to the authenticated user's account. However, moving this operation into the service layer would improve separation of concerns and maintainability.

Both architectural deviations are documented as known limitations and potential improvements.