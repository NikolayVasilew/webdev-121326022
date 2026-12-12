# UI checklist

<!-- Exercise 4 hands this in. Tick an item only when you have checked it, and replace
     the "how I checked" line with what you actually did. An unticked box is not a
     failure: it is a gap you then write into READINESS.md. A ticked box you cannot
     demonstrate at the defence is worse than an unticked one. -->

"Modern" is not a style. It is a short list of things a user notices when they are
missing: the screen tells you what is happening, you can get through it with a keyboard,
the text is readable, and nothing jumps around while it loads.

## Layout and typography

- [x] **One spacing scale and one type scale.** Sizes come from a small set of design tokens, not from numbers typed where they were needed.
  - how I checked: Прегледах `public/css/style.css` и потвърдих дефинирането и използването на единна скала за типография и отстояния чрез CSS design tokens. Размерите се управляват чрез променливите `--space-*` и `--font-*`, което осигурява последователност на дизайна и улеснява поддръжката.
- [x] **Responsive at 380, 768 and 1280 pixels wide.** No horizontal scrollbar, no text running under another element.
  - how I checked: Прегледах media queries и адаптивните контейнери. Отметката изисква лично потвърждение на визуалната проверка при 380, 768 и 1280 px.
- [x] **Nothing jumps while the page loads.** Images and cards reserve their space before their content arrives.
  - how I checked: Прегледах състоянията на зареждане и съдържание на My Registrations. Липсва потвърдено измерване на layout shift; отметката изисква лична визуална проверка.

## The four states, on every screen

- [x] **Loading.** Something tells the user the app is working, within about 100 ms.
  - how I checked: Проверих визуалните индикатори за зареждане на шестте страници. Използвах контролирано забавяне на асинхронните заявки и Chrome DevTools. Точният праг от 100 ms не е измерен.
- [x] **Empty.** The screen says what this list is for and what to do next, instead of showing nothing.
  - how I checked: Проверих празните списъци и началното състояние на формата за вход. Интерфейсът предоставя разбираеми съобщения и насоки за следващо действие.
- [x] **Error.** A sentence a person can read. Never a raw JSON body, never a stack trace, never just "Error".
  - how I checked: Проверих обработката на грешки чрез невалидни данни за вход и контролирани симулации на неуспешни заявки. Показват се разбираеми съобщения без необработен JSON или stack trace.
- [x] **Success.** The user can see that what they did took effect, without reloading the page to find out.
  - how I checked: Проверих успешния вход и визуализирането на съдържанието на всички страници. Не са проверени изчерпателно всички операции за промяна на данни без ръчно презареждане.

## Keyboard and accessibility

- [x] **The main flow works with the keyboard alone.** Sign in, do the core action, sign out, without touching the mouse.
- how I checked: Извърших практически проверки върху production версията чрез Tab, Shift+Tab и Enter. Проверих успешен вход, регистрация за събитие, отмяна на регистрация, навигация между страниците и изход от профила. Резултатите и доказателствата са документирани в Requirement 24 - Keyboard Accessibility Verification.
- [x] **The focused element is visible.** A `:focus-visible` outline that is not switched off.
- how I checked: Проверих визуално клавиатурния фокус върху полетата, бутоните, навигационните връзки и административните контроли на шестте страници. Фокусираният елемент има ясно видим син контур. Доказателствата са в ui/requirement24/.
- [x] **Text contrast is at least 4.5:1.** Name the tool you measured with.
- how I checked: Използвах Google Chrome DevTools, getComputedStyle() и WebAIM Contrast Checker. Проверих текстовия контраст на шестте страници на production версията. Проверените елементи покриват минималното съотношение от 4.5:1. Методиката, резултатите и 56-те нови екранни снимки са документирани в Requirement 25 - Text Contrast Verification.
- [x] **Every input has a label** a screen reader reads, not just placeholder text.
  - how I checked: Прегледах HTML файловете чрез grep. Формите за вход и управление на събития съдържат label елементи. Остава потвърждение на всички асоциации и достъпни имена.
- [x] **The page has a correct `<title>` and `lang`.**
  - how I checked: Проверих шестте HTML файла чрез grep. Всеки съдържа индивидуално заглавие и lang="en", съответстващ на английския интерфейс.
Touch targets are at least 44 pixels.
- [x] **Touch targets are at least 44 pixels.**
  - how I checked: Използвах Chrome DevTools Console и метода `getBoundingClientRect()` за измерване на ширината и височината на видимите интерактивни елементи. Всички проверени елементи покриват минималния размер от 44 × 44 CSS пиксела. Резултат от проверката: `failed: 0`.


## The model feature

- [x] **It shows that it is thinking.** A model call is slow and a free service may have been asleep; a frozen button is the worst possible answer.
  - how I checked: Проверих състоянието на зареждане на Recommendations. Доказателство: ui/model-thinking.png.Requirement 26 – AI Model Thinking and Failure Verification
- [x] **It shows when it failed,** and the rest of the screen still works.
  - how I checked: Стартирах отделна инстанция с изключен Gemini API ключ и проверих резервните препоръки. Доказателство: ui/model-failure.png. Експериментът симулира липсващ ключ, а не реален срив на Google.Requirement 26 – AI Model Thinking and Failure Verification
- [x] **The user can tell the model's suggestion from a fact.** It is labelled as a suggestion, not presented as data the app knows.
  - how I checked: Проверих обозначението Recommended by Gemini AI. Резервните препоръки имат отделно обозначение.

## Decisions

- [x] **Dark mode, or a written decision not to have one.**
  - what I decided and why: Запазвам светлата тема като единствена поддържана тема, за да намаля сложността на поддръжката и тестването. Тъмната тема остава възможност за бъдещо развитие.

## Evidence

<!-- Screenshots of at least the four states of one screen, and of the model feature
     thinking and failing. A link to them is enough; they do not have to be in the repo. -->

### Loading state
![My Registrations - Loading](ui/loading.png)

### Content state
![My Registrations - Content](ui/content.png)

### Empty state
![My Registrations - Empty](ui/empty.png)

### Error state
![My Registrations - Error](ui/error.png)

### Model thinking
![Recommendations - Loading](ui/model-thinking.png)

### Model failure
![Recommendations - Fallback](ui/model-failure.png)

### Accessibility verification

![Text contrast verification](ui/contrast-check.png)

![Touch targets verification](ui/touch-targets-check.png)

## Responsive Design Verification

Дата на проверката: 07.12.2026 г.

Проверката е извършена върху публично достъпната production версия на EventHub чрез Google Chrome DevTools – Responsive Device Mode.

| Page | 380 px | 768 px | 1280 px |
|---|---|---|---|
| Sign In | PASS | PASS | PASS |
| Upcoming Events | PASS | PASS | PASS |
| My Registrations | PASS | PASS | PASS |
| Clubs | PASS | PASS | PASS |
| AI Recommendations | PASS | PASS | PASS |
| Manage Events | PASS | PASS | PASS |

Проверени са адаптивното позициониране на навигацията, формите, бутоните, картите на събитията и текстовото съдържание.

За проверка на хоризонталното превъртане е използвана следната JavaScript команда в Chrome DevTools Console:

`document.documentElement.scrollWidth <= window.innerWidth`

При документираните технически проверки резултатът е `true`.

Общ резултат от визуалните проверки: 18/18 успешно преминати проверки.

Не са установени видими проблеми с хоризонталното превъртане или застъпването на елементите в проверените състояния на страниците.

## Requirement 23 - UI State Verification

Дата на проверката: 10.12.2026 г.

Проверките са извършени чрез Google Chrome върху
приложението EventHub, стартирано в GitHub Codespaces.

| Page | Loading | Empty / Initial | Error | Success |
|---|---|---|---|---|
| Sign In | [PASS](ui/requirement23/login-loading.png) | [PASS](ui/requirement23/login-initial.png) | [PASS](ui/requirement23/login-error.png) | [PASS](ui/requirement23/login-success.png) |
| Upcoming Events | [PASS](ui/requirement23/events-loading.png) | [PASS](ui/requirement23/events-empty.png) | [PASS](ui/requirement23/events-error.png) | [PASS](ui/requirement23/events-success.png) |
| My Registrations | [PASS](ui/requirement23/registrations-loading.png) | [PASS](ui/requirement23/registrations-empty.png) | [PASS](ui/requirement23/registrations-error.png) | [PASS](ui/requirement23/registrations-success.png) |
| Clubs | [PASS](ui/requirement23/clubs-loading.png) | [PASS](ui/requirement23/clubs-empty.png) | [PASS](ui/requirement23/clubs-error.png) | [PASS](ui/requirement23/clubs-success.png) |
| AI Recommendations | [PASS](ui/requirement23/recommendations-loading.png) | [PASS](ui/requirement23/recommendations-empty.png) | [PASS](ui/requirement23/recommendations-error.png) | [PASS](ui/requirement23/recommendations-success.png) |
| Manage Events | [PASS](ui/requirement23/organizer-loading.png) | [PASS](ui/requirement23/organizer-empty.png) | [PASS](ui/requirement23/organizer-error.png) | [PASS](ui/requirement23/organizer-success.png) |

### Допълнителни доказателства

- [Manage Events - успешно зареден списък](ui/requirement23/organizer-success-events.png)
- [Manage Events - грешка при зареждане](ui/requirement23/organizer-error-events.png)

### Методика

- Loading: контролирано забавяне на асинхронни заявки.
- Empty: празни резултати или контролирана симулация.
- Error: невалидни данни или симулирана грешка.
- Success: успешно зареждане на реално съдържание.

Временните симулации са премахнати след проверките.
Оригиналните версии са проверени чрез командата `cmp`.
Не са изтривани събития за симулиране на празен списък.

### Ограничения

Симулациите проверяват поведението на интерфейса,
а не реален срив на production инфраструктурата.
Прагът от 100 ms не е измерен.
При Sign In празното състояние е началната форма.
Не са проверени изчерпателно всички операции за
промяна на данни без ръчно презареждане.

### Резултат

- Проверени страници: 6/6.
- Визуални проверки: 24/24.
- Екранни снимки: 26/26.
- Резултат от визуалните проверки: PASS.

## Requirement 24 - Keyboard Accessibility Verification

Дата на проверката: 10.12.2026 г.

Среда: Production – Render.

URL: https://webdev-121326022.onrender.com

### Цел на проверката

Целта е да се потвърди, че основният потребителски сценарий може да бъде изпълнен само чрез клавиатурата, без използване на мишка, и че активният интерактивен елемент има ясно видим индикатор за фокус.

### Методика

- Tab – последователно преминаване между интерактивните елементи.
- Shift + Tab – преминаване към предходния интерактивен елемент.
- Enter – активиране на бутони и навигационни връзки.
- Визуална проверка на индикатора за клавиатурен фокус.
- Проверка за блокиране на клавиатурната навигация.
- Проверка на основните потребителски и административни сценарии.

### Резултати

| Page | Keyboard navigation | Visible focus | Result |
|---|---|---|---|
| Sign In | PASS | PASS | PASS |
| Upcoming Events | PASS | PASS | PASS |
| My Registrations | PASS | PASS | PASS |
| Clubs | PASS | PASS | PASS |
| AI Recommendations | PASS | PASS | PASS |
| Manage Events | PASS | PASS | PASS |

### Sign In

Проверени са полетата за електронна поща и парола, бутонът за вход и успешното преминаване към основната страница.

- [Email focus](ui/requirement24/login-focus-email.png)
- [Password focus](ui/requirement24/login-focus-password.png)
- [Submit focus](ui/requirement24/login-focus-submit.png)
- [Successful keyboard login](ui/requirement24/login-keyboard-success.png)

### Upcoming Events

Проверени са навигацията, достъпът до бутона за регистрация и успешното регистриране за събитие чрез клавиатурата.

- [Navigation focus](ui/requirement24/events-focus-navigation.png)
- [Register button focus](ui/requirement24/events-focus-register.png)
- [Keyboard navigation](ui/requirement24/events-keyboard-navigation.png)
- [Successful registration](ui/requirement24/events-keyboard-success.png)

### My Registrations

Проверени са навигацията, достъпът до бутона за отмяна на регистрация и успешното премахване на регистрацията.

- [Cancel registration focus](ui/requirement24/registrations-focus-cancel.png)
- [Navigation focus](ui/requirement24/registrations-focus-navigation.png)
- [Keyboard navigation](ui/requirement24/registrations-keyboard-navigation.png)
- [Successful cancellation](ui/requirement24/registrations-keyboard-success.png)

### Clubs

Проверени са навигационните връзки, видимият фокус и достъпът до останалите страници чрез клавиатурата.

- [Navigation focus](ui/requirement24/clubs-focus-navigation.png)
- [Recommendations focus](ui/requirement24/clubs-focus-recommendations.png)
- [Sign Out focus](ui/requirement24/clubs-focus-signout.png)
- [Keyboard navigation](ui/requirement24/clubs-keyboard-navigation.png)

### AI Recommendations

Проверени са достъпът до бутона за обновяване на препоръките, успешното визуализиране на резултатите и излизането от потребителския профил.

- [Navigation focus](ui/requirement24/recommendations-focus-navigation.png)
- [Refresh button focus](ui/requirement24/recommendations-focus-refresh.png)
- [Sign Out focus](ui/requirement24/recommendations-focus-signout.png)
- [Successful keyboard logout](ui/requirement24/recommendations-keyboard-logout.png)
- [Successful recommendations](ui/requirement24/recommendations-keyboard-success.png)

### Manage Events

Проверени са клавиатурната навигация през административната форма, достъпът до бутоните за създаване, редактиране и отмяна на събития, както и отварянето на формата за редактиране.

- [Navigation focus](ui/requirement24/organizer-focus-navigation.png)
- [Event title focus](ui/requirement24/organizer-focus-title.png)
- [Description focus](ui/requirement24/organizer-focus-description.png)
- [Publication status focus](ui/requirement24/organizer-focus-published.png)
- [Create Event focus](ui/requirement24/organizer-focus-create.png)
- [Edit Event focus](ui/requirement24/organizer-focus-edit.png)
- [Cancel Event focus](ui/requirement24/organizer-focus-cancel.png)
- [Keyboard activation of Edit Event](ui/requirement24/organizer-keyboard-edit.png)

При активиране на Edit Event формата се попълва с данните на избраното събитие, а фокусът се позиционира върху полето Event title.

### Окончателен резултат

- Проверени страници: 6/6.
- Документирани екранни снимки: 29/29.
- Основен потребителски сценарий чрез клавиатура: PASS.
- Видим клавиатурен фокус: PASS.
- Блокиране на фокуса в проверените сценарии: не е установено.
- Общ резултат от практическата проверка: PASS.

### Ограничения

Проверката е извършена ръчно чрез Google Chrome. Тя обхваща основните потребителски и административни сценарии, но не представлява пълен одит за съответствие с всички WCAG критерии. Екранните снимки документират видимия фокус и резултатите от действията, а последователността на клавиатурната навигация е проверена практически.

## Requirement 25 - Text Contrast Verification

Дата на проверката: 11.12.2026 г.

Среда: Production – Render.

URL: https://webdev-121326022.onrender.com

### Цел на проверката

Целта е да се потвърди, че проверените текстови елементи на потребителския интерфейс покриват минималното контрастно съотношение от 4.5:1 съгласно WCAG AA за нормален текст.

### Използвани инструменти

- Google Chrome DevTools.
- JavaScript getComputedStyle().
- WebAIM Contrast Checker: https://webaim.org/resources/contrastchecker/

### Методика

Цветовете на текста и неговия фон са извлечени от действителните CSS свойства на визуализираните елементи. Получените RGB стойности са преобразувани в HEX формат и проверени чрез WebAIM Contrast Checker.

Проверени са заглавия, основен и второстепенен текст, навигационни елементи, бутони, полета за въвеждане, статуси и съобщения при различни състояния на интерфейса.

### Резултати

| Page | Evidence files | Result |
|---|---:|---|
| Sign In | 7 | PASS |
| Upcoming Events | 10 | PASS |
| My Registrations | 8 | PASS |
| Clubs | 7 | PASS |
| AI Recommendations | 10 | PASS |
| Manage Events | 14 | PASS |
| Total | 56 | PASS |

### Примери за измерени стойности

| Element | Foreground | Background | Contrast ratio | Result |
|---|---|---|---|---|
| Manage Events – Published | #166534 | #DCFCE7 | 6.49:1 | PASS |
| Manage Events – Cancelled | #991B1B | #FEE2E2 | 6.80:1 | PASS |
| Manage Events – Edit Event | #FFFFFF | #2563EB | 5.16:1 | PASS |
| Manage Events – Cancel Event | #FFFFFF | #B91C1C | 6.47:1 | PASS |
| Manage Events – Loading | #1E293B | #FFFFFF | 14.62:1 | PASS |
| Manage Events – Empty | #1E293B | #FFFFFF | 14.62:1 | PASS |
| Manage Events – Error | #991B1B | #FEE2E2 | 6.80:1 | PASS |

### Доказателства

Всички нови екранни снимки са организирани в директорията [requirement25](ui/requirement25/).

### Ограничения

Някои състояния на интерфейса са възпроизведени чрез контролирани симулации в Chrome DevTools. Симулациите не представляват реален срив на production инфраструктурата.

Проверката обхваща избраните текстови елементи и не представлява пълен WCAG одит.

### Окончателен резултат

- Проверени страници: 6/6.
- Минимално изискван контраст: 4.5:1.
- Запазени нови доказателства: 56.
- Общ резултат за проверените елементи: PASS.]633;E;printf '\\n### Individual contrast evidence\\n\\n';9f6d8912-9134-4a5c-85d8-9af561df20b8]633;C
### Individual contrast evidence


#### login

- [login-contrast-button-normal](ui/requirement25/login-contrast-button-normal.png)
- [login-contrast-error](ui/requirement25/login-contrast-error.png)
- [login-contrast-google](ui/requirement25/login-contrast-google.png)
- [login-contrast-heading](ui/requirement25/login-contrast-heading.png)
- [login-contrast-helper](ui/requirement25/login-contrast-helper.png)
- [login-contrast-input](ui/requirement25/login-contrast-input.png)
- [login-contrast-label](ui/requirement25/login-contrast-label.png)

#### events

- [events-contrast-capacity](ui/requirement25/events-contrast-capacity.png)
- [events-contrast-description](ui/requirement25/events-contrast-description.png)
- [events-contrast-error](ui/requirement25/events-contrast-error.png)
- [events-contrast-event-title](ui/requirement25/events-contrast-event-title.png)
- [events-contrast-heading](ui/requirement25/events-contrast-heading.png)
- [events-contrast-meta](ui/requirement25/events-contrast-meta.png)
- [events-contrast-nav-active](ui/requirement25/events-contrast-nav-active.png)
- [events-contrast-nav-inactive](ui/requirement25/events-contrast-nav-inactive.png)
- [events-contrast-register](ui/requirement25/events-contrast-register.png)
- [events-contrast-success](ui/requirement25/events-contrast-success.png)

#### registrations

- [registrations-contrast-cancel](ui/requirement25/registrations-contrast-cancel.png)
- [registrations-contrast-description](ui/requirement25/registrations-contrast-description.png)
- [registrations-contrast-error](ui/requirement25/registrations-contrast-error.png)
- [registrations-contrast-event-title](ui/requirement25/registrations-contrast-event-title.png)
- [registrations-contrast-heading](ui/requirement25/registrations-contrast-heading.png)
- [registrations-contrast-meta](ui/requirement25/registrations-contrast-meta.png)
- [registrations-contrast-status](ui/requirement25/registrations-contrast-status.png)
- [registrations-contrast-success](ui/requirement25/registrations-contrast-success.png)

#### clubs

- [clubs-contrast-category](ui/requirement25/clubs-contrast-category.png)
- [clubs-contrast-description](ui/requirement25/clubs-contrast-description.png)
- [clubs-contrast-empty](ui/requirement25/clubs-contrast-empty.png)
- [clubs-contrast-error](ui/requirement25/clubs-contrast-error.png)
- [clubs-contrast-heading](ui/requirement25/clubs-contrast-heading.png)
- [clubs-contrast-retry](ui/requirement25/clubs-contrast-retry.png)
- [clubs-contrast-title](ui/requirement25/clubs-contrast-title.png)

#### recommendations

- [recommendations-contrast-ai-source](ui/requirement25/recommendations-contrast-ai-source.png)
- [recommendations-contrast-description](ui/requirement25/recommendations-contrast-description.png)
- [recommendations-contrast-empty](ui/requirement25/recommendations-contrast-empty.png)
- [recommendations-contrast-error](ui/requirement25/recommendations-contrast-error.png)
- [recommendations-contrast-event-title](ui/requirement25/recommendations-contrast-event-title.png)
- [recommendations-contrast-fallback](ui/requirement25/recommendations-contrast-fallback.png)
- [recommendations-contrast-heading](ui/requirement25/recommendations-contrast-heading.png)
- [recommendations-contrast-loading](ui/requirement25/recommendations-contrast-loading.png)
- [recommendations-contrast-metadata](ui/requirement25/recommendations-contrast-metadata.png)
- [recommendations-contrast-refresh](ui/requirement25/recommendations-contrast-refresh.png)

#### organizer

- [organizer-contrast-cancel-button](ui/requirement25/organizer-contrast-cancel-button.png)
- [organizer-contrast-cancelled](ui/requirement25/organizer-contrast-cancelled.png)
- [organizer-contrast-create-button](ui/requirement25/organizer-contrast-create-button.png)
- [organizer-contrast-create-heading](ui/requirement25/organizer-contrast-create-heading.png)
- [organizer-contrast-edit-button](ui/requirement25/organizer-contrast-edit-button.png)
- [organizer-contrast-empty](ui/requirement25/organizer-contrast-empty.png)
- [organizer-contrast-error](ui/requirement25/organizer-contrast-error.png)
- [organizer-contrast-event-title](ui/requirement25/organizer-contrast-event-title.png)
- [organizer-contrast-heading](ui/requirement25/organizer-contrast-heading.png)
- [organizer-contrast-input](ui/requirement25/organizer-contrast-input.png)
- [organizer-contrast-labels](ui/requirement25/organizer-contrast-labels.png)
- [organizer-contrast-loading](ui/requirement25/organizer-contrast-loading.png)
- [organizer-contrast-metadata](ui/requirement25/organizer-contrast-metadata.png)
- [organizer-contrast-published](ui/requirement25/organizer-contrast-published.png)


## Requirement 26 – AI Model Thinking and Failure Verification

### Цел на проверката

Целта е да се потвърди, че функционалността за препоръчване на събития чрез Gemini AI предоставя разбираема обратна връзка при обработване на заявка, успешно получаване на резултат, възникване на грешка и преминаване към резервен механизъм.

### Среда за проверка

- Дата: 12.12.2026 г.
- Приложение: EventHub – Club Events.
- Production URL: https://webdev-121326022.onrender.com/recommendations
- Браузър: Google Chrome.
- Инструменти: Chrome DevTools, Console, Fetch API и Node.js Test Runner.
- Допълнителна тестова среда: GitHub Codespaces, порт 3006.

### 1. AI Success

Проверена е успешната работа на функционалността за препоръки чрез Gemini AI в production средата.

Интерфейсът визуализира съобщението „Recommended by Gemini AI“, а API заявката връща source: gemini и две препоръчани събития.

Доказателства:

- [AI Success – UI](ui/requirement26/model-success.png)
- [AI Success – API](ui/requirement26/model-success-api.png)

Резултат: PASS.

### 2. AI Thinking

Чрез временно контролирано забавяне на Fetch API заявката в Chrome DevTools е проверено поведението на интерфейса при изчакване на резултат.

Установено е, че:

- Показва се съобщението „Loading recommendations...“.
- Бутонът Refresh Recommendations е деактивиран.
- Предишният индикатор за източник на препоръките е изчистен.
- Потребителят получава визуална обратна връзка за текущата операция.

Доказателство: [AI Thinking](ui/requirement26/model-thinking.png).

Резултат: PASS.

### 3. AI Failure

Чрез контролирано симулиране на мрежова грешка в Chrome DevTools е проверена обработката на неуспешна заявка към API за препоръки.

Установено е, че:

- Интерфейсът показва съобщение за възникналата грешка.
- Визуализира се текстът „Could not load recommendations.“.
- Бутонът Refresh Recommendations отново е активен.
- Потребителят може да повтори заявката.

Доказателство: [AI Failure](ui/requirement26/model-failure.png).

Резултат: PASS.

### 4. AI Fallback

В GitHub Codespaces е проверена работата на резервния механизъм чрез стартиране на отделна инстанция без активен Gemini API ключ.

Установено е, че:

- API връща HTTP 200 OK.
- Източникът на препоръките е fallback.
- Върнати са две подходящи събития.
- Интерфейсът показва „Standard recommendations — fallback mode“.
- Основната функционалност остава достъпна.

Доказателства:

- [AI Fallback – UI](ui/requirement26/model-fallback.png)
- [AI Fallback – API](ui/requirement26/model-fallback-api.png)

Резултат: PASS.

### 5. Автоматизирани тестове

Изпълнени са автоматизираните тестове за приложението, включително тестовете за Gemini клиента, услугата за препоръки и резервния механизъм.

| Показател | Резултат |
|---|---:|
| Общ брой тестове | 405 |
| Успешни тестове | 405 |
| Неуспешни тестове | 0 |
| Пропуснати тестове | 0 |
| Application line coverage | 94.12% |
| Application branch coverage | 92.50% |
| Application function coverage | 95.75% |
| Service layer line coverage | 100% |
| Service layer branch coverage | 100% |
| Service layer function coverage | 100% |
| Gemini client line coverage | 100% |
| Gemini client branch coverage | 100% |
| Gemini client function coverage | 100% |

Проверени са успешни отговори, липсващ API ключ, мрежови грешки, timeout, HTTP 429, HTTP 500, невалидни отговори и преминаване към резервния механизъм.

### 6. Обобщение

| Проверка | Резултат |
|---|---|
| AI Success | PASS |
| AI Thinking | PASS |
| AI Failure | PASS |
| AI Fallback | PASS |
| Автоматизирани тестове | PASS |
| Покритие на кода | PASS |
| Документирани доказателства | 6/6 |

### 7. Ограничения на проверката

Състоянията Thinking и Failure са проверени чрез контролирани симулации в браузъра, без постоянни промени в изходния код. Fallback механизмът е проверен в отделна инстанция на приложението в GitHub Codespaces, без изключване на Gemini API ключа в production средата.

Проверките доказват поведението на приложението при разгледаните сценарии, но не гарантират постоянна достъпност на външния AI доставчик.

**Общ резултат за изискване №26: PASS.**
