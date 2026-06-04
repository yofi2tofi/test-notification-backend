# test-notification-backend

Сервис управления настройками уведомлений пользователей. Позволяет хранить, обновлять и оценивать разрешения на отправку уведомлений по различным каналам (email, sms, push) с учётом тихих часов, глобальных политик и пользовательских предпочтений.

**Стек:** TypeScript, Fastify, PostgreSQL, Prisma, Zod, Vitest

## Архитектура

```
src/
├── domain/            # Типы, интерфейсы репозиториев и правил
├── application/       # Сервисы и движок правил оценки
│   └── rules/         # Стратегии оценки (QuietHours, GlobalPolicy, UserPreference)
├── infrastructure/     # HTTP, БД, валидация, конфигурация
│   ├── db/            # Prisma client, seed
│   ├── http/          # Fastify сервер, маршруты
│   ├── repositories/  # Реализации репозиториев (Prisma)
│   └── validators/    # Zod-схемы валидации запросов
└── shared/            # Общие утилиты (ошибки)
```

**Clean Architecture:** Domain → Application → Infrastructure. Домен не зависит от внешних библиотек. Инфраструктура реализует интерфейсы домена.

**Паттерны:**
- **Repository** — интерфейсы в domain, реализации в infrastructure через Prisma
- **Strategy** — правила оценки реализуют общий интерфейс `IEvaluateRule`, выполняются последовательно

## Запуск

**Предварительные требования:** Node.js 22+, Docker

1. Запустить PostgreSQL:
   ```bash
   docker-compose up -d
   ```

2. Настроить переменные окружения:
   ```bash
   cp .env.example .env
   ```
   Обязательно укажите `DATABASE_URL` (по умолчанию `postgresql://notifications:notifications@localhost:5432/notifications`).

3. Установить зависимости и применить миграции:
   ```bash
   npm install
   npm run db:migrate
   ```

4. Запустить в режиме разработки:
   ```bash
   npm run dev
   ```
   Сервер доступен на `http://localhost:3000`. Проверка состояния: `GET /health`.

Для продакшн-сборки:
```bash
npm run build && npm start
```

## Тесты

```bash
npm test           # Запуск всех тестов
npm run test:watch # Watch-режим
```

**128 тестов** на Vitest: unit-тесты по слоям (domain, application, infrastructure) и 5 интеграционных сценариев (настройки по умолчанию, обновление, тихие часы, глобальные политики, идемпотентность).

## API

| Метод | Путь                         | Описание                            |
|-------|------------------------------|-------------------------------------|
| GET   | `/users/:id/preferences`     | Получить настройки уведомлений      |
| POST  | `/users/:id/preferences`     | Обновить настройки уведомлений      |
| POST  | `/evaluate`                  | Проверить, разрешена ли отправка     |
| GET   | `/health`                   | Проверка состояния сервиса           |

## Что было бы добавлено для продакшена

- Аутентификация и авторизация (JWT / OAuth2)
- Rate limiting на API-эндпоинты
- Мониторинг и алертинг (Prometheus + Grafana)
- Структурированное логирование (pino, JSON-формат)
- CI/CD pipeline (GitHub Actions / GitLab CI)
- Деплой в Kubernetes (Helm chart)
- Резервное копирование и восстановление БД
- SSL/TLS termination
- Health check с проверкой подключения к БД
