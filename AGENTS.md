# Команды

- Установка: `mise run install`
- Перед первой проверкой один раз: `mise run browser:install` — ставит браузер для браузерного сценария
- Dev-серверы в отдельных терминалах: `mise run dev:backend` и `mise run dev:frontend`
- Все проверки одной командой, включая браузерный сценарий на настоящих серверах: `mise run check`
- Отдельно браузерный сценарий: `mise run test:browser`
- Тесты: `mise run test`
- Линтер: `mise run lint`
- Форматирование: `mise run format`, проверка: `mise run format:check`
- Сборка фронтенда: `mise run build`

# Генерация

- Контракт — `contract/main.tsp` на TypeSpec. После изменения Контракта выполни `mise run generate`.
- Сгенерированные файлы руками не менять — только генерацией: `generated/openapi/@typespec/openapi3/openapi.yaml`, `frontend/src/api/generated/`, `backend/src/generated/`.
- `mise run check` перегенерирует артефакты и завершается ошибкой, если они отличаются от сохранённых в репозитории.

# Проект

- `backend/` — Fastify и TypeScript.
- `frontend/` — React, Vite и Mantine.

# Коммиты

- Коммиты реализации оформлять в формате Conventional Commits.
- В сообщении каждого коммита реализации ссылаться на тикет, который он закрывает, например `feat: запись на свободный слот (#12)`.
- Git-сгенерированные merge-коммиты могут сохранять стандартный заголовок Git и не обязаны соответствовать этим правилам.
