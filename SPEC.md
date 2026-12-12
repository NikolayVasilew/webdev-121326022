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

- Backend: Node.js 22, Express и REST API.
- Основна база данни: PostgreSQL, достъпна чрез библиотеката pg.
- Production база данни: Neon PostgreSQL.
- SQLite и better-sqlite3 се запазват за съвместимост с предишните упражнения и регресионните тестове.
- Frontend: HTML5, CSS3 и vanilla JavaScript.
- Паролите се съхраняват като bcrypt хешове.
- Автентикацията използва express-session и сървърни сесии.
- Production cookies използват HttpOnly, Secure и SameSite=Lax.
- Авторизацията се проверява на сървъра.
- Тайните се конфигурират чрез променливи на средата.
- SQL заявките използват параметризирани стойности.
- Регистрациите не могат да надвишават капацитета на събитието.
- Промените в схемата се реализират чрез номерирани миграции.
- MCP сървърът от упражнение 1 се запазва и разширява.
- Production средата използва Docker и Render.
- GitHub Actions изпълнява автоматизираните проверки.

## The model feature

- Функционалност: AI препоръки за предстоящи студентски събития.
- Доставчик: Google Gemini API.
- Конкретният модел се конфигурира чрез GEMINI_MODEL.
- API ключът се конфигурира чрез GEMINI_API_KEY.
- Gemini е избран заради поддръжката на структурирани JSON отговори и възможността за интеграция чрез REST API.
- Клиент: src/clients/geminiClient.js.
- Бизнес логика: src/services/postgres/recommendationService.js.
- HTTP маршрут: GET /api/recommendations.
- Потребителски екран: /recommendations.

### Входни данни

Към модела се изпращат следните публични полета на допустимите събития:

| Поле | Предназначение |
|---|---|
| id | Идентификатор на събитието |
| title | Заглавие |
| description | Описание |
| date | Дата |
| time | Начален час |
| availablePlaces | Брой свободни места |

Потребителският идентификатор, паролата, имейлът, сесията и историята на регистрациите не се изпращат като отделни полета към модела.

Регистрациите на потребителя се използват локално за филтриране на събитията. Моделът получава само резултата от това филтриране. Описанията на събитията не трябва да съдържат лични данни.

### Изход и валидиране

- Моделът връща JSON обект с масив eventIds.
- Допускат се между един и три уникални идентификатора при непразен списък с допустими събития.
- Идентификаторите трябва да са цели числа от предоставения списък.
- Несъществуващи и дублирани идентификатори се отхвърлят.
- След отговора се проверява повторно наличността на събитията.
- Изключват се минали, отменени, непубликувани и запълнени събития, както и събития с вече съществуваща регистрация на потребителя.

### Обработка на откази

- Timeout на HTTP заявката към Gemini: 5000 ms.
- При липсващ API ключ, липсващ модел, мрежова грешка, HTTP грешка, изчерпана квота или невалиден отговор се използва fallback.
- Fallback връща до три допустими събития, подредени по дата, час и идентификатор.
- При липса на допустими събития се връща празен списък.
- Интерфейсът обозначава източника на препоръките.
- По време на зареждане се показва Loading recommendations... и бутонът за обновяване е деактивиран.
- При грешка потребителят получава съобщение и може да опита отново.
- Автоматизираните тестове използват fake model client и mock HTTP заявки.

Доказателствата за успешно генериране, зареждане, грешка и fallback са документирани в docs/UI.md и docs/ui/requirement26/.

## Auth

- Локален вход: имейл и парола.
- Паролите се проверяват чрез bcryptjs.
- Сесиите се управляват чрез express-session.
- Роли: user и admin.
- Организаторските операции изискват роля admin.
- Правата върху конкретни събития и регистрации се проверяват в бизнес логиката.

### Google OAuth

- Google OAuth 2.0 Authorization Code Flow.
- PKCE с метод S256.
- Проверка на state, nonce, issuer, audience и валидността на ID token.
- Изисква се email_verified=true.
- OAuth заявката има валидност пет минути.
- Заявката за обмен на authorization code има timeout от десет секунди.
- Свързването на Google акаунт изисква активна локална сесия и CSRF проверка.
- Google идентичността се свързва със съществуващ вътрешен потребител.
- Последващият Google вход използва provider subject (sub).
- Двата метода за вход използват един и същ вътрешен потребителски ID и механизъм за сесии.
- Не се извършва автоматично обединяване на акаунти единствено по имейл.
- Сесията се регенерира след успешна автентикация.

### Текущо ограничение

Свързването е изрично и изисква локална автентикация.
Съвпадение между локалния и Google имейла не е потвърдено като задължително условие.

## MCP tools

Основна реализация: mcp-server/server.postgres.js.

MCP сървърът използва JSON-RPC 2.0 и STDIO комуникация.

| Tool | Description |
|---|---|
| list_upcoming_events | Връща публикувани и неотменени студентски събития. |
| get_event_details | Връща подробна информация за видимо студентско събитие. |
| get_available_places | Връща броя на свободните места за избрано видимо събитие. |
| list_clubs | Връща списък с активните студентски клубове. |

Инструментите find_lecture и list_lectures от упражнение 1 са запазени.

### MCP authentication

- Автентикацията се реализира в src/services/postgres/mcpAuthService.js.
- Използва се MCP_SESSION_TOKEN от валидна HTTP сесия на обикновен потребител.
- Токенът се проверява чрез SHA-256 и timingSafeEqual.
- Проверява се дали конфигурираният потребител съществува.
- Проектните инструменти използват service layer.
- Аргументите се валидират преди извикване на услугите.
- MCP инструментите за проекта са само за четене.

### Текущи ограничения

- MCP използва отделен конфигуриран токен, а не стандартната HTTP сесия.
- Настоящата автентикация допуска роли user и admin.
- Част от проверката за видимост на събитията се намира в getVisibleEvent в MCP слоя.
- MCP е предназначен за локална STDIO употреба в доверена среда.
- Тези ограничения не се представят като изпълнение на изискването за обикновена потребителска сесия.

## UI

- Frontend: HTML5, CSS3 и vanilla JavaScript.
- Динамичните данни се зареждат чрез Fetch API.
- Общите стилове са в public/css/style.css.
- Backend: Node.js и Express.
- Database: PostgreSQL чрез pg.
- Authentication: bcryptjs и express-session.
- Configuration: dotenv и променливи на средата.
- Development: GitHub Codespaces.

### Реализирани екрани

| Екран | URL | Файл |
|---|---|---|
| Sign In | /login | public/login.html |
| Upcoming Events | /events | public/events.html |
| My Registrations | /my-registrations | public/my-registrations.html |
| Manage Events | /organizer/events | public/organizer-events.html |
| Clubs | /clubs | public/clubs.html |
| AI Recommendations | /recommendations | public/recommendations.html |

Регистрацията за събития се извършва чрез съответните бутони в интерфейса.

Детайлите на събитията се визуализират в картите на събитията.

### UI verification

- Responsive design при ширини 380, 768 и 1280 пиксела.
- Loading, empty, error и success състояния.
- Навигация чрез клавиатура и видим focus.
- Проверки за WCAG AA контраст на текста.
- Общи CSS стилове и design tokens.
- Състояния на AI функционалността: loading, success, error и fallback.

Методите, резултатите и екранните снимки са документирани в docs/UI.md и docs/ui/.

Част от състоянията са проверени чрез контролирани симулации, а не чрез реални production прекъсвания.

## Architecture
<!-- Exercise 3. One request traced through every layer, naming the file for each one,
     plus one place where your own code does not match this layering. -->
- HTTP entry point: src/server.postgres.js starts the Express application.
- Routing layer: src/routes/events.postgres.js handles event listing and registration HTTP requests.
- Authentication layer: src/middleware/auth.js verifies the user's session and role.
- Business logic layer:  src/services/postgres/eventService.js implements event discovery, registration, cancellation, and capacity rules.
- Data access layer: src/data/postgres/eventRepository.js executes parameterized PostgreSQL (Neon) queries.
- Database schema: src/data/postgres/migrations/ defines users, events, registrations, OAuth accounts, and clubs.
- Views: public/*.html contains the six implemented HTML screens.
- Frontend assets: public/css/ contains styles, while JavaScript embedded in HTML files implements client-side behavior.
One request traced through the layers: GET /api/events → src/server.postgres.js → src/routes/events.postgres.js → src/middleware/auth.js → src/services/postgres/eventService.js → src/data/postgres/eventRepository.js → PostgreSQL (Neon) → JSON response → client-side rendering in public/events.html.
Architecture rule: route handlers delegate business logic to services and database access to repositories.
Known layering violation: the Google OAuth status route in src/routes/googleOAuth.postgres.js accesses the OAuth repository directly instead of using a dedicated service method. A future improvement is to move this operation into the service layer.

### Screen rendering strategy

| Screen | Rendering | Reason | Loading state |
| --- | --- | --- | --- |
| Sign In | Static HTML + JavaScript | Asynchronous authentication | Signing in... / Please wait while we sign you in. |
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
| AC-1 | test/slice1.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-2 | test/slice1.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-3 | test/slice1.test.js | PASS (automated tests) |
| AC-4 | test/slice2_api.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-5 | test/slice2_api.test.js, test/postgres/events.test.js | PASS (automated tests) |
| AC-6 | test/slice2_api.test.js, test/postgres/http.test.js, test/postgres/events.test.js | PASS (automated tests) |
| AC-7 | test/slice2_api.test.js, test/postgres/http.test.js, test/postgres/events.test.js | PASS (automated tests) |
| AC-8 | test/organizer.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-9 | test/organizer.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-10 | test/organizer.test.js | PASS (automated tests) |
| AC-11 | test/organizer.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-12 | test/google_oauth.test.js, test/postgres/google-service.test.js, test/postgres/oauth.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-13 | test/recommendations.test.js, test/recommendations_api.test.js, test/postgres/recommendation-service.test.js | PASS (automated tests) |
| AC-14 | test/recommendations.test.js, test/recommendations_api.test.js, test/postgres/recommendation-service.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-15 | test/mcp.test.js, test/postgres/mcp.test.js | PASS (automated tests) |
| AC-16 | test/slice1.test.js | PASS (automated tests) |
| AC-17 | test/slice1.test.js | PASS (automated tests) |
| AC-18 | test/slice1.test.js, test/database.test.js | PASS (automated tests) |
| AC-19 | test/slice1.test.js | PASS (automated tests) |
| AC-20 | test/slice1.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-21 | test/slice2_service.test.js, test/slice2_api.test.js, test/postgres/events.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-22 | test/slice2_service.test.js, test/slice2_api.test.js, test/postgres/events.test.js | PASS (automated tests) |
| AC-23 | test/slice2_service.test.js, test/slice2_api.test.js, test/postgres/events.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-24 | test/slice2_service.test.js, test/slice2_api.test.js, test/postgres/events.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-25 | test/slice2_service.test.js, test/slice2_api.test.js, test/postgres/events.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-26 | test/slice2_api.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-27 | test/slice2_service.test.js, test/slice2_api.test.js, test/postgres/events.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-28 | test/slice2_api.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-29 | test/slice2_service.test.js, test/slice2_api.test.js, test/postgres/events.test.js, test/postgres/http.test.js | PASS (automated tests) |
| AC-30 | test/slice2_service.test.js, test/postgres/events.test.js, test/postgres/http.test.js | PASS (automated tests) |

### Verification scope

- SQLite тестовете запазват историческата проверка на упражненията.
- PostgreSQL тестовете проверяват актуалната реализация.
- HTTP тестовете проверяват API статуси, сесии и операции.
- Service тестовете проверяват бизнес логиката.
- AC-18 запазва оригиналното изискване за SQLite.
- AC-30 включва конкурентни service и HTTP заявки.
- API тестовете не заместват проверките на браузърния интерфейс.
- AC-15 не доказва самостоятелно съответствие с всички
  изисквания за MCP автентикация.

### Final regression verification — 2026-12-12

- SQLite tests: 219/219 PASS.
- PostgreSQL tests: 188/188 PASS.
- Total automated tests: 407/407 PASS.
- Failed, skipped and cancelled tests: 0.
- Service line, branch and function coverage: 100%.
- Application line coverage: 94.12%.
- Application branch coverage: 92.50%.
- Application function coverage: 95.75%.
- Exercise 2: 32/32 PASS.
- Exercise 3: 18/18 PASS.
- MCP protocol checker: 12/12 PASS.

Статусът PASS обозначава успешно изпълнение на
свързаните автоматизирани тестове. Той не означава,
че всички браузърни сценарии са автоматизирани или
че всички отделни изисквания към MCP и OAuth са
напълно изпълнени.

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

- Updated AC-18 to reference SQLite instead of PostgreSQL because Slice 1 used SQLite with the better-sqlite3 library.
- The specification now reflects the actual database technology used in Slice 1 without changing its functional requirements.

Conclusion

- All five acceptance criteria for Slice 1 were successfully verified through manual testing. The sign-in functionality, session-based authentication, protected events page, database integration, API access control and sign-out functionality work as specified.


## Production and verification

- Live URL: https://webdev-121326022.onrender.com
- Deployment: Docker on Render.
- Database: Neon PostgreSQL.
- Application entry point: src/server.postgres.js.
- Health endpoint: GET /health.
- Database configuration: DATABASE_URL.
- PostgreSQL migrations: src/data/postgres/migrations/.
- CI configuration: .github/workflows/ci.yml.
- Production readiness report: READINESS.md.
- UI verification: docs/UI.md.

### Test commands

| Command | Purpose |
|---|---|
| npm test | SQLite and PostgreSQL regression tests |
| npm run test:sqlite | Legacy SQLite tests |
| npm run test:pg | PostgreSQL tests |
| npm run coverage | Both coverage gates |
| npm run coverage:services | 100% service lines, branches and functions |
| npm run coverage:app | 80% application line coverage threshold |
| npm run --silent mcp | PostgreSQL MCP server |

PostgreSQL tests require an isolated local test database configured through TEST_DATABASE_URL. Production Neon must not be used for destructive tests.

### Historical acceptance criteria

AC-18 and the original Slice 1 results refer to the SQLite implementation from Exercise 2. These historical records are preserved.

PostgreSQL became the primary database during Exercise 4. SQLite remains available for regression testing.

The Traceability table is subject to a separate verification of test titles and acceptance criterion IDs under requirement 28.

## Requirement 29 – Code coverage

Покритието на кода се измерва чрез единна команда:

`npm run coverage`

Командата изпълнява последователно проверките
coverage:services и coverage:app.

Минимални автоматично контролирани прагове:

- Application line coverage: 80%.
- PostgreSQL service line coverage: 100%.
- PostgreSQL service branch coverage: 100%.
- PostgreSQL service function coverage: 100%.

Потвърдени резултати към 12.12.2026 г.:

| Metric | Result |
|---|---:|
| Application lines | 94.12% |
| Application branches | 92.50% |
| Application functions | 95.75% |
| PostgreSQL service lines | 100% |
| PostgreSQL service branches | 100% |
| PostgreSQL service functions | 100% |
| Automated tests | 407/407 |

Проверките се изпълняват и в GitHub Actions.
При непокриване на зададените прагове CI завършва
неуспешно.

Измерването обхваща сървърния код в src/.
То не представлява измерване на покритието на
браузърния JavaScript или на всички MCP файлове.

Доказателство:
[Coverage verification](docs/evidence/requirement29-coverage.txt).

## Requirement 6 – Repository secret audit

На 12.12.2026 г. е извършен одит за наличие на
секретни данни в актуалната версия на репозитория
и неговата достъпна Git история.

Използвани методи:

- Проверка на проследяваните Git файлове.
- Проверка на Git историята.
- Търсене чрез регулярни изрази.
- Специализирано сканиране с Gitleaks v8.24.2.
- Проверка чрез GitHub Secret Scanning.
- Проверка на .env.example.
- Проверка на защитните правила в .gitignore.

Gitleaks открива едно съвпадение в Git историята
и едно в актуалната версия. И двете се отнасят
до тестова стойност на SESSION_SECRET във файла
test/config.test.js.

Съвпадението е класифицирано като false positive
след ръчна проверка.

GitHub Secret Scanning показва 0 отворени и
0 затворени предупреждения.

Всички осем проверени чувствителни променливи
в .env.example са с празни стойности.

В рамките на извършените проверки не са
установени потвърдени реални production секрети.

Добавени са допълнителни правила в .gitignore
за частни ключове, сертификати и отчети от
сканиране за секретни данни.

Доказателство:
[Security audit report](docs/evidence/requirement6-security-audit.txt).

Ограничение: автоматизираното сканиране не
гарантира абсолютна липса на секретни данни.

## Requirement 9 – Unified local and Google authentication

Локалната автентикация и Google OAuth използват
един и същ вътрешен потребителски акаунт и общ
механизъм за управление на потребителските сесии.

Свързването на Google акаунт изисква:

- Автентикиран локален потребител.
- Валидна Google идентичност.
- Потвърден от Google email адрес.
- Съвпадение на локалния и Google email адрес.
- Проверка за съществуващи OAuth връзки.

Email адресите се сравняват след премахване
на излишните интервали и преобразуване
до малки букви.

При вход чрез Google се проверява както
идентификаторът на свързания Google акаунт,
така и съвпадението на email адресите.

При несъвпадение автентикацията се отказва.
Не се създава автоматично втори потребител.

### Implementation

- src/services/postgres/googleOAuthService.js
- src/data/postgres/oauthRepository.js
- src/routes/googleOAuth.postgres.js

### Verification

На 12.12.2026 г. е установено несъответствие
между email адресите на съществуващ локален
и свързан Google акаунт.

Несъответствието е отстранено след потвърждение
на достъпа до двата акаунта и проверка за
конфликт с друг потребител.

Запазени са вътрешният потребителски
идентификатор, ролята, OAuth връзката
и съществуващата регистрация за събитие.

При ръчна проверка двата метода за вход
връщат userId: 1 и role: user.

Автоматизираните тестове са 414/414 успешни.

Покритието на service слоя е 100%,
а покритието на редовете на приложението
е 93.90%.

Доказателствата са налични в docs/evidence/.

## Requirement 19 – Shared HTTP and MCP service layer

Изискване №19 е реализирано чрез използването на общ
service слой от HTTP маршрутите и MCP инструментите.

| MCP инструмент | HTTP маршрут | Service функция |
|---|---|---|
| list_upcoming_events | GET /api/events | eventService.listUpcomingEvents |
| get_event_details | GET /api/events/:id | eventService.getVisibleEventDetails |
| get_available_places | GET /api/events/:id/available-places | eventService.getVisibleAvailablePlaces |
| list_clubs | GET /api/clubs | clubService.listClubs |

Проверката за видимост на събитията се изпълнява
в service слоя, а не в MCP транспортния слой.

Непубликуваните, отменените и несъществуващите
събития не се предоставят чрез новите HTTP маршрути.

HTTP и MCP интерфейсите използват общите бизнес
правила, без да дублират логиката за видимост.

### Verification

- RED: 6 очаквани неуспешни теста.
- GREEN: 8 успешно преминали теста.
- PostgreSQL: 203/203 успешно преминали теста.
- SQLite: 219/219 успешно преминали теста.
- Общо: 422/422 успешно преминали теста.
- Service line coverage: 100%.
- Service branch coverage: 100%.
- Service function coverage: 100%.
- Application line coverage: 94.00%.
- Application branch coverage: 92.74%.
- Application function coverage: 95.85%.
- MCP checker: 12/12.
- Exercise 2 checker: 32/32.
- Exercise 3 checker: 18/18.

### Evidence

- docs/evidence/requirement19-red.txt
- docs/evidence/requirement19-green.txt
- docs/evidence/requirement19-service-coverage.txt
- docs/evidence/requirement19-final-tests.txt
- docs/evidence/requirement19-final-coverage.txt

Изискване №19: PASS при локалните проверки.

## Requirement 20 — MCP session authentication

Актуалната PostgreSQL реализация на MCP използва
съществуващата потребителска HTTP сесия.

HTTP приложението и MCP сървърът използват общо
хранилище на сесиите в PostgreSQL.

Основни характеристики:

- Автентикация чрез подписан потребителски сесиен токен.
- Проверка на HMAC-SHA256 подписа.
- SHA-256 хеширане на сесийните идентификатори в базата.
- Проверка на валидността и срока на сесията.
- Проверка на актуалната потребителска роля.
- Достъп единствено с обикновена потребителска роля.
- Забрана за използване на администраторски сесии.
- Прекратяване на MCP достъпа при Logout.
- Защита от конкурентно възстановяване на прекратени
  сесии чрез временно запазване на маркери за отмяна.
- Отказ на достъп при недостъпна база данни.
- Поддръжка на сесии от локален вход и Google OAuth.
- Автоматично изчистване на изтеклите сесии.

MCP_SESSION_TOKEN се предоставя чрез средата на
доверения локален MCP процес, а не като аргумент
на инструментите.

MCP процесът е доверен сървърен компонент.
Той използва същата база и SESSION_SECRET като
HTTP приложението.

Старите статични MCP credentials не се приемат
от актуалната PostgreSQL реализация.

SQLite реализацията е запазена единствено за
исторически регресионни тестове.

Изискване №20: PASS.

Локалните интеграционни тестове, GitHub CI,
Render deployment и production проверките
на HTTP сесиите са успешни.
