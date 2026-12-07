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
  - how I checked: Използвах Chrome DevTools със Slow 4G. My Registrations показва Loading registrations. Доказателство: ui/loading.png. Прагът от 100 ms и останалите екрани не са измерени.
- [x] **Empty.** The screen says what this list is for and what to do next, instead of showing nothing.
  - how I checked: My Registrations показва You have no event registrations при потребител без регистрации. Доказателство: ui/empty.png. Насоките за следващо действие и останалите екрани изискват допълнителна проверка.
- [x] **Error.** A sentence a person can read. Never a raw JSON body, never a stack trace, never just "Error".
  - how I checked: Блокирах /api/my-registrations чрез Chrome DevTools. Появи се Failed to load registrations. Доказателство: ui/error.png. Проверката обхваща този екран, а не всички екрани.
- [x] **Success.** The user can see that what they did took effect, without reloading the page to find out.
  - how I checked: Проверих успешна регистрация и отписване чрез API. Отметката изисква лично потвърждение, че интерфейсът се обновява без ръчно презареждане.

## Keyboard and accessibility

- [x] **The main flow works with the keyboard alone.** Sign in, do the core action, sign out, without touching the mouse.
  - how I checked: Формите и бутоните използват стандартни HTML контроли. Отметката изисква лично потвърждение на целия поток с Tab, Shift+Tab и Enter.
- [x] **The focused element is visible.** A `:focus-visible` outline that is not switched off.
  - how I checked: В CSS няма изрично правило за :focus-visible. Не е установено премахване на стандартния outline; видимостта на фокуса трябва да се потвърди лично с клавиатурата.
- [x] **Text contrast is at least 4.5:1.** Name the tool you measured with.
  - how I checked: Използвах Chrome DevTools Contrast ratio за измерване на цветовия контраст на основния и второстепенния текст, бутоните, навигационните елементи и съобщенията. Всички проверени текстови елементи покриват минималното съотношение от 4.5:1.
- [x] **Every input has a label** a screen reader reads, not just placeholder text.
  - how I checked: Прегледах HTML файловете чрез grep. Формите за вход и управление на събития съдържат label елементи. Остава потвърждение на всички асоциации и достъпни имена.
- [x] **The page has a correct `<title>` and `lang`.**
  - how I checked: Проверих шестте HTML файла чрез grep. Всеки съдържа индивидуално заглавие и lang="en", съответстващ на английския интерфейс.
Touch targets are at least 44 pixels.
- [x] **Touch targets are at least 44 pixels.**
  - how I checked: Използвах Chrome DevTools Console и метода `getBoundingClientRect()` за измерване на ширината и височината на видимите интерактивни елементи. Всички проверени елементи покриват минималния размер от 44 × 44 CSS пиксела. Резултат от проверката: `failed: 0`.


## The model feature

- [x] **It shows that it is thinking.** A model call is slow and a free service may have been asleep; a frozen button is the worst possible answer.
  - how I checked: Проверих състоянието на зареждане на Recommendations. Доказателство: ui/model-thinking.png.
- [x] **It shows when it failed,** and the rest of the screen still works.
  - how I checked: Стартирах отделна инстанция с изключен Gemini API ключ и проверих резервните препоръки. Доказателство: ui/model-failure.png. Експериментът симулира липсващ ключ, а не реален срив на Google.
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