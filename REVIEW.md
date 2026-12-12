# Exercise 5 - Adversarial Review

## Review scope

Извършен е самостоятелен критичен преглед на EventHub.
Не е използван партньорски репозиторий.

Reviewed commit: ff52006.

Прегледът обхваща PostgreSQL backend, authentication,
authorization, MCP, Gemini AI, UI и документацията.

Използвани са два тематични прохода от един AI асистент,
а не два независими агента.

## Pass A - Security and architecture

Проверени са автентикацията, авторизацията,
сесиите, MCP, OAuth и repository слоят.

## Pass B - Model and UI

Проверени са Gemini интеграцията, валидирането
на моделните отговори, UI, достъпността
и архитектурните ограничения.

## Findings

| ID | Pass | Finding | Verdict | Evidence |
|---|---|---|---|---|
| R1 | A | Остарели MCP инструкции | confirmed | AGENTS.md:108-110 противоречи на mcpAuthService.js:83-85 |
| R2 | A | Остарели MCP ограничения | confirmed | SPEC.md:151-157 описва предишната реализация |
| R3 | A | Остаряло описание на OAuth | confirmed | SPEC.md:124 противоречи на oauthRepository.js:60-76 |
| R4 | A | MCP допуска администраторски сесии | false positive | mcpAuthService.js:83-85 отказва роли, различни от user |
| R5 | A | Upcoming Events не изключва минали събития | confirmed | eventRepository.js:3-15 няма условие за дата |
| R6 | A | Липсва видимо ограничаване на опитите за вход | confirmed | auth.postgres.js:6-49 и предоставената конфигурация на сървъра |
| R7 | B | Model response приема произволни идентификатори | false positive | recommendationService.js:67-102 валидира идентификаторите |
| R8 | B | Описанията се изпращат към Gemini без проверка за лични данни | confirmed | recommendationService.js:118-125 |
| R9 | B | Потенциален XSS в UI | unsure | Използват се innerHTML и escapeHtml; необходим е браузърен тест |
| R10 | B | OAuth маршрутът използва repository директно | confirmed | googleOAuth.postgres.js и SPEC.md:211 |

## Evidence

Предишните реални RED/GREEN проверки са запазени.

Requirement 19:

- RED commit: 56b3cde.
- GREEN commit: 4d5aa00.
- docs/evidence/requirement19-red.txt
- docs/evidence/requirement19-green.txt

Requirement 20:

- RED commit: 3119afa.
- GREEN commit: 4933c84.
- docs/evidence/requirement20-red.txt
- docs/evidence/requirement20-green.txt
- docs/evidence/requirement20-revocation-red.txt
- docs/evidence/requirement20-revocation-green.txt

Предишните тестове доказват поправки в общия
service слой и MCP сесийната автентикация.

## Precision

Pass A:

- Findings: 6.
- Confirmed: 5.
- False positives: 1.
- Precision: 5/6 = 83.33%.

Pass B:

- Findings: 4.
- Confirmed: 2.
- False positives: 1.
- Unsure: 1.
- Confirmed proportion: 2/4 = 50%.
- Precision among resolved findings: 2/3 = 66.67%.

Оценките са резултат от статичен самостоятелен
преглед, а не независима човешка валидация.

## What no agent found

Не са използвани независими агенти, затова
не може достоверно да се установи какво
никой агент не откри.

Остават непроверени чрез този преглед:

- Реално натоварване на production сървъра.
- Пълна динамична проверка за XSS.
- Поведение при продължителни мрежови прекъсвания.
- Независим penetration test.

## Replies

- R1: Приета констатация. Необходима е актуализация
  на AGENTS.md и регресионна проверка.
- R2: Приета констатация. SPEC.md трябва да отразява
  актуалната MCP сесийна архитектура.
- R3: Приета констатация. OAuth документацията
  трябва да описва задължителното съвпадение на имейлите.
- R4: Отхвърлена с доказателство от mcpAuthService.js.
- R5: Приета. Необходима е отделна проверка на
  времевата семантика на предстоящите събития.
- R6: Приета като production риск.
  Rate limiting остава бъдещо подобрение.
- R7: Отхвърлена с доказателство от валидирането
  в recommendationService.js.
- R8: Приета като риск за поверителността.
  Не е установено реално изтичане на лични данни.
- R9: Непотвърдена. Не се представя като доказана уязвимост.
- R10: Приета като известно архитектурно ограничение.

## Limitations

Този документ представлява самостоятелен преглед,
а не партньорски review.

Не са измисляни резултати от независими агенти.
Статичният анализ не доказва липса на уязвимости.

Автоматичните структурни проверки не заместват
пълното изпълнение на упражнението.

## Resolution of R1, R2 and R3

Остарелите описания в AGENTS.md и SPEC.md са
актуализирани спрямо текущата реализация.

Регресионните тестове проверяват съответствието
на MCP документацията с актуалната архитектура.

- RED commit: 2627bb6.
- RED CI: GitHub Actions #42.
- RED result: 0/2 passed.
- Regression tests: test/exercise5-review.test.js.
- RED evidence: docs/evidence/exercise5-r1-red.txt.
- GREEN evidence: docs/evidence/exercise5-r1-green.txt.

R1, R2 и R3 са адресирани чрез актуализация
на документацията.

Не са променяни бизнес логиката, базата данни,
автентикацията или съществуващите тестове.
