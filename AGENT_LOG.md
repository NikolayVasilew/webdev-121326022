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

### Google OAuth - database and repository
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