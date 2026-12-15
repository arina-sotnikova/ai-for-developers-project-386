# Браузерные тесты с настоящим сервером

**Сверено: 15 декабря 2026 года.** Задача исследования — сравнить подходящие инструменты для сценария, где настоящий браузер загружает React/Vite-интерфейс и обращается к запущенному Fastify API. Это обзор возможностей, не выбор инструмента за студента.

## Контекст проекта

- В `backend/package.json` указан Fastify `^5.12.9`; `backend/src/server.ts` запускает сервер на порту `3000`.
- В `frontend/package.json` указаны React `^19.3.1` и Vite `^8.4.0`. Команда `dev` запускает Vite; текущая конфигурация не задаёт порт, поэтому для браузерного теста его следует явно определить или передавать через настройки Vite.
- У фронтенда уже есть Vitest-тесты (`frontend/src/App.test.tsx`) в среде `jsdom`, а у backend — тест API (`backend/test/app.test.ts`). Это тесты без управления настоящим браузером; Playwright и Cypress в манифестах проекта не указаны.
- `mise.toml` закрепляет Node.js `26.15.0`. GitHub Actions запускает `mise run check` на `ubuntu-latest` (`.github/workflows/ci.yml`). Новому браузерному набору понадобятся отдельные зависимости запуска браузера и отдельный CI-шаг: браузеров сейчас не устанавливают.

Источники проекта: [`backend/package.json`](../../backend/package.json), [`backend/src/server.ts`](../../backend/src/server.ts), [`frontend/package.json`](../../frontend/package.json), [`frontend/vite.config.ts`](../../frontend/vite.config.ts), [`mise.toml`](../../mise.toml), [CI workflow](../../.github/workflows/ci.yml).

## Краткое сравнение

| Критерий | Playwright Test | Cypress E2E |
|---|---|---|
| Актуальная версия на дату исследования | `@playwright/test` 1.66.0 (npm Registry latest); официальный changelog публикует раздел 1.66. | `cypress` 16.5.1. Официальный changelog датирует выпуск 8 декабря 2026 года; версия совпадает с npm Registry latest. |
| Установка браузера | Браузеры, соответствующие версии Playwright, устанавливаются через CLI (`npx playwright install`). На Linux для них могут потребоваться системные библиотеки; CLI поддерживает установку этих зависимостей (`install --with-deps`). | Cypress скачивает собственный бинарник приложения при установке пакета. Для E2E использует обнаруженные браузеры Chrome/Chromium, Edge и Firefox; Electron поставляется вместе с Cypress, но помечен deprecated. WebKit пока experimental. На Linux нужны системные библиотеки или готовый Cypress Docker image. |
| Поддерживаемые платформы | В документации: Node 22/24/26; Windows 11 и Windows Server 2019+, macOS 14+, Debian 12/13, Ubuntu 22.04/24.04/26.04. Поддерживает Chromium, Firefox и WebKit, локально и в CI; доступны headless/headed режимы. | В документации: Node 22/24/26+, Windows 11 (x64), macOS 13.5+, Linux x64/arm64 с указанными версиями Ubuntu/Debian/Fedora. На GitHub-hosted Ubuntu runner можно использовать установленные Chrome/Firefox/Edge. В CI также применимы Docker images. |
| Запуск приложения | Встроенная настройка `webServer` запускает один или несколько процессов, ждёт готовности URL/вывода, умеет переиспользовать локальный сервер. Можно поднять Vite и Fastify в одном тестовом запуске. | E2E тесты посещают уже запущенное приложение. Cypress не рекомендует стартовать сервер из тестовых скриптов; его можно поднять до запуска тестов, например отдельным шагом/обёрткой CI. `baseUrl` позволяет задавать корневой адрес приложения. |
| Действия и проверки | `page.getByRole()`, `getByText()`, `getByLabel()`, клики и ввод; локаторы автоматически ожидают подходящий элемент. `expect(locator).toBeVisible()`, `toHaveText()`, `toHaveURL()` и др. повторяют проверку до успеха или таймаута. Есть HTML report, trace и скриншоты. | `cy.visit()`, `cy.get()`, `cy.contains()`, `.click()`, `.type()`; команды и assertions повторяются до результата или таймаута. Проверки через Chai/Chai-jQuery: `.should('be.visible')`, `.should('have.text', ...)`, `.should('have.length', ...)`. Интерактивный `cypress open`, headless `cypress run`, command log, скриншоты и опциональное видео. |

Версии и требования сверены по [npm Registry: `@playwright/test`](https://registry.npmjs.org/@playwright%2ftest/latest), [npm Registry: Playwright](https://registry.npmjs.org/playwright/latest), [npm Registry: Cypress](https://registry.npmjs.org/cypress/latest), [Playwright Release Notes](https://playwright.dev/docs/release-notes), [Playwright Installation/System requirements](https://playwright.dev/docs/intro#system-requirements), [Cypress Changelog](https://docs.cypress.io/app/references/changelog#16-5-1) и [Cypress Installation/System requirements](https://docs.cypress.io/app/get-started/install-cypress#System-requirements).

## Что потребуется для настоящего клиент-серверного сценария

Сценарий должен открывать URL Vite в браузере, а приложение — отправлять реальные запросы в Fastify, не подменённый моками. Для этого нужны:

1. Тестовая конфигурация с URL frontend и backend, согласованным портом/адресом API и способом, которым frontend обращается к API (например, Vite proxy либо отдельный доступный origin).
2. Запуск обоих серверов до навигации браузера и проверка их готовности. В Playwright это поддерживается `webServer` массивом конфигураций с отдельным `command`/`url` для каждого сервера. В Cypress серверы нужно поднять внешней командой/CI orchestration до `cypress run`; документация отдельно предостерегает от запуска сервера из Cypress test scripts.
3. Изоляция данных/состояния backend, если тест меняет данные; очистка между тестами должна быть безопасной и не затрагивать рабочую базу. Для сценария, который только загружает страницу и проверяет навигацию, подготовка данных может не понадобиться.
4. Явное включение браузерных тестов в CI: установка npm-зависимостей, установка браузера и системных библиотек или выбор готового образа/установленного браузера, запуск обоих приложений, выполнение headless набора и публикация диагностик.

Встроенный Playwright-пример для нескольких серверов показывает этот паттерн напрямую. Cypress описывает локальный сервер как prerequisite для `cy.visit()` и на GitHub Actions предлагает связку `build` + `start` в официальном action. Ни одна из этих интеграций не требует особой поддержки со стороны Fastify, React или Vite: тест управляет браузером поверх URL приложения, а readiness/порты/адрес API должны быть согласованы проектной конфигурацией.

## Практические различия

### Playwright

- Удобен, когда требуется встроенное управление несколькими серверами в тестовом runner, изолированные browser contexts, выбор проекта/браузера и браузеры Chromium/Firefox/WebKit из одной конфигурации.
- На локальном компьютере тест можно запускать headless или с окном; UI mode, HTML report и trace viewer помогают разбирать сбои.
- Поддерживает стабильные локаторы по доступному имени и web-first assertions с авто-повтором. Для сценария можно проверить, что элемент с ролью `link`/`button` доступен, перейти по действию и дождаться URL или текста результата.
- Цена запуска: скачивание совместимых с закреплённой версией browser binaries; на Linux также нужно обеспечить нативные зависимости. Playwright рекомендует не кэшировать браузеры в CI по умолчанию, так как восстановление кэша сопоставимо по времени с загрузкой, а системные зависимости всё равно нужны.

### Cypress

- Предлагает интерактивный runner для локальной разработки с command log/time-travel и простой командной моделью `cy.*`; `cypress run` подходит для headless CI.
- Может тестировать UI в Chrome/Edge/Firefox и Chromium-основанном Electron. Для WebKit документация указывает experimental status; Electron deprecated как тестовый браузер, поэтому его нельзя молча считать долгосрочным выбором по умолчанию.
- Проверки DOM и команд имеют retryability. Для пользовательского потока подходят `cy.contains()`/`cy.get()` плюс `.should(...)`; базовый URL конфигурируется в `e2e.baseUrl`.
- Для CI есть официальный GitHub Action, умеющий установить зависимости, выполнить `build`, запустить `start` и Cypress. Можно использовать уже установленные на hosted runner браузеры или Cypress Docker images; Cloud не обязателен для обычного последовательного запуска, но некоторые возможности параллелизации привязаны к Cypress Cloud.
- Установка требует npm-пакета и Cypress application binary; npm 12 по документации блокирует postinstall scripts по умолчанию, поэтому при переходе на такую версию npm нужно разрешить установочный скрипт или явно выполнить `cypress install`. Это актуальная особенность установки, не блокер для текущей конфигурации до выбора пакета.

## Возможные критерии выбора студентом

- Нужно ли гонять проверки в нескольких движках, особенно WebKit/Safari-подобном окружении? Playwright предоставляет WebKit как штатный браузерный проект; Cypress на дату исследования обозначает WebKit как experimental.
- Важно ли, чтобы runner сам управлял запуском нескольких локальных сервисов? У Playwright это встроенная опция. В Cypress потребуется отдельное управление сервером и готовностью, зато официальный GitHub Action умеет принимать команды `build`/`start`.
- Что важнее для локальной отладки: Playwright UI Mode/trace или интерактивный Cypress App/command log?
- Допустимы ли отдельные браузерные бинарники/системные зависимости в CI, время их установки и увеличение объёма зависимостей?
- Останутся ли быстрые Vitest + jsdom тесты в `mise run check`, а браузерный E2E набор будет отдельным шагом, или браузерные проверки должны блокировать ту же проверку?

Исследование не включает запуск/установку кандидатов, бенчмарки проекта, проверку конкретных Vite/Fastify scripts в реальном браузере или выбор итогового инструмента. Установка пакетов в репозитории не выполнялась.

## Первичные источники

### Playwright

- [Installation: возможности, запуск и отчёты](https://playwright.dev/docs/intro)
- [System requirements](https://playwright.dev/docs/intro#system-requirements)
- [Browsers: браузеры, бинарники и системные зависимости](https://playwright.dev/docs/browsers)
- [Web server: один или несколько запускаемых сервисов](https://playwright.dev/docs/test-webserver)
- [Continuous Integration](https://playwright.dev/docs/ci)
- [Locators](https://playwright.dev/docs/locators)
- [Assertions и авто-повтор web assertions](https://playwright.dev/docs/test-assertions)
- [Release notes](https://playwright.dev/docs/release-notes)
- [npm Registry metadata for `@playwright/test`](https://registry.npmjs.org/@playwright%2ftest/latest)
- [npm Registry metadata](https://registry.npmjs.org/playwright/latest)

### Cypress

- [Install Cypress: системные требования, браузеры и Linux prerequisites](https://docs.cypress.io/app/get-started/install-cypress)
- [Testing Your App: локальный сервер и `baseUrl`](https://docs.cypress.io/app/end-to-end-testing/testing-your-app)
- [GitHub Actions integration](https://docs.cypress.io/app/continuous-integration/github-actions)
- [Configuration](https://docs.cypress.io/app/references/configuration)
- [Assertions](https://docs.cypress.io/app/references/assertions)
- [Command Line: `cypress run` и браузеры](https://docs.cypress.io/app/references/command-line)
- [Changelog: Cypress 16.5.1](https://docs.cypress.io/app/references/changelog#16-5-1)
- [npm Registry metadata](https://registry.npmjs.org/cypress/latest)

### Тикет

- [Исследовательский тикет #6](https://github.com/arina-sotnikova/ai-for-developers-project-386/issues/6)
