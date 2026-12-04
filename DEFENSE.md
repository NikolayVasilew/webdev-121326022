# Defence notes

<!-- Exercise 5 writes this, before the defence, while the project is fresh.
     These are your own answers, in your own words. The question bank is on the course
     site under Resources → The defence. The committee will not ask whether an agent
     wrote the code; everyone in the room knows it did, and the course required it.
     It will ask whether the system is yours. -->

## What it does

<!-- Two sentences, then the demo. Who uses it, and for what. -->

EventHub (Club Events) е уеб приложение за студенти, които разглеждат клубни събития, записват се при свободни места и отменят собствените си записвания. Организаторите управляват своите събития, а участниците получават препоръки за събития чрез Gemini или резервен алгоритъм.
Демонстрация: https://webdev-121326022.onrender.com — локален вход, списък със събития, записване, My Registrations, отписване, Clubs и Recommendations; след това вход като организатор и управление на събитие. Ще покажа и Google вход със свързан акаунт, без да разкривам идентификационни данни.

## The three files I will open

<!-- Pick them now, not on the day. One should show a rule being enforced,
     one should show a boundary between layers, one is yours to choose. -->

1. `src/services/postgres/eventService.js`, because тук се налагат правилата за капацитет, дублирани записвания, достъпност на събитието и собственост на записването. Ще обясня транзакцията и заключването на реда на събитието с `FOR UPDATE`, които предотвратяват едновременно заемане на последното място.
2. `src/routes/events.postgres.js`, because този файл показва границата между HTTP и бизнес логиката. Маршрутът проверява входните данни и сесията, извиква сервизната функция и преобразува резултата или бизнес грешката в HTTP отговор. SQL операциите са в repository слоя.
3. `src/services/postgres/recommendationService.js`, because тук се определят допустимите събития, обработва се резултатът от модела и се избира резервен вариант при отказ. Ще покажа отделно клиента в `src/services/geminiClient.js` и тестовете с фалшив клиент.

## Decisions I can defend

<!-- One paragraph each: what I chose, what I rejected, and what would change my mind.
     "The agent chose it" is not an answer. -->

- Stack: Използвам Node.js 22, Express, HTML, CSS и vanilla JavaScript с Fetch API. Интерфейсът получава JSON от REST API и визуализира динамичните данни в браузъра. За постоянните данни в production използвам PostgreSQL в Neon чрез библиотеката `pg`. SQLite и `better-sqlite3` са запазени за предишните упражнения и регресионните тестове. Предпочитам този стек пред добавянето на React или ORM заради малкия обхват и възможността да проследя заявката и SQL кода непосредствено. При значително по-сложен интерфейс бих разгледал компонентна библиотека. Production приложението се стартира от `src/server.postgres.js`, пакетира се с `Dockerfile` и се внедрява в Render след CI проверките в `.github/workflows/ci.yml`.
- Where the rules live: Бизнес правилата са в `src/services/postgres/`, а достъпът до данните — в `src/data/postgres/`. Например `eventService.js` проверява капацитета, дублирането и собствеността; `organizerService.js` проверява ролята и собствеността на събитията. Не бих разпределил тези правила между HTML, HTTP и MCP, защото различните входни точки могат да започнат да дават различни резултати. HTTP и MCP трябва да използват общите сервизни функции. Остава да проверя дали всички проверки за видимост в MCP са централизирани. Известно отклонение е OAuth status маршрутът в `src/routes/googleOAuth.postgres.js`, който използва repository директно. Бих изнесъл общо правило в отделна функция, когато повече от един service действително се нуждае от него.
- Authentication and authorization: Локалният вход използва имейл и bcrypt хеш на паролата (`src/services/postgres/authService.js`). Express-session пази идентичността в сървърна сесия, а браузърът получава идентификатор чрез cookie. В production cookie е HttpOnly, Secure и SameSite=Lax. Google входът използва OAuth 2.0, state, PKCE и проверка на идентификационния токен, включително потвърден имейл (`src/services/postgres/googleOAuthService.js`). Свързването е изрично от локално автентикиран потребител и използва същия вътрешен user ID. Не се доверявам на непотвърден имейл, подаден от клиента, нито на скрити бутони като защита. Разграничавам автентикацията (кой е потребителят) от авторизацията (какво има право да прави). При повече инстанции бих заменил локалното хранилище на сесии със споделено и бих добавил ограничаване на опитите за вход.
- The model, and why that one: Използвам Google Gemini Flash чрез конфигурируем `GEMINI_MODEL` и отделен API клиент. Задачата е препоръчване на до три допустими събития, а не генериране на произволно съдържание. Моделът е подходящ за текстова задача с малък структуриран вход. Не изпращам пароли, OAuth токени или имейли; клиентът получава публични характеристики на допустимите събития. Точният payload ще покажа в кода, защото SPEC все още описва и потребителски интереси. Не позволявам моделът да записва потребители или да променя базата. Проверявам предложените идентификатори и наличността на събитията. При липсващ ключ, timeout, невалиден резултат или отказ се използват допустимите събития по дата. Отхвърлям подход, при който приложението спира без AI. Бих сменил доставчика при неприемлива цена, надеждност или качество, като запазя интерфейса на клиента и тестовете.
- What the MCP server exposes, and what it deliberately does not: `mcp-server/server.postgres.js` запазва инструментите `find_lecture` и `list_lectures` от упражнение 1 и предоставя `list_upcoming_events`, `get_event_details`, `get_available_places` и `list_clubs`. Проектните инструменти са за четене, а не за произволни SQL заявки, промени на събития, управление на роли или извличане на пароли. Използвам локален stdio транспорт и конфигуриран потребител с токен, проверяван в `src/services/postgres/mcpAuthService.js`. Този механизъм не е публична многопотребителска MCP автентикация. Преди защитата трябва да потвърдя, че администраторският акаунт е изрично отказан и че инструментите използват същите сервизни правила като HTTP. Не представям това като вече доказано. Бих добавил инструменти за промени само след проверка на идентичността, собствеността и необходимите регресионни тестове.
- The database shape: Production схемата съдържа users, events, registrations, oauth_accounts и clubs. Users и events са свързани много-към-много чрез registrations; уникалната двойка `(user_id, event_id)` не позволява двойно записване. Външните ключове пазят референтната цялост. Организаторът е собственик на събитие чрез `organizer_id`, а OAuth идентичността се свързва с вътрешния потребител. Миграциите са номерирани в `src/data/postgres/migrations/` и се изпълняват чрез `npm run db:migrate`. Избрах PostgreSQL за постоянна база извън контейнера и транзакционна обработка на конкурентни заявки. Не разчитам само на предварително преброяване на местата извън транзакция, защото две заявки могат да видят една и съща свободна позиция. Бих добавил връзка между clubs и events при необходимост от управление на събития по конкретен клуб.

## How I know it works

<!-- Evidence, not claims. Which tests prove which acceptance criteria, what the
     coverage numbers are and what they do not tell you, what you checked by hand. -->

- `npm test` изпълнява SQLite и PostgreSQL тестовете. Последният отчетен в подготовката резултат е 405 преминали теста; ще потвърдя броя с ново изпълнение преди защитата.
- `npm run coverage` изпълнява `coverage:services` и `coverage:app`. В `package.json` са зададени 100% линии, разклонения и функции за PostgreSQL services и минимум 80% линии за `src/**`. Последните отчетени стойности са 100% service coverage и 94.12% application coverage; това са предишни резултати, а не ново измерване. Покритието не доказва само по себе си правилни assertions, пълна сигурност или работещ интерфейс.
- AC-1–AC-3 и AC-16–AC-20: `test/slice1.test.js` проверява локалния вход, защитените страници и списъка със събития.
- AC-4–AC-7 и AC-21–AC-29: `test/slice2_api.test.js`, `test/slice2_service.test.js` и PostgreSQL тестовете в `test/postgres/events.test.js` проверяват записване, дублиране, капацитет, собственост и грешки. AC-30 проверява конкурентни заявки за последното място. При PostgreSQL теста се проверява и броят на записванията след конкуренцията.
- AC-8–AC-11: `test/organizer.test.js` проверява операциите на организаторите и отказа за обикновен член.
- AC-12: `test/google_oauth.test.js` и `test/postgres/oauth.test.js` са доказателства за свързване на идентичности. AC-13–AC-14: `test/recommendations.test.js`, `test/recommendations_api.test.js` и `test/postgres/recommendation-service.test.js` проверяват препоръките и fallback без реална заявка към модела. AC-15: `test/mcp.test.js` и `test/postgres/mcp.test.js` проверяват MCP. Трябва да потвърдя точните AC идентификатори в заглавията на тестовете и да попълня липсващите статуси в SPEC.
- Структурните проверки от упражнения 1–4 са отчетени съответно като 12/12, 32/32, 18/18 и 34/34. Те не заменят функционалните тестове или защитата.
- Git историята показва RED/GREEN експеримента за coverage (`3f7ef05`, `624bf72`), отказа на автоматичен deploy при неуспешен CI (`48252cd`, `ba166f1`) и rollback експеримента (`7c9e4b7`, `628e964`). Commit `f73f067` е финализацията на упражнение 4, а `c0f64a4` поправя форматирането на доказателствата. Последният е текущият HEAD в предоставения Git изход; ще проверя отделно неговия CI и deployment.
- Ръчно проверих production `/health` с HTTP 200 и JSON `{"status":"ok","db":"ok"}`; при симулирана недостъпна база локално получих HTTP 503. Проверих отказ за неавтентикирани заявки (401), забранени операции (403) и невалиден JSON (400). Доказателствата са в `docs/evidence/`.
- В `docs/ui/` са събрани снимки за четирите състояния на My Registrations и работата/отказа на модела. Измереният waterfall в Chrome DevTools за My Registrations е 4 успешни заявки, Finish 374 ms, DOMContentLoaded 289 ms, Load 289 ms, 4.7 kB прехвърлени данни. Това е конкретно измерване, не гаранция за постоянна скорост.
- Преди защитата ще изпълня `npm test`, `npm run coverage`, `node mcp-server/check.mjs -- npm run --silent mcp`, `node checks/ex4.mjs`, с правилно конфигурирана изолирана тестова PostgreSQL база. Ще проверя актуалния CI, production адреса, Google входа и записванията след redeploy. Няма да изпълнявам разрушителни тестове върху Neon production базата.


## What is wrong with it

<!-- List your gaps before the committee does. Ranked by risk, from READINESS.md. -->

Подреждането по риск е работно и трябва да бъде съгласувано с актуалния `READINESS.md` преди защитата.

1. Висок риск — MCP авторизация: трябва да се потвърди отказът за admin и съответствието на токена с изискването за обикновена потребителска сесия. При несъответствие ще поправя механизма и ще добавя тест за отказ.
2. Висок риск — защита на входа: ограничаването на многократни опити за вход и споделеното хранилище на сесии не са доказани. Следваща стъпка е проверка на текущата конфигурация и добавяне на подходящи защити.
3. Среден риск — недостъпна база след успешен старт: health endpoint открива отказа, но трябва да проверя дали всички API маршрути връщат подходящи отговори и дали възстановяването е надеждно.
4. Среден риск — безплатна инфраструктура и Gemini: Render може да заспива, а моделът има квоти. Fallback намалява зависимостта от модела, но не премахва ограниченията на инфраструктурата.
5. Среден риск — интерфейс: четирите състояния са документирани за My Registrations, но трябва да потвърдя всеки екран, включително Login, както и клавиатурния сценарий и трите задължителни ширини. Отметките в UI.md не са самостоятелно доказателство.
6. Среден риск — актуалност на SPEC и проследимост: Constraints и UI още посочват SQLite, списъкът на екраните не съвпада напълно с таблицата за rendering, а AC-12–AC-15 нямат статус в Traceability. Ще синхронизирам документацията с production кода и реалните тестове. Ще проверя и дали описанието на модела съответства на действителния payload.
7. Нисък риск — архитектурно отклонение: OAuth status маршрутът достъпва repository директно. Бих преместил операцията в service и бих запазил API договора чрез тестове.

## The thing in this repository I did not write and cannot explain

<!-- Answer this one honestly, in writing, before the defence. Everybody has one.
     Finding it now means you either learn it or say so plainly on the day, and both
     of those go better than being shown it by somebody else. -->

За лична проверка преди защитата избирам `src/services/postgres/googleOAuthService.js`, особено връзката между state, nonce, PKCE и проверката на ID token. Кодът е разработван с помощта на агент. Трябва да мога да проследя създаването на code verifier и challenge, callback заявката, проверката на токена и свързването с вътрешния user ID. Ще прочета също `src/data/postgres/database.js` и транзакцията в `eventService.js`, за да обясня как се освобождава връзката към базата и защо заключването предотвратява препълване.
