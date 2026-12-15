# Команды

- Установка: `mise run install`
- Dev-серверы в отдельных терминалах: `mise run dev:backend` и `mise run dev:frontend`
- Все проверки: `mise run check`
- Тесты: `mise run test`
- Линтер: `mise run lint`
- Форматирование: `mise run format`, проверка: `mise run format:check`
- Сборка фронтенда: `mise run build`

# Проект

- `backend/` — Fastify и TypeScript.
- `frontend/` — React, Vite и Mantine.

# Коммиты

- Коммиты реализации оформлять в формате Conventional Commits.
- В сообщении каждого коммита реализации ссылаться на тикет, который он закрывает, например `feat: запись на свободный слот (#12)`.
- Git-сгенерированные merge-коммиты могут сохранять стандартный заголовок Git и не обязаны соответствовать этим правилам.
