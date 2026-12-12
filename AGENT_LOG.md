# Agent log

One entry per agent session, newest at the bottom. Be honest: what went wrong is the useful part.

 Copy this block for each session:

## YYYY-MM-DD · <short title>
- Goal:
- Delegated:
- Checkpoints:
- Went wrong:
- Changed by hand:

## 2026-11-28 . MCP integration
- Goal: Connect the MCP server to Gemini CLI and verify tool discovery and communication.
- Delegated: Asked Gemini what lecture 7 covers.
- Checkpoints: Successfully connected the MCP server and verified that both find_lecture and list_lectures were discovered using the /mcp command.
- Went wrong: Gemini took several minutes to process the request. An earlier initialization test also produced a TypeError because the params object was missing.
- Changed by hand: Fixed the protocolVersion handling in server.js and updated Gemini CLI to the latest available version.

## 2026-11-28 . Description experiment
- Goal: Evaluate how the tool description affects Gemini's tool selection.
- Delegated: Asked Gemini the same question about lecture 7 after modifying the tool description.
- Checkpoints: Checked tool availability and attempted to compare tool selection and response behavior.
- Went wrong: No errors occurred during the second experiment.
- Changed by hand: Modified the description of the find_lecture tool to make it less specific.

## 2026-11-28 · Exercise 2 – Project specification and setup
- Goal: Define the requirements, architecture and acceptance criteria for the Club Events application (EventHub).
- Delegated: Asked Gemini CLI to review SPEC.md and AGENTS.md, inspect the existing project structure and prepare an implementation plan for Slice 1.
- Checkpoints: Reviewed the project goals, non-goals, constraints, acceptance criteria, authentication requirements, model feature, MCP tools and environment configuration.
- Went wrong: Gemini CLI repeatedly inspected the same source files and exceeded the free-tier input token rate limit of 250,000 tokens per minute. The implementation was interrupted. The initial project structure also lacked the src/server.js entry point, which prevented the application from starting.
- Changed by hand: Reviewed the specification and project configuration, identified the missing server entry point and resolved the mismatch between the planned PostgreSQL database and the existing SQLite implementation.

## 2026-11-29 · Exercise 2 – Slice 1 implementation
- Goal: Complete the first functional slice of EventHub, including local sign-in and the protected upcoming events list.
- Delegated: Requested the implementation of session-based authentication, password verification, protected routes, database integration, the upcoming events page, API access control and sign-out functionality.
- Checkpoints: Verified that the Express server starts successfully on port 3000, the SQLite database is accessible and seeded users and events are available.
- Went wrong: The original specification referenced PostgreSQL, while the actual implementation used SQLite with the better-sqlite3 library. The database configuration and documentation were inconsistent.
- Changed by hand: Updated SPEC.md and AGENTS.md to reflect the SQLite implementation and reviewed the database configuration and environment variables.

## 2026-11-29 · Exercise 2 – Database recovery and seed data
- Goal: Verify that the upcoming events page retrieves real data from the database and restore the initial test data after deleting an event.
- Delegated: Requested assistance in diagnosing the database recovery error and improving the database seeding logic.
- Checkpoints: Inspected the SQLite database, reviewed src/data/seed.js and verified the initial event records.
- Went wrong: Restoring the database failed with the SQLITE_CANTOPEN error because the temporary backup file did not exist. The original seed script inserted events only when the events table was completely empty, preventing individual deleted events from being restored.
- Changed by hand: Updated the database seeding logic to restore missing seeded events without creating duplicates or overwriting existing user accounts. Introduced a database transaction and used a backup location outside the Git repository.

## 2026-11-29 · Exercise 2 – Manual verification and specification review
- Goal: Manually verify all five acceptance criteria defined for Slice 1 and compare the implemented functionality with the project specification.
- Delegated: Requested assistance in preparing verification commands, interpreting HTTP responses and documenting the test results.
- Checkpoints:
AC-16: PASS — Unauthenticated access to /events returns HTTP 302 and redirects to /login.
AC-17: PASS — A seeded member can sign in and view three upcoming events with title, date, location and capacity.
AC-18: PASS — Deleting a seeded event from SQLite removes it from the displayed list after reloading the page.
AC-19: PASS — Unauthenticated access to /api/events returns HTTP 401 without exposing event data.
AC-20: PASS — Signing out redirects the user to /login and prevents subsequent access to the protected events page.
- Went wrong: No remaining functional failures were identified during the final manual verification of Slice 1.
- Changed by hand: Corrected AC-18 in SPEC.md to reference SQLite instead of PostgreSQL. Completed the Spec vs result section using the actual manual verification results. Executed node checks/ex2.mjs and confirmed that all 32 automated checks passed.

## 2026-11-29 · Exercise 3 – Slice 2 analysis
- Goal: Implement event registration and cancellation according to AC-21 through AC-30.
- Delegated: Repository inspection, identification of missing refusal cases and preparation of an implementation plan.
- Autonomy: Restricted. No implementation before human approval.
- Checkpoints:
  - Acceptance criteria review.
  - Agent permission verification.
  - Written implementation plan review.
  - Database migration review.
  - Service and API tests.
  - Authorization verification.
  - Frontend verification.
  - Git diff review before every commit.
- Went wrong: To be completed after the session.
- Changed by hand: To be completed with the actual manual changes.
- Permission checkpoint:
  - Requested operation: Install the package dayjs.
  - Agent proposed: npm install dayjs.
  - Human decision: Denied.
  - Result: Request cancelled.
  - Reason: The dependency is not required for the project.
- Inspection findings:
  - The registrations table is missing.
  - The traceability matrix contains incorrect AC mappings.
  - The architecture description does not match the actual frontend structure.
  - Plan review:
  - Reviewed the proposed five-commit implementation plan.
  - Required a separate numbered database migration.
  - Required migration verification on a fresh and existing database.
  - Required atomic capacity checking and registration insertion.
  - Required an explicit concurrency test for AC-30.
  - Required authentication before service execution.
  - Required ownership enforcement in the service layer.
  - Required correction of the existing traceability mappings.
  - Required explicit implementation steps for AI recommendations and MCP tools.
  - Implementation approval withheld until the plan is corrected.
  - Corrected plan review:
  - Approved the corrected five-commit implementation plan.
  - Approved a separate numbered database migration.
  - Required foreign key enforcement and migration tracking.
  - Required migration tests using temporary databases.
  - Required preservation of existing data.
  - Restricted implementation to Commit 1 only.
  - Required additional approval for changes outside the approved scope.
  - Checkpoint 1: Database migration
  - Created src/data/migrations/002_create_registrations.sql.
  - Updated src/data/migrate.js.
  - Created test/migration.test.js.
  - Added unique constraints, foreign keys and an event index.
  - Verified preservation of existing data.
  - Verified migration idempotency.
  - Tests: 13 passed, 0 failed.
  - Line coverage: 89.72%.
  - Branch coverage: 82.35%.
  - Function coverage: 83.02%.
  - Agent reported no implementation problems.
  - Remaining limitation: registration business logic is not implemented yet.
  - Checkpoint 2: Service layer RED phase
  - Agent created test/slice2_service.test.js.
  - Tests were written before service implementation.
  - Missing service functions caused expected test failures.
  - Human review identified a false positive in AC-27.
  - AC-29 failed because the events table lacks a cancelled column.
  - Approved an additional numbered migration 003.
  - Required specific business error assertions.
  - Required separate tests for cancelled and unpublished events.
  - Required verification of genuine concurrent execution for AC-30.
  - GREEN phase approval withheld until RED phase corrections are verified.
  - Went wrong:
  - Gemini API exceeded the free-tier input token
    limit of 250,000 tokens per minute.
  - The RED phase correction task was interrupted.
  - Migration 003 and partial test changes were saved.

- Human intervention:
  - Preserved existing file changes.
  - Waited for the API rate limit to reset.
  - Prepared a shorter continuation prompt.
  - Required verification of incomplete changes.
  - Did not approve the GREEN phase.

  - Went wrong:
  - Gemini API quota exceeded again during the GREEN phase.
  - The free-tier input token limit was reached.
  - Service implementation was interrupted.

- Changed by hand:
  - Preserved existing project files.
  - Recorded session statistics.
  - Restarted Gemini CLI to reduce accumulated context.

  ## 2026-11-29 · Exercise 3 – GREEN phase continuation
- Goal: Complete Commit 2 service layer.
- Delegated: Registration and cancellation business logic.
- Autonomy: Restricted to approved service and repository changes.
- Checkpoints:
  - Concurrency verification.
  - Business rule implementation.
  - Automated tests.
  - Human review before commit.
- Went wrong: Pending.
- Changed by hand: Pending.

- Went wrong:
  - Legacy integration tests did not execute migrations.
  - SQLite reported a missing cancelled column.
  - An intermediate manual edit introduced a duplicate
    database declaration and an undefined databasePath.

- Changed by hand:
  - Corrected slice1.test.js initialization.
  - Restored isolated temporary database configuration.
  - Executed migrations before seeding test data.
  - Preserved all six original integration tests.
  - Added stricter HTTP response assertions.
  - Restored DATABASE_PATH after test execution.

  - Checkpoints:
  - RED phase completed before service implementation.
  - GREEN phase completed successfully.
  - All 23 automated tests passed.
  - All 6 migration tests passed.
  - All 6 legacy integration tests passed.
  - All 9 registration service tests passed.
  - AC-30 concurrent registration test passed.
  - Line coverage: 93.61%.
  - Branch coverage: 86.50%.
  - Function coverage: 91.51%.
  - git diff --check completed without errors.

- Went wrong:
  - Gemini CLI exceeded its input token rate limit.
  - Agent execution became unresponsive.
  - Legacy integration tests initially failed because
    their temporary database did not execute migrations.
  - An intermediate manual edit introduced a duplicate
    database declaration and an undefined variable.

- Changed by hand:
  - Implemented the registration repository.
  - Implemented registration service business rules.
  - Added immediate SQLite transactions.
  - Updated database initialization.
  - Added synchronized concurrent worker testing.
  - Corrected legacy integration test initialization.
  - Preserved existing test assertions.
  - Verified all 23 tests successfully.

  ## 2026-11-29 · Slice 2 REST API implementation
- Goal:
  - Connect registration business logic to REST endpoints.
- Delegated:
  - ChatGPT assisted with REST API implementation
    and HTTP integration test design.
  - Code was applied manually in VS Code.
- Checkpoints:
  - Implemented POST /api/events/:id/registrations.
  - Implemented DELETE /api/registrations/:id.
  - Implemented GET /api/my-registrations.
  - Reused existing service layer functions.
  - Protected all new endpoints with requireAuth.
  - Added input validation and HTTP error mapping.
  - Added 15 HTTP integration tests.
- Went wrong:
  - Pending test execution and review.
- Changed by hand:
  - Updated src/routes/events.js.
  - Created test/slice2_api.test.js.
  - Preserved existing service business rules.
  - Used isolated temporary SQLite database for tests.

  - Verification:
  - All 15 REST API integration tests passed.
  - All 38 automated tests passed.
  - Line coverage: 95.10%.
  - Branch coverage: 88.89%.
  - Function coverage: 93.79%.
  - Exercise 3 self-check: 9/18 checks passed.
  - git diff --check passed.

- Remaining work:
  - Acceptance criteria traceability.
  - Authorization review.
  - Registration user interface.
  - AI recommendation service.
  - Model timeout and fallback.
  - Fake model client tests.
  - Authenticated project MCP tools.

  - Went wrong:
  - The migration idempotency test expected two migrations.
  - Adding migration 004 increased the number to three.
  - Initial test result: 37 passed, 1 failed.

- Changed by hand:
  - Updated the expected migration count from two to three.
  - Preserved all migration idempotency assertions.

  - Checkpoints:
  - All 38 existing automated tests passed.
  - Migration 004 was applied successfully.
  - Repeated migration execution remained idempotent.
  - AC-17 was added to the existing relevant test.
  - Added 15 organizer integration tests.
  - Added event ownership and authorization tests.
  - Added invalid input and capacity protection tests.
  - Added session invalidation testing.

- Changed by hand:
  - Created test/organizer.test.js.
  - Used real HTTP requests and isolated SQLite data.
  - Tested two independent organizer accounts.
  - Preserved existing tests and business rules.

- Verification:
  - New organizer test results: pending.
  - Full test suite results: pending.
  - Coverage results: pending.

  - Checkpoints:
  - All 38 existing tests passed.
  - Added 16 organizer integration tests.
  - All 16 organizer integration tests passed.
  - Full automated test suite: 54/54 passed.
  - Migration 004 applied successfully.
  - Migration idempotency verified.
  - AC-8, AC-9, AC-10 and AC-11 verified.
  - Organizer ownership restrictions verified.
  - Authentication and authorization verified.
  - Line coverage: 96.03%.
  - Branch coverage: 88.62%.
  - Function coverage: 96.63%.
  - Exercise 3 structural checks: 9/18 passed.
  - git diff --check completed without errors.

- Went wrong:
  - Migration idempotency test initially expected
    two migrations instead of three.
  - Initial test result was 37/38.
  - Corrected the expected migration count.
  - Remaining AC-12, AC-13, AC-14 and AC-15
    require additional implementation.

- Changed by hand:
  - Added migration 004 for event ownership.
  - Implemented organizer repository.
  - Implemented organizer service.
  - Implemented organizer REST API.
  - Updated authentication middleware.
  - Added ownership and role-based authorization.
  - Added capacity protection.
  - Added 16 organizer integration tests.
  - Corrected migration idempotency assertions.
  - Updated AC-17 test name.
  - Updated acceptance criteria traceability.

  ## 2026-11-29 · Slice 2 UI integration tests
- Goal:
  - Verify protected HTML pages and public CSS access.
- Delegated:
  - ChatGPT assisted with HTTP integration test design.
- Checkpoints:
  - Unauthenticated page access redirects to login.
  - Authenticated members can access My Registrations.
  - Direct HTML access cannot bypass authentication.
  - Public CSS remains accessible.
- Went wrong:
  - Record any actual test failures here.
- Changed by hand:
  - Added five integration tests to test/slice2_api.test.js.
  - Preserved all existing registration API tests.
  - Reused the existing temporary database and sessions.
- Verification:
  - Slice 2 API and UI tests: 20/20 passed.
  - Full test suite: 59/59 passed.
  - Failed tests: 0.
  - Line coverage: 96.28%.
  - Branch coverage: 89.12%.
  - Function coverage: 96.73%.
  - Exercise 3 structural checks: 9/18 passed.
  - Git diff check: no errors.

- Remaining work:
  - Organizer user interface.
  - Manual browser verification.
  - Google OAuth integration (AC-12).
  - AI recommendations (AC-13).
  - AI timeout and fallback (AC-14).
  - Authenticated MCP project tools (AC-15).
  - Acceptance criteria traceability.

  ## 2026-11-29 · Organizer user interface
- Goal:
  - Implement the organizer dashboard.
  - Support event creation, editing, publication and cancellation.
- Delegated:
  - ChatGPT assisted with frontend implementation
    and HTTP integration test design.
- Checkpoints:
  - Reused existing organizer REST endpoints.
  - Protected the organizer page with requireOrganizer.
  - Added loading, empty, error and success states.
  - Added draft, published and cancelled statuses.
  - Preserved existing service-layer business rules.
  - Added six automated integration tests.
- Went wrong:
  - Record actual errors encountered during implementation.
- Changed by hand:
  - Created public/organizer-events.html.
  - Updated src/routes/organizer.js.
  - Updated public/css/style.css.
  - Updated member navigation.
  - Extended test/organizer.test.js.
- Verification:
  - Organizer tests: 22/22 passed.
  - Full test suite: 65/65 passed.
  - Failed tests: 0.
  - Skipped tests: 0.
  - Line coverage: 96.40%.
  - Branch coverage: 89.40%.
  - Function coverage: 96.86%.
  - Authentication middleware coverage: 100%.
  - Exercise 3 structural checks: 9/18 passed.
  - Git diff check: passed.
  - Application startup: successful on port 3000.
  - Manual browser verification: pending confirmation.
- Went wrong:
  - No automated test failures were observed.
  - AC-12, AC-13, AC-14 and AC-15 remain
    unimplemented.
  - Service-layer coverage is not yet 100%.
  - Google OAuth, Gemini AI and authenticated
    project MCP tools remain to be implemented.

## Google OAuth - database and repository
- Goal: Implement persistent Google account linking.
- Delegated: ChatGPT-assisted manual implementation.
- Checkpoints:
  - Created migration 005_create_oauth_accounts.sql.
  - Implemented oauthRepository.js.
  - Added nine isolated repository tests.
  - Verified account ownership and unique constraints.
- Went wrong:
  - No automated test failures were observed.
  - Google identity verification is not implemented yet.
- Changed by hand:
  - Added the OAuth migration and repository.
  - Added OAuth repository tests.
  - Updated the expected migration count.
- Verification:
  - OAuth repository tests: 9/9 passed.
  - Full test suite: 74/74 passed.
  - Line coverage: 96.65%.
  - Branch coverage: 90.05%.
  - Function coverage: 97.12%.
  - OAuth repository coverage: 100%.
  - Exercise 3 checks: 9/18 passed.
  - Git diff check: passed.

  ## Google OAuth HTTP routes
- Goal:
  - Integrate Google OAuth with the existing HTTP
    authentication layer.
- Delegated:
  - ChatGPT-assisted route implementation.
- Changed by hand:
  - Created src/routes/googleOAuth.js.
  - Updated src/routes/auth.js.
  - Integrated OAuth routes in src/server.js.
  - Added session regeneration.
  - Added local and Google authentication methods.
  - Added CSRF protection for account linking.
- Checkpoints:
  - Full test suite: 74/74 passed.
  - Failed tests: 0.
  - Exercise 3 structural checks: 12/18.
  - Git diff check: passed.
- Limitations:
  - Google OAuth integration tests are pending.
  - Real Google authentication is not verified.
  - AI recommendations are not implemented.
  - Project MCP tools are not implemented.

  ## 2026-11-30 · Google OAuth integration tests
- Goal:
  - Implement and verify AC-12.
  - Preserve the internal user ID when linking
    a verified Google account.
- Delegated:
  - ChatGPT-assisted implementation of OAuth
    integration tests and replay protection.
- Changed by hand:
  - Updated src/routes/googleOAuth.js.
  - Added single-use OAuth state protection.
  - Created test/google_oauth.test.js.
  - Used an isolated temporary SQLite database.
  - Mocked external Google provider operations.
- Checkpoints:
  - Previous test suite: 74/74 passed.
  - OAuth integration tests: [actual result].
  - Full test suite: [actual result].
  - Line coverage: [actual result].
  - Exercise 3 checks: [actual result].
- Approval:
  - [Record actual approval of authentication changes.]
- Limitations:
  - No live Google API calls in automated tests.
  - Real Google sign-in requires provider configuration.
  - Replay protection currently supports one Node.js
    process.

## Recommendations UI and HTTP integration
- Implemented the Recommendations page.
- Added navigation links to the Recommendations page.
- Added HTTP integration tests for AC-13 and AC-14.
- Went wrong:
  - All six HTTP tests initially failed with
    TypeError: app.listen is not a function.
  - The Express application was imported incorrectly.
- Changed by hand:
  - Corrected the Express application import in
    test/recommendations_api.test.js.
- Checkpoints:
  - Recommendation API tests: 6/6 passed.
  - Failed tests: 0.
  - Authentication and protected page access verified.
  - AI recommendations and fallback verified using
    a simulated Gemini client.

## 2026-11-30 · AC-15 Authenticated MCP Tools
- Goal:
  Implement authenticated project MCP tools
  and reuse the existing service layer.
- Delegated:
  AI-assisted implementation of MCP authentication,
  tool definitions and automated integration tests.
- Checkpoints:
  - Existing Exercise 1 tools preserved.
  - Three authenticated project tools implemented.
  - MCP tools reuse Event Service functions.
  - Unauthenticated callers are refused.
  - Invalid credentials are refused.
  - Caller identity cannot be overridden by tool arguments.
  - Unpublished and cancelled events are protected.
  - MCP integration tests: 19/19 passed.
  - Full automated test suite: 128/128 passed.
  - Exercise 3 structural checks: 18/18 passed.
  - Overall line coverage: 95.81%.
  - Overall branch coverage: 87.53%.
  - Overall function coverage: 98.20%.
- Went wrong:
  - The current database has no clubs table.
  - The list_clubs tool remains unimplemented.
  - Service layer line coverage is below 100%.
- Changed by hand:
  - Added src/services/mcpAuthService.js.
  - Updated mcp-server/server.js.
  - Updated .env.example.
  - Added test/mcp.test.js.
- Limitations:
  - MCP authentication uses trusted local
    process configuration.
  - Public multi-user MCP authentication
    is outside the current implementation.
- Remaining:
  - Implement list_clubs.
  - Improve service layer coverage.
  - Perform manual acceptance checks.
  - Review the complete Git diff.
  - Complete documentation and final commit.

  ### Service Layer coverage improvement
- Added test/service_coverage.test.js.
- Added tests for event availability, organizer validation,
  Google OAuth validation, MCP authentication and AI fallback.
- Fixed demonstration club initialization in seedDatabase.
- Verified database migrations 002 through 006.
- All 204 automated tests passed.
- Exercise 3 checker: 18/18 checks passed.
- Exercise 1 MCP checker: 12/12 checks passed.
- Git diff check completed without errors.
- Final service coverage verification is pending.

### Final Service Layer coverage verification
- Added test/auth_service.test.js with six additional tests.
- Verified missing email, missing password, nonexistent user,
  invalid password, successful authentication and protection
  of sensitive user data.
- All 210 automated tests passed.
- Service Layer line coverage: 100%.
- Service Layer branch coverage: 100%.
- Service Layer function coverage: 100%.
- Application line coverage: 95.05%.
- Application branch coverage: 90.97%.
- Application function coverage: 96.83%.
- Both automated coverage threshold checks returned exit code 0.
- Test files were excluded from application coverage measurement.

## Manual RED/GREEN experiment – AC-22

- Acceptance criterion: AC-22.
- Business rule: Registration must be refused when an event has reached its maximum capacity.
- File: `src/services/eventService.js`.
- Function: `registerForEvent()`.
- Initial full test suite: 210/210 tests passed.
- Initial AC-22 test: 1 passed, 0 failed.
- Created a temporary backup of `eventService.js`.
- Manually commented out the EVENT_FULL capacity validation.
- Targeted RED result: 0 passed, 1 failed.
- Error: AssertionError [ERR_ASSERTION]: Missing expected exception.
- Targeted RED exit code: 1.

**Full RED test suite:**

- Total tests: 210.
- Passed: 207.
- Failed: 3.
- Exit code: 1.

**Failed tests:**

1. AC-5 AC-22 POST refuses a full event with HTTP 409.
2. AC-22 Registration for a full event is refused with EVENT_FULL error code.
3. AC-30 Concurrent registration requests cannot exceed capacity.

**Code restoration:**

- Restored the original service file from `/tmp/eventService-before-red.js`.
- Verified that the restored file was identical to the backup using `cmp`.

**Final GREEN test suite:**

- Targeted AC-22 test: 1 passed, 0 failed.
- Total tests: 210.
- Passed: 210.
- Failed: 0.
- Exit code: 0.
- Exercise 3 checker: 18/18.
- Exercise 1 MCP checker: 12/12.
- Git diff check: no errors.

**Conclusion:**

The manual RED/GREEN experiment demonstrated that the automated tests detect violations of the event capacity business rule at the service, HTTP API and concurrency levels. Restoring the original implementation returned the entire test suite to a successful state.

### Manual HTTP verification – Exercise 3

- Date: 2026-11-30.
- Goal: Verify registration business rules and authorization using real HTTP requests.
- Tool: curl.
- Database: Isolated temporary SQLite database.
- Server: Express on port 3001.
- Created two independent authenticated user sessions.
- User A: student@example.com, ID 1.
- User B: memberb@example.com, ID 3.
- Test event: HTTP Capacity Test, ID 4.
- Maximum capacity: 1.

**Manual verification results##

| Acceptance criterion | Scenario | Expected | Actual | Result |
|---|---|---|---|---|
| AC-1 | User A login | 200 | 200 | PASS |
| AC-1 | User B login | 200 | 200 | PASS |
| AC-21 | Successful registration | 201 | 201 | PASS |
| AC-22 | Full event registration | 409 | 409 | PASS |
| AC-23 | Duplicate registration | 409 | 409 | PASS |
| AC-26 | Unauthenticated registration | 401 | 401 | PASS |
| AC-25 | Cancellation by another user | 403 | 403 | PASS |
| AC-26 | Unauthenticated cancellation | 401 | 401 | PASS |
| AC-24 | Cancellation by owner | 204 | 204 | PASS |
| AC-21 | Registration after capacity is restored | 201 | 201 | PASS |
| AC-21 / AC-24 | Final database verification | One registration | One registration | PASS |

**Business error codes verified**

- EVENT_FULL.
- ALREADY_REGISTERED.
- FORBIDDEN.

**What went wrong**

The initial shell command for extracting the registration ID failed because Bash interpreted the exclamation mark in JavaScript as history expansion. The command was corrected by enclosing the JavaScript code in single quotes. No application code changes were necessary.

**Final database state**

- Registration ID: 2.
- Event ID: 4.
- User ID: 3.
- Registration owner: memberb@example.com.
- Total registrations for the test event: 1.
- Maximum event capacity: 1.

**Cleanup**

- Stopped the temporary HTTP server.
- Unset temporary environment variables.
- Preserved the isolated database outside the Git repository.
- Git diff check returned no errors.

**Conclusion**

All 11 manual checks passed. The application correctly enforces authentication, registration ownership, duplicate registration prevention and maximum event capacity. Cancellation restores available capacity and permits another authenticated member to register.

## 2026-11-30 · Final read-only code review
- Goal: Perform a final technical review of Exercise 3 and identify defects, regressions, architectural deviations and unapproved changes.
- Delegated: Review the implementation against SPEC.md, AGENTS.md and docs/feature-3.md.
- Autonomy: Read-only review. File modifications, dependency installation, commits, pushes and destructive commands were prohibited.
- Checkpoints:
  - Reviewed Git history and working tree status.
  - Reviewed changes since commit acdfa7a.
  - Executed npm test.
  - Executed npm run coverage.
  - Reviewed the architecture documentation.
- Results:
  - Automated tests: 210 passed, 0 failed.
  - Overall line coverage: 97.65%.
  - Overall branch coverage: 92.71%.
  - Overall function coverage: 98.64%.
  - Previously verified service layer coverage: 100%.
  - Successful tool calls: 8 out of 8.
- Went wrong: The Git diff output exceeded the terminal output limit and was saved to a temporary Gemini CLI file.
- Findings:
  - The MCP transport layer contains an event visibility helper.
  - The Google OAuth status endpoint directly accesses oauthRepository.
  - Both architectural deviations are documented in docs/feature-3.md.
  - Gemini reported no blocking defects.
- Remaining limitations: Live external provider verification and the MCP process identity trust model require separate evaluation.
- Changed by hand: No application code was changed during this review session.
- Decision: Retain the documented architectural deviations for Exercise 3 and continue with final verification.

### What the agent did without my request

During the final read-only review, no unauthorized file modifications, dependency installations, commits or pushes were observed.

The agent executed the automated test suite and coverage command as part of the requested verification.

During earlier implementation sessions, the agent encountered missing database fields, incomplete service functions and model quota limitations. Additional database changes were proposed and required explicit approval.

The proposed installation of dayjs was rejected, and the dependency was not required for the implementation.

Several implementation steps were completed manually after Gemini CLI encountered quota limitations.

The final implementation was reviewed against the approved plan. Two architectural deviations were identified and documented rather than silently refactored.

## 2026-11-30 · Live Google OAuth verification
- Goal: Configure and verify real Google OAuth authentication.
- Delegated: Configuration guidance and troubleshooting.
- Checkpoints:
  - Enabled Google two-step verification.
  - Created the Google Cloud project.
  - Configured Google Auth Platform.
  - Created OAuth client credentials.
  - Configured the authorized callback URL.
  - Added OAuth credentials to the local .env file.
  - Verified Google account linking.
  - Verified Google sign-in.
  - Verified preservation of the existing local user identity.
- Went wrong: Google Cloud initially blocked access because two-step verification was not enabled.
- Resolution: Enabled two-step verification and successfully configured Google OAuth.
- Changed by hand: Google Cloud configuration and local environment variables.
- Security: OAuth credentials are stored locally in .env and must not be committed to Git.

## 2026-11-30 · Live Gemini AI verification

- Goal: Verify the live Gemini API integration in the EventHub application.
- Delegated: Configuration guidance and verification instructions.
- Checkpoints:
  - Verified GEMINI_API_KEY configuration.
  - Verified GEMINI_MODEL configuration.
  - Started the application in GitHub Codespaces.
  - Opened the AI Recommendations page.
  - Executed Refresh Recommendations.
  - Observed the "Recommended by Gemini AI" status.
  - Verified that event recommendations were displayed.
- Result: The application reported successful Gemini AI recommendations.
- Went wrong: No errors were observed during this browser verification.
- Changed by hand: Local environment configuration.
- Security: The Gemini API key is stored in .env and must not be committed to Git.

## 2026-11-30 · Exercise 4 – Manual Startup Configuration Validation

- **Goal:** Implement mandatory environment configuration validation before application startup.

- **Delegated:** Environment variable analysis, identification of insecure configuration values, and preparation of an implementation plan using Gemini CLI.

- **Checkpoints:**
  - Identified an insecure hardcoded SESSION_SECRET fallback.
  - Created the configuration module in `src/config.js`.
  - Updated `src/server.js` to validate configuration before database migrations and HTTP server startup.
  - Updated `.env.example` with documented environment variables and safe placeholders.
  - Added nine automated configuration tests.
  - Updated six existing test files with explicit test-only session secrets.
  - Verified that an empty SESSION_SECRET causes the application to terminate with exit code 1.
  - Confirmed that all 219 automated tests pass.
  - Executed `git diff --check` without detecting whitespace errors.

- **Went wrong:**
  - Initially, the application started successfully even when SESSION_SECRET was empty.
  - The initial agent implementation plan proposed mandatory validation only in the production environment.
  - Gemini CLI exceeded the free-tier limit of 250,000 input tokens per minute.
  - Repeated attempts to complete the implementation using Gemini CLI were unsuccessful.
  - The remaining implementation was completed manually.

- **Changed by hand:**
  - Corrected the configuration validation module.
  - Removed the insecure hardcoded session secret fallback.
  - Integrated configuration validation into the server startup process.
  - Updated `.env.example`.
  - Created automated configuration tests.
  - Adapted six existing test files.
  - Executed manual startup checks and automated regression tests.

- **Verification results:**
  - Total tests: 219.
  - Passed tests: 219.
  - Failed tests: 0.
  - Skipped tests: 0.
  - Cancelled tests: 0.
  - Success rate: 100%.
  - Total test execution time: 35.712 seconds.
  - Invalid configuration exit code: 1.
  - Git diff validation: passed.

- **Final verification:**
  - Empty SESSION_SECRET: rejected with exit code 1.
  - Whitespace-only SESSION_SECRET: rejected with exit code 1.
  - Previously hardcoded insecure SESSION_SECRET: rejected with exit code 1.
  - Valid configuration: application started successfully.
  - Configuration tests: 9/9 passed.
  - Full regression test suite: 219/219 passed.
  - Test suite with DOTENV_CONFIG_PATH=/dev/null: 219/219 passed.
  - Test execution time with DOTENV_CONFIG_PATH=/dev/null: 33.656 seconds.
  - Exercise 2 validation: 32/32 passed.
  - Exercise 3 validation: 18/18 passed.
  - MCP protocol validation: 12/12 passed.
  - Git diff validation: passed.

- **Known limitations:**
  - Complete isolation from inherited environment variables and explicitly configured dotenv paths has not been independently verified.
  - PostgreSQL migration and production-specific configuration validation will be implemented in subsequent steps.

- **Status:** Exercise 4, Step 1 completed. All configuration validation tests and regression checks passed successfully.

## 2026-11-30 · Exercise 4 – Secret Audit and Git History Review

- **Goal:** Verify that sensitive credentials, private configuration files, and local databases are not exposed in the repository or its Git history.

- **Delegated:** No tasks were delegated to Gemini CLI during this step. The audit was performed manually using Git commands.

- **Checkpoints:**
  - Verified that only `.env.example` is tracked by Git.
  - Confirmed that `.env` and other private environment files are excluded by `.gitignore`.
  - Reviewed tracked files for potentially sensitive configuration values.
  - Searched Git history for environment files and credential-related changes.
  - Searched for common Google API key, Google OAuth secret, GitHub token, and PostgreSQL connection string patterns.
  - Checked tracked files and Git history for private cryptographic keys.
  - Checked tracked files and Git history for local SQLite database files.
  - No matching Google API keys, Google OAuth secrets, GitHub tokens, private keys, or SQLite database files were detected by the performed checks.

- **Went wrong:**
  - The historical secret-pattern search identified six commits involving potentially sensitive values in `.env.example`.
  - Further inspection identified PostgreSQL connection strings in three historical versions of `.env.example`.
  - These connection strings require confirmation that they contain harmless placeholder credentials.

- **Changed by hand:**
  - Executed manual Git security audit commands.
  - Reviewed `.gitignore` rules.
  - Used redacted command output to avoid exposing potentially sensitive values.
  - No Git history was rewritten.
  - No private environment files were modified.

- **Final verification:**
  - Historical PostgreSQL connection strings were inspected without exposing credentials.
  - All three inspected historical versions used the placeholder hostname `host`.
  - No matching Google API keys, Google OAuth secrets, GitHub tokens, or private cryptographic keys were detected.
  - No private environment files or local SQLite database files were detected in the inspected Git history.
  - The previously hardcoded insecure SESSION_SECRET fallback was removed during Step 1.

- **Known limitations:**
  - Pattern-based searches cannot guarantee the absence of every possible secret.
  - The audit covers the locally available Git history.
  - The placeholder hostname alone does not prove that the associated credentials are harmless.

- **Status:** Automated and manual secret audit checks completed. Historical PostgreSQL URLs appear to be template placeholders. Final credential classification requires local confirmation.

## 2026-11-30 · Exercise 4 – PostgreSQL Infrastructure

- **Goal:** Introduce PostgreSQL infrastructure and establish a working connection to the Neon database without breaking the existing SQLite application.
- **Delegated:** No Gemini CLI tasks were executed during this stage. Implementation was performed manually.
- **Checkpoints:**
  - Created the `exercise4-postgresql` development branch.
  - Added PostgreSQL infrastructure in `src/data/postgres`.
  - Created the initial PostgreSQL schema migration.
  - Implemented connection pooling and transaction management.
  - Implemented a transactional migration runner.
  - Verified successful execution of the PostgreSQL migration command.
  - Verified that the migration runner recognizes an already applied migration.
  - Confirmed that all 219 existing automated tests pass.
- **Went wrong:**
  - The PostgreSQL driver reported a warning about future SSL mode semantics.
  - Explicit certificate and hostname verification using `sslmode=verify-full` was identified as the corrective action.
- **Changed by hand:**
  - Added the PostgreSQL driver and migration infrastructure.
  - Added the `db:pg:migrate` command to `package.json`.
  - Executed migration and regression checks.
- **Verification results:**
  - PostgreSQL migration: successful.
  - Repeated migration execution: successful.
  - Existing regression tests: 219/219 passed.
  - Failed tests: 0.
  - Skipped tests: 0.
  - Test execution time: 34.182 seconds.
- **Known limitations:**
  - The existing application and regression tests still use SQLite.
  - PostgreSQL repository integration, write operations, concurrency tests, and service migration remain pending.
  - Existing SQLite records have not been transferred to Neon.
- **Status:** PostgreSQL infrastructure successfully initialized. Application integration is in progress.
- **Additional verification:**
  - Updated the local PostgreSQL connection configuration to use `sslmode=verify-full`.
  - Repeated the migration command successfully without the previous SSL warning.
  - Implemented six PostgreSQL repository modules.
  - Verified JavaScript syntax for all eight PostgreSQL JavaScript modules.
  - Executed ten PostgreSQL repository read checks successfully.
  - Repository read checks: 10/10 passed.
  - PostgreSQL write operations and concurrency guarantees still require dedicated integration tests.
  - **Service layer verification:**
  - Implemented asynchronous PostgreSQL versions of Auth Service, Club Service, and Event Service.
  - Verified JavaScript syntax for all three service modules.
  - Executed eight PostgreSQL service checks successfully.
  - Verified missing credentials and unknown user handling.
  - Verified club, event, and registration listing operations.
  - Verified missing event and missing registration error handling.
  - Introduced row-level locking for event registration transactions.
  - Service checks: 8/8 passed.
  - PostgreSQL concurrency and successful write operations remain pending dedicated integration tests.

  ## 2026-11-30 · Exercise 4 – PostgreSQL Database Seeding

- **Goal:** Populate the Neon PostgreSQL database and verify application services using real database records.
- **Delegated:** No Gemini CLI tasks were executed. Implementation and verification were performed manually.
- **Checkpoints:**
  - Implemented a transactional PostgreSQL seed script.
  - Removed insecure default seed passwords from the PostgreSQL implementation.
  - Configured separate member and organizer credentials.
  - Verified successful repeated execution of the seed command.
  - Verified two users, three events, and five student clubs in Neon.
  - Assigned all three demonstration events to the organizer.
  - Verified member and organizer authentication.
  - Verified rejection of invalid passwords.
  - Verified seeded clubs, events, organizer ownership, available places, and recommendation eligibility.
  - Reviewed differences between the SQLite and PostgreSQL service implementations.
- **Went wrong:**
  - No execution errors were observed during the reported database seeding checks.
  - Existing SQLite records and Google account links have not been transferred.
- **Changed by hand:**
  - Created `src/data/postgres/seed.js`.
  - Added the `db:pg:seed` npm command.
  - Configured seed credentials locally.
  - Executed PostgreSQL database and service verification commands.
- **Verification results:**
  - Users: 2.
  - Events: 3.
  - Clubs: 5.
  - Registrations: 0.
  - OAuth accounts: 0.
  - Seeded database checks: 8/8 passed.
  - Total preliminary PostgreSQL functional checks: 33/33 passed.
- **Known limitations:**
  - HTTP and MCP integration checks remain pending.
  - Successful registration writes and concurrent registration behavior require dedicated tests.
  - Existing automated regression tests still target SQLite.
- **Status:** PostgreSQL database seeding completed successfully. Application integration is in progress.

## 2026-11-30 · Exercise 4 – PostgreSQL HTTP and MCP Integration

- **Goal:** Integrate the PostgreSQL service layer with the HTTP application and MCP server while preserving the existing SQLite implementation.
- **Delegated:** No Gemini CLI tasks were executed during this stage. Implementation was performed manually.
- **Checkpoints:**
  - Created separate PostgreSQL HTTP route modules.
  - Created a PostgreSQL HTTP server entry point.
  - Created an asynchronous PostgreSQL MCP server.
  - Preserved the existing MCP protocol and lecture tools.
  - Executed the MCP conformance checker successfully.
  - Executed the complete existing regression test suite.
  - Verified the tracked Git diff for whitespace errors.
- **Went wrong:**
  - No failures were observed in the reported MCP conformance and regression tests.
  - HTTP integration results have not yet been confirmed.
- **Changed by hand:**
  - Added PostgreSQL HTTP route modules.
  - Added `src/server.postgres.js`.
  - Added `mcp-server/server.postgres.js`.
  - Added PostgreSQL npm commands.
  - Adapted MCP tool execution to asynchronous database operations.
- **Verification results:**
  - MCP conformance checks: 12/12 passed.
  - Existing regression tests: 219/219 passed.
  - Failed tests: 0.
  - Skipped tests: 0.
  - Test duration: 31.073 seconds.
  - Exit code: 0.
  - Git diff check: passed.
- **Known limitations:**
  - Existing regression tests still target SQLite.
  - Authenticated PostgreSQL MCP tool execution requires additional verification.
  - PostgreSQL HTTP integration requires confirmation.
  - PostgreSQL write operations and concurrency tests remain pending.
- **Status:** MCP protocol compatibility and existing application regression checks passed. PostgreSQL integration verification is in progress.

## 2026-11-30 · Exercise 4 – Student Clubs User Interface

- **Goal:** Provide a dedicated graphical interface for active student clubs.
- **Delegated:** No Gemini CLI tasks were executed. Implementation was performed manually.
- **Checkpoints:**
  - Confirmed that the clubs API returned five student clubs.
  - Identified the missing graphical interface.
  - Added a dedicated student clubs page.
  - Added authenticated HTTP routes for the clubs page.
  - Added navigation links to Clubs and Recommendations.
  - Implemented loading, content, empty, and error states.
  - Added retry functionality.
  - Used safe DOM text rendering to reduce XSS risks.
- **Went wrong:**
  - The original application exposed student clubs through the API but did not provide a dedicated graphical interface.
- **Changed by hand:**
  - Created `public/clubs.html`.
  - Updated SQLite and PostgreSQL clubs routes.
  - Updated navigation links in the existing HTML pages.
- **Verification:**
  - Clubs API: five records returned successfully.
  - Browser verification: pending confirmation.
  - Regression tests: pending confirmation.
- **Status:** Student clubs UI implementation prepared. Final browser and regression verification pending.

- **Additional verification:**
  - Existing regression tests: 219/219 passed.
  - Failed tests: 0.
  - Skipped tests: 0.
  - Exit code: 0.
  - Test duration: 30.906 seconds.
- **Went wrong:**
  - Browser inspection revealed duplicate Recommendations navigation links and inconsistent styling.
  - Git diff validation detected trailing whitespace in three HTML files.
- **Corrective actions:**
  - Prepared a consistent navigation structure for all five authenticated pages.
  - Prepared removal of duplicate navigation links and trailing whitespace.
- **Status:** Regression tests passed. Navigation corrections require final browser verification.

- **Additional browser verification:**
  - Verified the dedicated Student Clubs page.
  - Confirmed consistent navigation styling on the Clubs page.
  - Confirmed removal of duplicate Recommendations links on the Clubs page.
  - Verified active navigation highlighting.
  - Verified dynamic rendering of club names, categories, and descriptions.
- **Status:** Clubs content rendering and navigation corrections verified in the browser. Final regression checks and remaining UI states require confirmation.

- **Final navigation regression verification:**
  - Existing regression tests: 219/219 passed.
  - Failed tests: 0.
  - Skipped tests: 0.
  - Exit code: 0.
  - Test duration: 30.726 seconds.
  - Git diff validation passed without whitespace warnings.
  - Student Clubs content rendering verified in the browser.
  - Consistent navigation styling verified on the Clubs page.
- **Status:** Clubs UI and navigation corrections passed the reported regression checks. Preparing an isolated PostgreSQL integration testing environment.

## 2026-11-30 · Isolated PostgreSQL integration testing

- **Goal:** Verify PostgreSQL write operations, authorization, registration rules, and concurrent registration safety.
- **Delegated:** No Gemini CLI session was used. Implementation was performed manually with ChatGPT assistance.
- **Checkpoints:**
  - Docker Engine 29.9.2-2 verified.
  - PostgreSQL 17 Alpine container started successfully.
  - Dedicated local test database configured on port 5433.
  - PostgreSQL readiness check passed.
  - Initial schema migration completed successfully.
  - All six database tables verified.
  - Seed data verified: two users, three events, and five clubs.
- **Went wrong:** No errors were observed during the reported test database setup.
- **Changed by hand:**
  - Prepared a dedicated PostgreSQL integration test suite.
  - Added test database safety validation.
  - Prepared tests for organizer operations and registration acceptance criteria.
  - Prepared repeated concurrent registration checks for AC-30.
- **Security:** The local test database is isolated from the Neon database. Production credentials are not used by the integration tests.
- **Status:** Test database setup verified. PostgreSQL integration test execution and final regression results are pending.

- **Verification results:**
  - PostgreSQL integration tests: 14/14 passed.
  - Existing regression tests: 219/219 passed.
  - Total tests passed: 233.
  - Failed tests: 0.
  - Skipped tests: 0.
  - PostgreSQL test duration: 423.433 milliseconds.
  - Regression test duration: 31.248 seconds.
  - AC-30 concurrent registration scenario passed all ten iterations.
  - Event creation, update, cancellation, registration, capacity validation, and authorization checks passed.
  - Test database cleanup verified: two users, three events, five clubs, and zero registrations.
  - Git diff validation passed without warnings.
- **Went wrong:** No failures were observed during the reported integration and regression test runs.
- **Status:** PostgreSQL service-level integration tests passed. HTTP integration, authenticated MCP tools, OAuth integration, and final PostgreSQL migration remain pending.

## 2026-11-30 · PostgreSQL HTTP integration verification

- **Goal:** Verify PostgreSQL integration through authenticated HTTP endpoints and concurrent registration requests.
- **Delegated:** No Gemini CLI session was used. HTTP verification was performed manually.
- **Checkpoints:**
  - PostgreSQL HTTP server accessed on port 3001.
  - Five protected API endpoints returned HTTP 401 without authentication.
  - Student Member authentication returned HTTP 200.
  - Administrator authentication returned HTTP 200.
  - Three seeded events returned successfully.
  - Five seeded student clubs returned successfully.
  - Member access to the organizer API returned HTTP 403.
  - Event creation returned HTTP 201.
  - Created test event ID 25 with a capacity of one.
  - Session cookies included HttpOnly and SameSite=Lax attributes.
- **Went wrong:** No HTTP failures were observed in the reported checks.
- **Security:** HTTP testing was performed against the isolated local PostgreSQL database.
- **Status:** Initial HTTP integration checks passed. Concurrent HTTP registration, ownership protection, and cancellation verification remain pending.

## 2026-12-01 · PostgreSQL HTTP authorization and persistence verification

- **Goal:** Resume PostgreSQL migration verification and validate registration authorization.
- **Delegated:** No Gemini CLI session was used. All checks were performed manually.
- **Checkpoints:**
  - HTTP server on port 3001 returned HTTP 200 for the login page.
  - Existing registration ID 18 for event ID 25 remained available after resuming work.
  - Both test members and the administrator authenticated successfully.
  - Duplicate registration returned HTTP 409 with ALREADY_REGISTERED.
  - Attempt to delete another member's registration returned HTTP 403 with FORBIDDEN.
  - Unauthenticated registration deletion returned HTTP 401.
  - Direct PostgreSQL inspection confirmed that the original registration remained unchanged.
- **Went wrong:** Initially opened PostgreSQL port 5433 in the browser, which returned HTTP 502.
- **Changed by hand:** Accessed the application through the correct HTTP port 3001.
- **Status:** Persistence of existing test data, duplicate registration protection, and registration ownership checks passed. Cancellation, capacity restoration, and input validation checks remain pending.

- **Additional verification results:**
  - Owner registration cancellation returned HTTP 204.
  - PostgreSQL confirmed zero registrations after cancellation.
  - The second member successfully registered for the released place with HTTP 201.
  - New registration ID 19 belonged to the second member.
  - Nonexistent event returned HTTP 404 with EVENT_NOT_FOUND.
  - Nonexistent registration returned HTTP 404 with REGISTRATION_NOT_FOUND.
  - Invalid identifier returned HTTP 422 with INVALID_ID.
  - Unauthorized request body fields returned HTTP 422 with INVALID_BODY.
  - Organizer event cancellation returned HTTP 200.
  - Registration for a cancelled event returned HTTP 409 with EVENT_UNAVAILABLE.
- **Went wrong:** No failures were observed during these HTTP checks.
- **Status:** PostgreSQL registration, cancellation, capacity restoration, authorization, and input validation checks passed. OAuth, Gemini, and authenticated MCP integration remain pending.

## 2026-12-01 · PostgreSQL OAuth, Gemini fallback and MCP verification

- **Goal:** Verify PostgreSQL integration of Google OAuth, recommendation fallback, and MCP protocol.
- **Delegated:** No Gemini CLI session was used.
- **Checkpoints:**
  - Google OAuth status endpoint returned a valid response.
  - Google OAuth configuration was detected.
  - PostgreSQL OAuth table constraints and indexes were inspected.
  - OAuth repository, service, and route syntax checks passed.
  - PostgreSQL OAuth implementation was reviewed against the original SQLite repository.
  - Gemini fallback returned three eligible event recommendations.
  - MCP protocol verification passed 12/12 checks.
- **Went wrong:** No failures were observed in the reported checks.
- **Changed by hand:** Prepared eight PostgreSQL OAuth repository integration tests covering account linking, identity lookup, conflicts, idempotency, nonexistent users, and concurrent linking.
- **Status:** Initial checks passed. New OAuth integration test execution, real Google authentication, live Gemini requests, and authenticated MCP tool verification remain pending.

- **Additional verification results:**
  - PostgreSQL OAuth repository tests passed: 8/8.
  - All PostgreSQL integration tests passed: 22/22.
  - No failed, skipped, or cancelled tests.
  - PostgreSQL integration test duration: 583.49 ms.
  - Database inspection confirmed zero remaining OAuth test records.
  - PostgreSQL MCP authentication service and server implementation were reviewed.
  - All four project tools await authentication before accessing application data.
- **Known limitation:** MCP authentication is process-scoped and intended for trusted local stdio execution.
- **Status:** PostgreSQL OAuth repository integration passed. Authenticated MCP runtime checks and real external provider verification remain pending.

## 2026-12-01 · PostgreSQL MCP integration and regression verification

- **Goal:** Verify authenticated MCP tools against PostgreSQL and confirm that existing functionality remains operational.
- **Delegated:** No Gemini CLI session was used. Implementation and verification were performed manually with ChatGPT assistance.
- **Checkpoints:**
  - PostgreSQL MCP integration tests passed: 12/12.
  - PostgreSQL event and registration tests passed: 14/14.
  - PostgreSQL OAuth repository tests passed: 8/8.
  - Complete PostgreSQL integration suite passed: 34/34.
  - Existing regression suite passed: 219/219.
  - Total successful automated tests: 253.
  - No failed, skipped, or cancelled tests.
  - Git diff whitespace validation passed.
- **Went wrong:** No runtime failures were observed during this verification.
- **Known limitations:**
  - Some MCP tests depend on existing database fixture IDs.
  - MCP authentication is process-scoped and intended for trusted local stdio execution.
  - Existing regression tests still target the SQLite implementation.
  - Production Google OAuth and live Gemini requests require separate verification.
- **Changed by hand:** Added twelve PostgreSQL MCP integration tests.
- **Status:** PostgreSQL integration checks passed. Production entry-point migration, reproducible test fixtures, and coverage verification remain pending.

## 2026-12-01 · PostgreSQL default runtime configuration

- **Goal:** Make PostgreSQL the default application database.
- **Delegated:** No Gemini CLI session was used. Changes were implemented manually with ChatGPT assistance.
- **Checkpoints:**
  - Default npm start command now launches the PostgreSQL server.
  - Default migration, seed, and MCP commands now target PostgreSQL.
  - Missing SESSION_SECRET correctly caused startup failure with exit code 1.
  - Missing DATABASE_URL correctly caused startup failure with exit code 1.
  - PostgreSQL migration completed successfully without reapplying the existing schema.
  - Application started successfully on port 3002.
  - Git diff whitespace validation passed.
- **Went wrong:** Initial PostgreSQL service coverage did not meet the required thresholds.
- **Coverage results:**
  - Lines: 84.48%.
  - Branches: 76.00%.
  - Functions: 95.00%.
- **Changed by hand:** Updated package.json scripts and .env.example.
- **Known limitations:** Legacy SQLite implementation remains available for regression testing. PostgreSQL coverage requires additional tests and verification of all service modules.
- **Status:** Default PostgreSQL startup verified. Final regression and MCP checks remain pending.

## 2026-12-01 · Health endpoint and centralized error handling

- **Goal:** Implement production health monitoring and safe HTTP error responses.
- **Delegated:** No Gemini CLI session was used. Implementation was performed manually with ChatGPT assistance.
- **Checkpoints:**
  - Healthy PostgreSQL connection returns HTTP 200.
  - Unavailable PostgreSQL connection returns HTTP 503.
  - Unknown routes return HTTP 404.
  - Malformed JSON returns HTTP 400.
  - Unauthenticated requests return HTTP 401.
  - Business requests are blocked until database initialization succeeds.
  - The login page remains accessible during database initialization failure.
  - Database initialization retries every 10 seconds after failure.
  - Internal error middleware returns a generic HTTP 500 response.
  - Express identification header is disabled.
  - Nine automated health and error-handling tests passed.
  - PostgreSQL integration tests passed: 43/43.
  - Complete automated test suite passed: 262/262.
- **Went wrong:** The previous startup implementation terminated the HTTP server when database initialization failed, preventing the health endpoint from returning HTTP 503.
- **Changed by hand:** Added the health route, centralized error middleware, database readiness checks, initialization retries, and automated tests.
- **Known limitations:** Some route-specific error handlers still require a logging review. The default session store remains in memory.
- **Status:** Health endpoint and error-handling verification completed.

## 2026-12-01 · Docker containerization

- **Goal:** Package EventHub into a Docker image suitable for production deployment.
- **Delegated:** No Gemini CLI session was used. Implementation was performed manually with ChatGPT assistance.
- **Checkpoints:**
  - Created a multi-stage Dockerfile based on Node.js 22 Alpine.
  - Installed production dependencies using npm ci.
  - Configured the application to run as a non-root user.
  - Created .dockerignore to exclude secrets, local databases, development files, and test artifacts.
  - Successfully built the Docker image.
  - Verified that the environment file was not included in the image.
  - Verified that PostgreSQL migration files were included.
  - Started the container using the external Neon PostgreSQL database.
  - Verified the health endpoint and application functionality.
  - Git diff validation passed.
- **Went wrong:** No additional Docker errors were reported during manual verification.
- **Changed by hand:** Created Dockerfile and .dockerignore.
- **Known limitations:** Production HTTPS, OAuth callbacks, CI deployment gates, and persistent session handling require further verification.
- **Status:** Local Docker build and runtime verification completed.

## 2026-12-01 · PostgreSQL service coverage

- **Goal:** Achieve 100% line, branch, and function coverage for all PostgreSQL business services.
- **Delegated:** No Gemini CLI session was used. Tests were implemented manually with ChatGPT assistance.
- **Checkpoints:**
  - Extended event and organizer service tests.
  - Added authentication, club, and MCP authentication tests.
  - Added 26 Google OAuth service tests.
  - Added 15 recommendation service tests.
  - Used mocked external Google and Gemini responses to avoid external API calls.
  - All 125 PostgreSQL tests passed.
  - Zero failed or skipped tests.
  - Achieved 100% line, branch, and function coverage for all seven PostgreSQL services.
  - Verified strict coverage thresholds with exit code 0.
  - Git diff validation passed.
- **Went wrong:** JavaScript test code was accidentally pasted into the Bash terminal, producing syntax errors and unintended untracked files. The test code was subsequently saved in the correct JavaScript file, and all tests passed.
- **Changed by hand:** Added and extended PostgreSQL service test files.
- **Known limitations:** Application-wide coverage and GitHub Actions integration still require verification.
- **Status:** PostgreSQL service coverage requirements completed.

## 2026-12-01 · HTTP integration tests and application coverage

- **Goal:** Achieve at least 80% application line coverage and verify the PostgreSQL implementation through HTTP integration tests.
- **Delegated:** No Gemini CLI session was used. Implementation was completed manually with ChatGPT assistance.
- **Checkpoints:**
  - Added 54 HTTP integration tests.
  - Added seven Gemini client tests.
  - All 186 PostgreSQL tests passed.
  - All 219 SQLite regression tests passed.
  - Total: 405 successful tests, zero failures, and zero skipped tests.
  - PostgreSQL service coverage: 100% lines, branches, and functions.
  - Application coverage report: 92.75% lines, 93.39% branches, and 94.20% functions.
  - Gemini client coverage: 100%.
  - Git diff validation passed.
- **Went wrong:** Five HTTP error-handling tests initially returned HTTP 401 instead of HTTP 500 because session cookies were captured before the setup hook executed. The tests were corrected to resolve session cookies at execution time.
- **Changed by hand:** Added HTTP integration tests, Gemini client tests, and corrected session handling in the test fixtures.
- **Known limitations:** The application coverage report does not independently establish coverage of every source file that was never loaded. GitHub Actions execution and deployment gating still require verification.
- **Status:** Local automated testing and measured coverage thresholds passed.
## 2026-12-01 · GitHub Actions CI configuration correction

- **Goal:** Verify automated tests, coverage thresholds, Docker build, and course exercise checks in GitHub Actions.
- **Delegated:** No Gemini CLI session was used. CI configuration was corrected manually with ChatGPT assistance.
- **Checkpoints:** All 405 local tests passed. Combined application line coverage reached 94.12%. The initial GitHub Actions run failed with 16/18 Exercise 3 checks passing.
- **Went wrong:** The initial CI configuration placed the Exercise 3 checker in an isolated job without PostgreSQL configuration. The default shallow Git checkout also exposed only one commit to the checker.
- **Changed by hand:** Added full Git history checkout using fetch-depth: 0 and moved the exercise checkers into the PostgreSQL-enabled test job.
- **Status:** CI configuration corrected and verified successfully in GitHub Actions. Run #16, commit 35e84f8, completed successfully in 1 minute and 44 seconds.

## 2026-12-01 · Production deployment and CI/CD verification

- **Goal:** Deploy EventHub to Render using Docker and Neon PostgreSQL, and verify that failed CI checks prevent automatic deployment.
- **Delegated:** No Gemini CLI session was used. Deployment and verification were performed manually with ChatGPT assistance.
- **Checkpoints:** Configured a free Render web service in Frankfurt, connected the main branch, configured production environment variables, enabled the /health endpoint, and selected After CI Checks Pass.
- **Verification:** The initial deployment of commit 043c361 succeeded. The public health endpoint returned HTTP 200 with database status ok. The login endpoint returned HTTP 200, and the protected events API returned HTTP 401 without authentication.
- **Went wrong:** No unexpected deployment failure was observed during this experiment. A test was intentionally skipped to demonstrate CI failure.
- **Changed by hand:** Temporarily skipped MCP-AUTH-05 in commit 48252cd. GitHub Actions run #20 failed, and Render retained the previous working deployment. Restored the test in commit ba166f1. Render automatically deployed the restored version successfully.
- **Live URL:** https://webdev-121326022.onrender.com
- **Status:** Initial production deployment and automatic deployment gating verified successfully.

## 2026-12-01 · Production Google OAuth and Gemini integration

- **Goal:** Enable Google OAuth authentication and Gemini AI recommendations in the production environment.
- **Delegated:** No Gemini CLI coding session was used. Configuration and verification were performed manually with ChatGPT assistance.
- **Checkpoints:** Added the production OAuth callback URL to Google Cloud Console while preserving the existing Codespaces callback. Configured Google OAuth and Gemini environment variables in Render.
- **Verification:** The developer confirmed successful production health checks, Google account linking, Google authentication, and Gemini AI recommendations.
- **Went wrong:** Opening the OAuth callback directly returned "Missing or expired OAuth request". This was expected because no valid OAuth flow had been initiated.
- **Changed by hand:** Updated Google Cloud Console and Render environment settings. No application source code changes were required.
- **Security:** Credentials were configured through environment variables rather than committed to the repository.
- **Status:** Production Google OAuth and Gemini integration completed successfully, as confirmed by the developer.

## 2026-12-01 · PostgreSQL data persistence verification

- **Goal:** Verify that production data survives a Render redeployment.
- **Delegated:** Requested guidance for designing and executing a PostgreSQL persistence experiment.
- **Checkpoints:** Created the event "Persistence Test - 2026-12-01" with event ID 5 and a maximum capacity of 10. Registered two users and verified that eight places remained available.
- **Verification before redeployment:** Neon PostgreSQL contained registration IDs 3 and 4, associated with user IDs 1 and 2.
- **Redeployment:** Manually redeployed commit ba166f1 through the Render Dashboard. Deployment succeeded on December 1, 2026, at 22:24:05 GMT+2, with a duration of 24.3 seconds.
- **Verification after redeployment:** Executed the same SQL queries in the Neon SQL Editor. The event ID, registration IDs, user IDs, creation timestamps, maximum capacity and available places remained unchanged.
- **Went wrong:** The event interface displays the maximum capacity rather than the remaining available places. The actual number of available places was verified directly through PostgreSQL.
- **Changed by hand:** Created the test event, registered two users, executed SQL verification queries and triggered a manual Render redeployment. No source code changes were required.
- **Evidence:** Screenshots of the successful Render deployment and PostgreSQL query results before and after redeployment.
- **Status:** PASS. The tested production records survived redeployment without data loss.

## 2026-12-02 · Production failure handling and security verification

- **Goal:** Complete Exercise 4, Section 10, by verifying production reliability, failure handling, UI states, request performance and access control.
- **Delegated:** Assistance with test planning, HTTP commands and interpretation of verification results.
- **Checkpoints:**
  - Simulated PostgreSQL connection failure in an isolated Docker container.
  - Verified HTTP 503 responses from `/health` and `/api/events`.
  - Verified the user-friendly "Service temporarily unavailable" message.
  - Performed a rollback using the Render Dashboard.
  - Confirmed production health returned HTTP 200.
  - Verified malformed JSON returned HTTP 400.
  - Verified unauthenticated requests returned HTTP 401.
  - Verified unknown endpoints returned HTTP 404.
  - Verified loading, content, empty and error states on the My Registrations screen.
  - Measured the request waterfall with caching disabled and no network throttling: 4 requests, 4.7 kB transferred, 12.6 kB of resources, 374 ms total finish time and 289 ms DOMContentLoaded.
  - Verified HttpOnly, Secure and SameSite=Lax session cookie attributes.
  - Verified that unauthorized organizer GET, POST, PUT and DELETE requests returned HTTP 403.
  - Verified that cancelling another member's registration returned HTTP 403.
  - Confirmed that registration ID 4 remained stored in PostgreSQL.
- **Went wrong:** The LIVE_URL environment variable was missing in one terminal session. Re-exporting the variable resolved the problem. Browser request blocking was manually disabled after the error-state experiment.
- **Changed by hand:** Executed Docker, curl, Chrome DevTools, Render Dashboard and Neon SQL Editor verification steps.
- **Status:** All planned practical verification groups for Section 10 passed.

## 2026-12-02 · Exercise 4 – Architecture documentation

- **Goal:** Complete Section 11 by documenting the current production architecture and screen rendering strategies.
- **Delegated:** Architecture review, source file verification and documentation feedback.
- **Checkpoints:**
  - Verified all six HTML screens.
  - Verified server-side file delivery and client-side rendering.
  - Documented loading states for each screen.
  - Updated architecture references from SQLite to PostgreSQL.
  - Traced the GET /api/events request through the application layers.
  - Identified a layering violation in the Google OAuth status route.
  - Documented actual request waterfall measurements.
- **Went wrong:** The initial architecture description contained outdated SQLite references, an incomplete rendering table and a duplicated database schema label.
- **Changed by hand:** Updated SPEC.md with the current architecture, rendering strategy and measured performance evidence.
- **Status:** Architecture documentation completed after review and corrections.

## 2026-12-02 · Exercise 4 – Production readiness report

- **Goal:** Complete the production readiness documentation required by Exercise 4.
- **Delegated:** Preparation of the READINESS.md draft, organization of previously collected evidence, and identification of known limitations.
- **Checkpoints:**
  - Created READINESS.md in the repository root.
  - Verified all nine mandatory section headings.
  - Documented production deployment, environment variables, failure handling, UI states, request waterfall, security, model integration, and MCP.
  - Identified known risks and proposed improvements.
- **Went wrong:** Exact model request cost and rollback duration were not measured. UI screenshot evidence still needs to be added.
- **Changed by hand:** Added READINESS.md to the repository and checked its required section headings.
- **Status:** Report structure verified. Final personal review and remaining evidence are pending.

## 2026-12-02 · Exercise 4 final readiness and accessibility verification

- **Goal:** Complete the production readiness documentation, improve UI accessibility, and pass all 34 Exercise 4 structural checks.
- **Delegated:** CSS design token refactoring, accessibility improvements, documentation drafts, diagnostic commands, and final verification guidance.
- **Checkpoints:**
  - Updated SPEC.md with the screen rendering architecture.
  - Completed READINESS.md with all nine required sections.
  - Updated the UI checklist to 17/17 checked items.
  - Verified text contrast using Chrome DevTools.
  - Verified interactive element dimensions using getBoundingClientRect().
  - Added CSS design tokens for typography and spacing.
  - Added visible keyboard focus styles.
  - Configured the public HTTPS URL in course.json.
  - Verified that the production health endpoint returns HTTP 200.
  - Passed all 34 Exercise 4 structural checks.
- **Went wrong:** The initial structural check reported that .env was committed. Inspection showed that the checker tests local file existence rather than Git tracking. Git confirmed that only .env.example was tracked.
- **Changed by hand:** Updated CSS, documentation, UI checklist entries, and evidence files. Temporarily moved the local .env file outside the repository during the structural check and restored it afterward.
- **Deployment claim review:** The final structural check confirms the existing live deployment, but does not prove that the latest local CSS changes have been deployed. The final GitHub CI run and Render deployment still require verification.
- **Result:** 34/34 structural checks passed. The local .env file was restored and remains ignored by Git.
- **Remaining work:** Final staged diff review, usage documentation review, commit, push, CI verification, and production smoke testing.

## 2026-12-02 · Final regression and coverage verification

- **Goal:** Verify the complete application before the final Exercise 4 commit and deployment.
- **Delegated:** Test environment diagnostics and final verification guidance.
- **Checkpoints:**
  - Automated tests: 405 passed, 0 failed, 0 skipped.
  - Application line coverage: 94.12%.
  - Application branch coverage: 92.51%.
  - Application function coverage: 95.75%.
  - Service layer coverage: 100% lines, branches and functions.
  - Exercise 2: 32/32 checks passed.
  - Exercise 3: 18/18 checks passed.
  - Exercise 4: 34/34 checks passed in the previous structural verification.
  - MCP protocol: 12/12 checks passed.
  - Git diff check: no whitespace errors.
- **Went wrong:** PostgreSQL tests initially failed because TEST_DATABASE_URL was missing from the terminal environment.
- **Changed by hand:** Restored the isolated PostgreSQL test environment and reran the automated tests and coverage checks without modifying production database credentials.
- **Result:** All final local automated checks passed.
- **Remaining work:** Review staged changes, commit, push, verify GitHub Actions and confirm the latest Render deployment.
## 2026-12-12 · Requirement 28: Acceptance criteria traceability

- Goal: Improve traceability between all 30 acceptance criteria and automated tests.
- Delegated: Review test files, identify coverage gaps, suggest additional assertions and update traceability documentation.
- Checkpoints:
  - Preserved all original acceptance criteria.
  - Corrected the incorrect AC-16 identifier to AC-18.
  - Improved REC-08 and REC-14 assertions.
  - Added PostgreSQL concurrent HTTP registration test for AC-30.
  - Added PostgreSQL nonexistent-record regression test for AC-27.
  - Linked PostgreSQL test titles to acceptance criteria.
  - Verified 407/407 automated tests.
  - Verified 100% service line, branch and function coverage.
  - Verified 94.12% application line coverage.
  - Verified 92.50% application branch coverage.
  - Verified 95.75% application function coverage.
  - Exercise 2: 32/32 checks passed.
  - Exercise 3: 18/18 checks passed.
  - MCP checker: 12/12 checks passed.
- Went wrong: The initial AC-27 test reused a member session that had already been destroyed by the logout test. This caused HTTP 401 instead of HTTP 201 when running the complete suite.
- Changed by hand: Created independent authenticated sessions inside AC-27, reran the HTTP suite, full regression suite and coverage checks.
- Result: All automated tests and coverage gates passed. No production business logic, original acceptance criteria or coverage thresholds were changed.
- Limitations: API and service tests do not replace browser-level verification. Separate MCP authentication and OAuth compliance requirements remain subject to review.

## 2026-12-12 · Requirement 29: Code coverage verification

- Goal: Verify compliance with the minimum code coverage requirement.
- Delegated: Review coverage commands, thresholds and CI configuration.
- Checkpoints:
  - Verified the unified npm run coverage command.
  - Application line coverage: 94.12%.
  - Application branch coverage: 92.50%.
  - Application function coverage: 95.75%.
  - PostgreSQL service line coverage: 100%.
  - PostgreSQL service branch coverage: 100%.
  - PostgreSQL service function coverage: 100%.
  - Automated tests: 407/407 passed.
  - Coverage exit code: 0.
  - Verified coverage gates in GitHub Actions.
- Went wrong: No failures were observed during this verification.
- Changed by hand: Saved coverage evidence and updated SPEC.md.
- Evidence: docs/evidence/requirement29-coverage.txt.
- Limitations: Coverage measures server-side source code under src/. Browser JavaScript and all MCP files are not included in this measurement.
- Result: The minimum application line coverage threshold of 80% was exceeded. No production code or coverage thresholds were changed.

## 2026-12-12 · Requirement 6: Repository secret audit

- Goal: Verify that the repository does not expose production secrets.
- Delegated: Review Git history, configuration and secret scanning results.
- Checkpoints:
  - Verified that .env is ignored and not tracked.
  - Inspected available Git history.
  - Checked private keys and database files.
  - Classified PostgreSQL URLs as local test or placeholder URLs.
  - Ran Gitleaks v8.24.2 against Git history.
  - Ran Gitleaks against the current repository snapshot.
  - Reviewed the test-only SESSION_SECRET finding.
  - Verified GitHub Secret Scanning: zero alerts.
  - Verified eight empty sensitive environment variables.
  - Verified six additional .gitignore rules.
- Went wrong: Gitleaks flagged a test fixture as a potential secret.
- Changed by hand: Updated .gitignore, SPEC.md and audit evidence.
- Evidence: docs/evidence/requirement6-security-audit.txt.
- Limitations: Automated scanning cannot prove absolute absence of secrets.
- Result: No confirmed production secrets were identified within the audit scope.
- No Git history was rewritten and no scanner rules were disabled.

## 2026-12-12 · Requirement 9: Unified authentication

- Goal: Ensure that local and Google authentication
  resolve to the same internal user account.

- Delegated: Review OAuth implementation, identify
  missing email validation and propose regression tests.

- Checkpoints:
  - Baseline: 407 passing tests.
  - Added regression tests for mismatching and
    unverified Google email addresses.
  - Confirmed RED results before implementing fixes.
  - Added verified email and normalized email checks.
  - Added email validation during Google login.
  - Verified existing account consistency in Neon.
  - Verified both authentication methods manually.
  - Confirmed identical internal user ID and role.
  - Preserved the existing event registration.
  - Final result: 414 passing tests.
  - Service coverage: 100%.
  - Application line coverage: 93.90%.

- Went wrong:
  The original implementation allowed linking
  accounts with different email addresses.
  Google login also accepted an existing linked
  identity without checking the current email match.

- Changed by hand:
  Updated OAuth repository, service, HTTP error
  handling and regression tests.
  Corrected the existing production account after
  verifying ownership and checking for conflicts.
  Recorded manual and automated verification evidence.

- Remaining verification:
  Repeat both authentication methods after deploying
  the updated application to production.

## 2026-12-12 · Requirement 19 – Shared HTTP and MCP services

- Goal:
  Ensure that HTTP routes and MCP tools use the same
  service functions and business visibility rules.

- Delegated:
  ChatGPT assisted with architecture analysis,
  regression test design, implementation instructions
  and verification commands.

- Checkpoints:
  RED phase: six expected failing regression tests.
  RED commit: 56b3cde.
  GREEN phase: eight passing regression tests.
  PostgreSQL tests: 203/203 passed.
  SQLite tests: 219/219 passed.
  Total automated tests: 422/422 passed.
  Service coverage: 100% lines, branches and functions.
  Application coverage: 94.00% lines, 92.74% branches
  and 95.85% functions.
  MCP checker: 12/12 passed.
  Exercise 2 checker: 32/32 passed.
  Exercise 3 checker: 18/18 passed.

- Went wrong:
  The first GREEN implementation passed all six
  regression tests, but service line coverage dropped
  to 99.37% and branch coverage dropped to 99.07%.
  Mocked service calls did not execute all successful
  paths in the real service implementation.
  Two additional integration tests restored full
  service coverage without lowering the thresholds.
  Trailing whitespace in evidence files was removed.

- Changed by hand:
  Executed the implementation commands in Codespaces,
  added shared event service functions and HTTP routes,
  updated MCP handlers, added integration tests,
  ran the full regression suite and saved evidence.

## 2026-12-12 · Requirement 20 session authentication

- Goal: Replace static MCP credentials with ordinary
  authenticated HTTP sessions and prevent administrator
  access.
- Delegated: Architecture guidance, regression test design,
  security review and implementation instructions.
- Checkpoints: PostgreSQL session migrations, shared session
  store, signed token verification, hashed session identifiers,
  role validation, logout revocation, OAuth integration,
  database outage handling and session cleanup.
- Went wrong: The initial session implementation allowed
  a stale write to restore a revoked session. A regression
  test reproduced the problem.
- Changed by hand: Added revocation markers, conditional
  session updates, hashed identifiers, cleanup scheduling,
  integration tests and MCP configuration updates.
- Verification: 447/447 application tests passed, including
  219 SQLite tests and 228 PostgreSQL tests.
- Limitations: Google OAuth integration uses a mocked
  provider response. Production verification is pending.

## 2026-12-12 · Requirement 20 production verification

- Goal: Verify the deployed session authentication system.
- Delegated: Production verification instructions.
- Checkpoints: GitHub CI #40 passed, commit 4933c84
  deployed successfully to Render.
- Went wrong: No failures reported during final verification.
- Changed by hand: Verified production health, database
  migrations, local authentication, Google OAuth,
  session persistence and logout revocation.
- Result: Requirement 20 completed.
- Limitation: MCP session authentication was verified
  through local integration tests, not by exposing
  production credentials to an external agent.

## 2026-12-12 · Exercise 5 self-adversarial review

- Goal: Perform a self-review and satisfy Exercise 5 structural checks.
- Delegated: Static review, documentation consistency analysis and regression test preparation.
- Checkpoints: Ten findings recorded in REVIEW.md. RED commit 2627bb6 produced two expected failing documentation tests and a failed CI run.
- Went wrong: AGENTS.md and SPEC.md contained outdated MCP and OAuth descriptions. The RED evidence also contained trailing whitespace.
- Changed by hand: Updated documentation, preserved RED evidence, removed trailing whitespace and prepared the GREEN verification.
- Limitations: This was a self-review using one assistant, not a partner review or two independent agent reviews. The regression tests address documentation consistency rather than a runtime defect.
