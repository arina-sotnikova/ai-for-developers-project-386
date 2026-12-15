# Генерация серверных артефактов из контракта для Fastify 5

**Срез источников: 15 декабря 2026 года.** Это обзор официальной документации и исходников проектов, а не рекомендация выбрать конкретный инструмент. Рассматривается цепочка TypeSpec → OpenAPI → Fastify 5. Экспериментальный `@typespec/http-server-js` исключён из обзора.

## Контракт TypeSpec → OpenAPI

Официальный эмиттер TypeSpec `@typespec/openapi3` преобразует REST-привязки TypeSpec в OpenAPI. В актуальной справке среди вариантов `openapi-versions` указаны `3.0.0`, `3.1.0` и `3.2.0`; значение по умолчанию — `3.0.0`. Эмиттер создаёт документ YAML или JSON. Поэтому рассматриваемые ниже инструменты получают контракт через сгенерированный OpenAPI-документ, а не напрямую из исходников TypeSpec. [Обзор `@typespec/openapi3`](https://typespec.io/docs/emitters/openapi3/reference/), [параметры эмиттера](https://typespec.io/docs/emitters/openapi3/reference/emitter/).

## `@hey-api/openapi-ts`: плагин `fastify`

- Это встроенный плагин генератора Hey API: документация описывает генерацию Fastify v5 route handlers из OpenAPI, а его статус в документации помечен **Beta**. Это не плагин, поддерживаемый командой Fastify: Fastify относит `@hey-api/openapi-ts` к community-экосистеме, которая не поддерживается командой Fastify. [Документация плагина](https://heyapi.dev/docs/openapi/typescript/plugins/fastify), [список экосистемы Fastify](https://fastify.dev/docs/v5.12.x/Guides/Ecosystem/).
- Генерируется прежде всего TypeScript-контракт обработчиков: тип `RouteHandlers` с полями по операциям API, построенный на `RouteHandler` из Fastify. В зависимости от операции поля типизируют `Params`, `Querystring`, `Headers`, `Body` и `Reply`. Например, см. [сгенерированный `fastify.gen.ts` из исходного примера](https://raw.githubusercontent.com/hey-api/hey-api/main/examples/openapi-ts-fastify/src/client/fastify.gen.ts). Если одновременно включить другие плагины, те могут генерировать модели и SDK; собственный Fastify-плагин не реализует бизнес-логику обработчиков.
- Для реальной регистрации маршрутов официальный пример использует `fastify-openapi-glue`: пользовательские обработчики передаются в `glue`. Следовательно, плагин Hey API даёт типизированный слой обработчиков, а маршрутизация по OpenAPI предоставляется отдельной runtime-библиотекой. В конфигурации примера `fastify` используется вместе с `@hey-api/sdk`; тестовый входной файл — OpenAPI 3.1. [Конфигурация примера](https://raw.githubusercontent.com/hey-api/hey-api/main/examples/openapi-ts-fastify/openapi-ts.config.ts), [пример интеграции и версии зависимостей](https://raw.githubusercontent.com/hey-api/hey-api/main/examples/openapi-ts-fastify/package.json).
- Репозиторный пример фиксирует `fastify@5.7.4` и `fastify-openapi-glue@4.8.0`, что подтверждает конкретное сочетание Fastify 5 с генерацией типов. Это не доказывает проверку всех версий OpenAPI или всех конструкций TypeSpec.
- Для самого генератора npm на дату среза публикует `@hey-api/openapi-ts@0.99.0` с требованием Node.js `>=22.18.0`. Это требование к генератору, а не автоматически к приложению, использующему его выход. [Метаданные npm](https://registry.npmjs.org/@hey-api%2fopenapi-ts/latest).

## `fastify-openapi-glue`

- Это community-плагин Fastify. Он принимает OpenAPI v2/v3 как объект или JSON/YAML-файл и на его основе конфигурирует Fastify-маршруты и схемы валидации. Для реализации операций приложение передаёт `serviceHandlers` (обычно методы с именами `operationId`) либо `operationResolver`; методы-заглушки не становятся готовой бизнес-логикой. [README проекта](https://github.com/seriousme/fastify-openapi-glue#readme), [описание `serviceHandlers`](https://github.com/seriousme/fastify-openapi-glue/blob/master/docs/serviceHandlers.md).
- В проекте также есть CLI `openapi-glue`: по спецификации он создаёт проект с Fastify-плагином, заглушкой обработчиков и тестовым каркасом. Документированные варианты — `javascript` и `standaloneJS`; этот генератор проекта не заявлен как генератор TypeScript-сервера с типизированными моделями.
- На дату среза latest npm — `fastify-openapi-glue@4.13.0`, пакет требует Node.js `>=20`. В `devDependencies` текущего `package.json` указаны Fastify `^5.12.8`; это свидетельство тестирования с Fastify 5, но не отдельная декларация диапазона совместимости через `peerDependencies`. У Hey API имеется дополнительный интеграционный пример с Fastify `5.7.4` и glue `4.8.0`. [Метаданные latest npm](https://registry.npmjs.org/fastify-openapi-glue/latest), [исходный `package.json`](https://raw.githubusercontent.com/seriousme/fastify-openapi-glue/master/package.json), [пример Hey API](https://raw.githubusercontent.com/hey-api/hey-api/main/examples/openapi-ts-fastify/package.json).
- Документация перечисляет ограничения соответствия OpenAPI и Fastify: по умолчанию Fastify принимает `application/json` и `text/plain`; cookie-валидация не поддерживается стандартным Fastify; `multipart/form-data` требует отдельного плагина. Для OpenAPI 3.1+ схем с возможностями JSON Schema 2020-12 (например, `unevaluatedProperties`) может понадобиться явно подключить AJV 2020, поскольку обычная конфигурация Fastify использует draft-07. [README, раздел Notes](https://github.com/seriousme/fastify-openapi-glue#notes), [руководство по JSON Schema 2020-12](https://github.com/seriousme/fastify-openapi-glue/blob/master/docs/schema2020.md).
- В README говорится о поддержке OpenAPI v2/v3 в целом, но по просмотренным первичным источникам нельзя подтвердить полную совместимость каждой версии/фичи эмиттера TypeSpec — в частности, полного набора OpenAPI 3.2 — с glue и валидатором. Нужна проверка на целевых контрактах.

## OpenAPI Generator

- OpenAPI Generator принимает OpenAPI-документ, а не исходный TypeSpec; CLI отдельно требует `-i` для входного OpenAPI-документа. [Руководство CLI](https://openapi-generator.tech/docs/usage/).
- В актуальном официальном списке серверных генераторов отдельного Fastify-генератора нет. Ближайший TypeScript-вариант — `typescript-nestjs-server`, помеченный **Beta** и описанный как генератор серверной заглушки NestJS. Встроенный README его шаблонов уточняет, что сейчас поддерживается только Express. Это не готовый backend для Fastify 5. [Список генераторов](https://openapi-generator.tech/docs/generators/), [документация `typescript-nestjs-server`](https://openapi-generator.tech/docs/generators/typescript-nestjs-server), [README шаблонов генератора](https://github.com/OpenAPITools/openapi-generator/blob/master/modules/openapi-generator/src/main/resources/typescript-nestjs-server/README.md).
- Этот NestJS-генератор создаёт импортируемый API-модуль, API-контроллеры/контракты и модели; реализацию операций разработчик добавляет отдельно в сервисах/обработчиках. Параметр `nestVersion` документирован начиная с NestJS 10. Источник шаблонов содержит отдельные шаблоны для API, контроллеров, моделей, модулей и package metadata.
- Документация OpenAPI Generator для генераторов указывает общие категории OAS 2/OAS 3, но просмотренная матрица не снимает вопрос о конкретных несовместимостях OpenAPI 3.1/3.2 с конкретным генератором. В исследовании генерация на пакетах не запускалась, поэтому обработка документа TypeSpec и качество результата не проверялись.

## Сопоставление без выбора за студента

| Вариант | Что появляется из OpenAPI | Связь с Fastify 5 | Существенная оговорка |
|---|---|---|---|
| TypeSpec `@typespec/openapi3` | OpenAPI 3.0/3.1/3.2 документ | Сам по себе не генерирует Fastify-сервер | 3.0.0 — значение по умолчанию; последующий инструмент должен корректно обработать нужную версию и конструкты |
| Hey API `fastify` | TypeScript-типы route handlers; типизацию схем/SDK можно дополнить другими плагинами | Плагин заявляет Fastify 5; runtime-маршрутизация в официальном примере делегирована glue | Beta; реализацию обработчиков пишет разработчик |
| `fastify-openapi-glue` | В runtime создаёт маршруты/валидацию из OpenAPI; CLI может сделать JS-каркас и заглушки обработчиков | Проверяется с Fastify 5 в текущих зависимостях и примере Hey API | Community; ограничения Fastify/AJV и непроверенная полнота OAS 3.2 |
| OpenAPI Generator | Серверные заглушки для поддерживаемых фреймворков; ближайший TypeScript backend — NestJS | Fastify-генератора нет в официальном списке | NestJS-генератор Beta, в шаблонах заявлен Express; не цель Fastify 5 |

## Границы проверки

- Каталог `C:\Program Files\GitHub CLI` отсутствует в `PATH`, поэтому исследователь не смог вызвать `gh` из нового контекста; обзор сделан по теме и ограничениям, переданным в запросе. В основной сессии проверены issue и целевой репозиторий.
- Пакеты в проект не устанавливались, генераторы не запускались, совместимость на TypeSpec-спецификации этого репозитория не проверялась.
- `@typespec/http-server-js` не рассматривался.
- Версии и страницы документации меняются; ссылки ведут на текущие официальные документы/ветки и реестр npm, просмотренные на дату среза.
