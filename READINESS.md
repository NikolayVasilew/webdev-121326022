# Production Readiness Report – EventHub

Дата на проверките: 2 декември 2026 г. Докладът описва наблюдаваното поведение, а не гаранция за готовност при всякакво натоварване. Непотвърдените резултати са отбелязани отделно.

## 1. Live URL and how to verify it

- Публичен адрес: https://webdev-121326022.onrender.com
- Приложението използва Express, Docker, Render и PostgreSQL (Neon). Production branch: `main`.
- Как проверих (How I checked): отворих публичния сайт и изпълних `curl -i https://webdev-121326022.onrender.com/health`. На 02.12.2026 г. в 15:33:25 UTC получих HTTP 200 и `{"status":"ok","db":"ok"}`. Повторната проверка е записана в `docs/evidence/production-http-checks.txt`.
- За функционална проверка: вход с разрешен тестов акаунт, Upcoming Events, My Registrations, Clubs, Recommendations; с организаторски акаунт – Manage Events. Пароли не се публикуват в този документ.
- Как проверих: проведени браузърни проверки на тези екрани и тест за запазване на регистрация след deploy; в Neon е наблюдавана регистрация 4 за потребител 2 и събитие 5.
- CI и deploy: историята съдържа `48252cd` (експеримент с неуспешен CI), `ba166f1` (възстановяване) и `628e964` (revert на видимата промяна). Как проверих: `git log --oneline`; действителните CI резултати и продължителността на deploy трябва да се сверят в GitHub Actions и Render Events.

## 2. Environment variables

| Име | Предназначение | Източник | Тайна |
| --- | --- | --- | --- |
| `PORT` | HTTP порт | Render / локална конфигурация | Не |
| `NODE_ENV` | Режим на изпълнение | Render / локална конфигурация | Не |
| `SESSION_SECRET` | Подписване на сесийната cookie | Генериран секрет | Да |
| `DATABASE_URL` | PostgreSQL връзка | Neon Connection Details | Да |
| `PUBLIC_BASE_URL` | Публичен адрес | Render URL | Не |
| `GOOGLE_CLIENT_ID` | OAuth клиент | Google Cloud | Не |
| `GOOGLE_CLIENT_SECRET` | OAuth секрет | Google Cloud | Да |
| `GOOGLE_CALLBACK_URL` | OAuth callback | Публичен адрес + `/auth/google/callback` | Не |
| `GEMINI_API_KEY` | Достъп до модела | Google AI Studio | Да |
| `GEMINI_MODEL` | Име на модела | Конфигурация на приложението | Не |
| `MCP_SESSION_TOKEN` | Подписан HTTP сесиен токен | Защитена среда на доверения локален MCP процес | Да |
| `SEED_MEMBER_EMAIL` | Начален member акаунт | Конфигурация за seed | Лични данни при реален адрес |
| `SEED_MEMBER_PASSWORD` | Начална member парола | Защитена конфигурация | Да |
| `SEED_ORGANIZER_EMAIL` | Начален organizer акаунт | Конфигурация за seed | Лични данни при реален адрес |
| `SEED_ORGANIZER_PASSWORD` | Начална organizer парола | Защитена конфигурация | Да |
| `DATABASE_PATH` | Legacy SQLite файл | Локална конфигурация | Не |
| `TEST_DATABASE_URL` | Изолирана тестова PostgreSQL база | Локална тестова среда / CI | Да |

Как проверих: преглед на `.env.example`, `src/config.js` и конфигурацията на приложението; `SESSION_SECRET= npm start` прекратява стартирането с ненулев код и съобщение за липсващ секрет. Проверена е и липсваща `DATABASE_URL`. Локалният `.env` е игнориран от Git. Списъкът трябва да се свери с последната версия на `.env.example` и Render Environment, без копиране на стойности. Seed, MCP и тестовите настройки не са необходими за всяка HTTP production инстанция.

## 3. What happens when things fail

| Отказ | Какво вижда потребителят | Поведение на приложението | Как проверих |
| --- | --- | --- | --- |
| Базата е недостъпна при стартиране | Service temporarily unavailable | `/health` връща 503, API връща 503; повторни опити за инициализация | Изолиран Docker контейнер на порт 3005 с невалидна DB връзка; `docs/evidence/db-failure-http.txt` |
| Невалиден JSON | Invalid JSON | HTTP 400 | `curl -i -X POST "$LIVE_URL/api/login" -H 'Content-Type: application/json' -d '{"email":'` |
| Няма сесия | Unauthorized | HTTP 401 | `curl -i "$LIVE_URL/api/events"` |
| Недостатъчни права | Forbidden | HTTP 403 | Member акаунт и заявки към organizer API в DevTools |
| Непознат endpoint | Not found | HTTP 404 | `curl -i "$LIVE_URL/api/nonexistent"` |
| Блокирана API заявка | Failed to fetch / Failed to load registrations | Показва error state | DevTools Request conditions, блокиране на `/api/my-registrations` |
| Gemini не е наличен | Препоръки от резервния алгоритъм | Fallback без зависимост от успешен AI отговор | Локална проверка на `/api/recommendations` със source `fallback`; production експериментът без ключ остава за потвърждение |
| Непредвидена грешка | Internal server error | Общ HTTP 500 без stack trace в отговора | Автоматизиран тест на error middleware в `test/postgres/health.test.js` |
| Проблемна версия | Предходна версия на интерфейса | Render Rollback | Render Events и експеримент с видима промяна; времето за възстановяване не е измерено |
| Render cold start | Възможно забавяне | Изчакване за стартиране на услугата | Free план; конкретно време не е измерено |

Как проверих: HTTP резултатите от 02.12.2026 г. са в `docs/evidence/production-http-checks.txt` и `docs/evidence/db-failure-http.txt`. Отказът на базата е симулиран при стартиране, не е доказателство за идентично поведение при прекъсване след успешно стартиране.

## 4. Four states of one screen

Екран: My Registrations (`/my-registrations`).

| Състояние | Наблюдаван интерфейс | Как проверих |
| --- | --- | --- |
| Loading | Loading registrations... | Chrome DevTools, Slow 4G, презареждане; API заявките са pending |
| Content | Student Club Social и Project Showcase | Вход с акаунт с регистрации |
| Empty | You have no event registrations. | Вход с акаунт без регистрации |
| Error | Failed to fetch; Failed to load registrations. | Блокиране на `/api/my-registrations` чрез DevTools Request conditions |

Екранните снимки са наблюдавани при проверките, но последната проверка `ls -lh docs/ui` показва празна папка. Оригиналните изображения трябва да бъдат качени в точка 13 и свързани в `docs/UI.md`. След експеримента блокирането и throttling са изключени.

## 5. Request waterfall

| Заявка | HTTP | Продължителност |
| --- | --- | --- |
| `/my-registrations` | 200 | 188 ms |
| `/css/style.css` | 200 | 76 ms |
| `/api/me` | 200 | 92 ms |
| `/api/my-registrations` | 200 | 88 ms |

| Показател | Стойност |
| --- | --- |
| Requests | 4 |
| Finish | 374 ms |
| DOMContentLoaded | 289 ms |
| Load | 289 ms |
| Transferred | 4.7 kB |
| Resources | 12.6 kB |

Как проверих: Chrome DevTools → Network, Disable cache, No throttling, презареждане на публичния екран My Registrations. HTML документът пристига преди извличането на динамичните данни; JavaScript стартира API заявките. Продължителностите не се сумират директно, защото заявките се припокриват. Това е единично измерване, не средна стойност или гаранция за производителност. Резултатите са записани и в `SPEC.md`.

## 6. Security basics checked

| Проверка | Резултат | Как проверих |
| --- | --- | --- |
| HTTPS | Потвърдено | Публичен HTTPS URL и HTTP/2 200 от `/health` |
| Session cookie | HttpOnly, Secure, SameSite=Lax | Chrome DevTools → Application → Cookies, `connect.sid` |
| Неавтентикирани write заявки | 401 | Шест отговора в `docs/evidence/security-unauthenticated.txt` |
| Organizer права | 403 за member | GET/POST/PUT/DELETE към `/api/organizer/events` и съответните ID маршрути чрез DevTools |
| Собственост на регистрация | 403 при чужда регистрация | `DELETE /api/registrations/4` като друг member; съобщение `You cannot cancel another member registration` |
| Състояние в базата | Наблюдавана регистрация 4, user 2, event 5 | Neon SQL: `SELECT id,user_id,event_id FROM registrations WHERE event_id=5 ORDER BY id;` — повторна проверка след отказа не е потвърдена |
| Невалиден JSON | 400 | Невалидно тяло към `/api/login` |
| Секрети в Git | `.env` не е проследен | `git check-ignore -v .env`, `git log --all --oneline -- .env`; исторически PostgreSQL URL кандидати са с host `host`, окончателната класификация на placeholder стойностите остава за локална проверка |
| Google OAuth | Работещ вход/свързване е наблюдавано | Браузърна проверка на Google вход и свързан акаунт; автоматизирани OAuth тестове |

Проверките не представляват пълен security audit. Не са доказани защита от всички CSRF сценарии, устойчивост при brute force или поведение при голямо натоварване.

## 7. Known gaps, ranked by risk

Следните известни ограничения са подредени според риска за сигурността, надеждността, производителността и поддръжката на приложението.

### Висок риск

1. **Ограничаване на опитите за вход.**

   Няма потвърден механизъм за ограничаване на броя опити за вход (rate limiter). При публична услуга това създава риск от многократни опити за отгатване на потребителски пароли.

   - How I checked: Прегледах `src/routes/auth.postgres.js` и `src/server.postgres.js`. Не е провеждан brute-force експеримент.
   - Next step: Въвеждане на ограничение по акаунт и IP адрес и автоматизиран тест за HTTP 429.

2. **Устойчивост на потребителските сесии.**

   Прегледаната конфигурация използва express-session без потвърден постоянен session store. Рестартирането на приложението може да прекрати активните потребителски сесии.

   - How I checked: Прегледах конфигурацията на `session(...)` в `src/server.postgres.js`. Не е проведен тест за запазване на сесиите след рестартиране.
   - Next step: Използване на PostgreSQL или Redis session store и проверка на устойчивостта при рестартиране.

### Среден риск

3. **Отказ на базата данни след стартиране.**

   HTTP 503 е потвърден при неуспешна инициализация на базата данни, но не и за всички маршрути при последващ отказ на вече установената връзка.

   - How I checked: Проведох експеримент с недостъпна база данни. Резултатите са записани в `docs/evidence/db-failure-http.txt`.
   - Next step: Унифицирано обработване на грешките при достъп до базата данни и допълнителни интеграционни тестове.

4. **Ограничения на безплатната инфраструктура и Gemini.**

   Cold start, ограниченията на API квотите и едновременното натоварване могат да повлияят върху производителността и достъпността на приложението.

   - How I checked: Проверих Render Free конфигурацията и резервния механизъм при липсващ Gemini API ключ. Автоматичната проверка `ex4.mjs` отчете изчакване от 13 секунди при събуждане на услугата. Не е проведен тест със 100 едновременни потребители.
   - Next step: Измервания при натоварване, мониторинг на услугата и определяне на бюджет за използването на модела.

### Нисък риск

5. **Отклонение от слоестата архитектура.**

   Маршрутът за проверка на Google OAuth статуса достъпва repository слоя директно, вместо чрез service слоя.

   - How I checked: Прегледах `src/routes/googleOAuth.postgres.js` и архитектурната документация в `SPEC.md`.
   - Next step: Преместване на логиката в service слоя и добавяне на автоматизиран тест.

6. **Допълнителни подобрения на потребителския интерфейс.**

   Не е потвърден отделен индикатор за зареждане при вход в приложението.

   - How I checked: Прегледах HTML файловете, CSS стиловете и наличните доказателства в `docs/ui/`.
   - Next step: Добавяне на визуален индикатор при обработване на заявката за вход и допълнително тестване на потребителското изживяване.

### Отстранени UI ограничения

В рамките на упражнение 4 са реализирани допълнителни подобрения на потребителския интерфейс:

- Въведена е единна скала за типография и отстояния чрез CSS design tokens.
- Подобрен е цветовият контраст на текстовите елементи.
- Добавени са минимални размери от 44 × 44 CSS пиксела за интерактивните елементи.
- Добавени са изрични focus-visible стилове за клавиатурна навигация.
- Подобрено е адаптивното оформление за мобилни устройства.

How I checked: Прегледах `public/css/style.css`, използвах Chrome DevTools Contrast ratio за измерване на цветовия контраст и метода `getBoundingClientRect()` за проверка на размерите на интерактивните елементи. Проверените текстови елементи покриват минималното съотношение от 4.5:1, а проверката на размерите завърши с `failed: 0`.

Допълнителни доказателства:

- `docs/ui/contrast-check.png`
- `docs/ui/touch-targets-check.png`

### Обобщение

UI checklist в `docs/UI.md` съдържа 17 от 17 отбелязани изисквания. Оставащите архитектурни, инфраструктурни и свързани със сигурността ограничения са документирани с конкретни следващи стъпки.

## 8. Model feature

- Функция: препоръчване на до три подходящи предстоящи събития. Кандидатите са публикувани, неотменени, със свободни места и без съществуваща регистрация на текущия потребител.
- Как проверих: преглед на `src/services/postgres/recommendationService.js` и тестовете `test/postgres/recommendation-service.test.js`; браузърът е показал Recommended by Gemini AI.
- Данни към доставчика: публични полета на допустимите събития; не се изпращат име, email, парола или сесийна cookie на потребителя. Моделът връща идентификатори, които приложението валидира и проверява повторно.
- Как проверих: преглед на recommendation service и `src/services/geminiClient.js`; тестове с mock модел.
- При липса на ключ, невалиден отговор или отказ се използва локален алгоритъм. Прегледаният Gemini клиент има timeout 5000 ms.
- Как проверих: локален `/api/recommendations` със source `fallback` и автоматизирани тестове. Реалният production експеримент с изключен ключ и снимките на thinking/failure остават за потвърждение.
- Цена на заявка: не е измерена. Точният модел трябва да се вземе от `GEMINI_MODEL`, без да се разкрива API ключът. Необходимо е да се запишат `usageMetadata.promptTokenCount` и `usageMetadata.candidatesTokenCount` от реален отговор, както и приложимата официална тарифа и дата: https://ai.google.dev/gemini-api/docs/pricing . Формула: (input tokens × input price per million + output tokens × output price per million) / 1 000 000, с отделно отчитане на допълнителни таксувани токени при необходимост.
- Как проверих: няма налично измерване на токените за единична заявка от EventHub; статистиката на Gemini CLI не е заместител. Разделът за цена остава незавършен до измерването.

## 9. MCP

| Инструмент | Предназначение |
| --- | --- |
| `find_lecture` | Намиране на лекция |
| `list_lectures` | Списък на лекциите |
| `list_upcoming_events` | Списък на достъпните събития |
| `get_event_details` | Детайли за достъпно събитие |
| `get_available_places` | Свободни места |
| `list_clubs` | Активни клубове |

Как проверих: `node mcp-server/check.mjs -- npm run --silent mcp` е преминавал 12/12 проверки; PostgreSQL MCP тестовете в `test/postgres/mcp.test.js` са преминавали 12/12. Преди предаване трябва да се повторят на актуалния commit.

MCP използва локален stdio транспорт чрез `npm run mcp`. Проектните инструменти проверяват подписа на `MCP_SESSION_TOKEN`, активната PostgreSQL сесия и актуалната потребителска роля. Инструментите за лекции са отделни от защитените проектни инструменти. Проектните инструменти са за четене, без операции за промяна на записи.

Как проверих: `mcp-server/server.postgres.js`, `src/services/postgres/mcpAuthService.js` и тестовете за липсващ/невалиден токен, несъществуващ потребител, невалидни аргументи и отменено събитие.

Ограничение: MCP е доверен локален процес, който използва общото хранилище на HTTP сесиите. Не предоставя независима автентикация на отдалечени клиенти. MCP не е предназначен за публичен HTTP достъп. Следваща стъпка при отдалечено използване: отделна идентичност, ограничени права и подходящ защитен транспорт.

Как проверих: преглед на stdio транспорта и локалната конфигурация; публичен MCP endpoint не е необходим за текущата реализация.

## Requirement 20 — Session security update

PostgreSQL приложението вече използва постоянно
хранилище на потребителските сесии вместо MemoryStore.

MCP използва същата автентикирана потребителска
сесия като HTTP приложението.

Локално потвърдени резултати:

- SQLite тестове: 219/219.
- PostgreSQL тестове: 228/228.
- Общо: 447/447.
- HTTP интеграционни тестове: 65/65.
- MCP protocol checker: 12/12.
- Тестове за сигурност на изискване 20: 8/8.
- Тестове на session repository: 6/6.

Потвърдени са отказът на администраторски достъп,
отмяната на сесията при Logout, проверката за
изтекла сесия и защитата при конкурентни записи.

Google OAuth интеграционният тест използва симулиран
отговор от доставчика и реална локална PostgreSQL
сесия.

Ограничения:

- MCP работи като доверен локален stdio процес.
- Маркерите за прекратени сесии имат ограничен
  срок на съхранение от поне 48 часа.
- Вече започнали операции не се прекъсват
  автоматично при Logout.
- Периодичният таймер е проверен чрез преглед
  на кода, а операцията за изчистване чрез тестове.
- При първоначалното преминаване от MemoryStore
  потребителите трябва да влязат отново.
- Production проверката е успешно изпълнена.

### Production verification — Requirement 20

- Deployment commit: 4933c84.
- GitHub Actions CI #40: PASS.
- Render deployment: Live.
- Production health endpoint: PASS.
- PostgreSQL migrations 002 and 003: PASS.
- Local authentication: PASS.
- Google OAuth authentication: PASS.
- PostgreSQL session persistence: PASS.
- Session identifier hashing: PASS.
- Logout and session revocation: PASS.

Production HTTP и PostgreSQL проверките са
потвърдени от разработчика.

MCP автентикацията е проверена чрез локални
автоматизирани интеграционни тестове.
