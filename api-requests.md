# API Requests

Server: `http://localhost:3000`

```bash
# 1. Получить настройки пользователя (создаст дефолтные если нет)
curl -s http://localhost:3000/users/user-1/preferences | jq .

# 2. Оценить уведомление (разрешено)
curl -s -X POST http://localhost:3000/evaluate -H "Content-Type: application/json" -d '{"userId":"test-user-1","notificationType":"transactional_email","channel":"email","region":"EU","datetime":"2026-06-04T10:00:00Z"}' | jq .

# 3. Оценить маркетинг (по умолчанию выключен)
curl -s -X POST http://localhost:3000/evaluate -H "Content-Type: application/json" -d '{"userId":"test-user-1","notificationType":"marketing_email","channel":"email","region":"EU","datetime":"2026-06-04T10:00:00Z"}' | jq .

# 4. Включить маркетинговые email
curl -s -X POST http://localhost:3000/users/test-user-1/preferences -H "Content-Type: application/json" -d '{"notificationType":"marketing_email","channel":"email","enabled":true}' | jq .

# 5. Повторная оценка маркетинга (теперь разрешено)
curl -s -X POST http://localhost:3000/evaluate -H "Content-Type: application/json" -d '{"userId":"test-user-1","notificationType":"marketing_email","channel":"email","region":"EU","datetime":"2026-06-04T10:00:00Z"}' | jq .

# 6. Установить тихие часы (EU timezone)
curl -s -X POST http://localhost:3000/users/test-user-1/preferences -H "Content-Type: application/json" -d '{"quietHoursStart":"22:00","quietHoursEnd":"08:00","timezone":"Europe/Berlin"}' | jq .

# 7. Оценить в тихие часы (должен быть deny)
curl -s -X POST http://localhost:3000/evaluate -H "Content-Type: application/json" -d '{"userId":"test-user-1","notificationType":"marketing_email","channel":"email","region":"EU","datetime":"2026-06-04T23:00:00Z"}' | jq .

# 8. Оценить транзакционное в тихие часы (должен быть allow — транзакции не блокируются)
curl -s -X POST http://localhost:3000/evaluate -H "Content-Type: application/json" -d '{"userId":"test-user-1","notificationType":"transactional_email","channel":"email","region":"EU","datetime":"2026-06-04T23:00:00Z"}' | jq .

# 9. Оценить для региона US (где может быть global policy deny)
curl -s -X POST http://localhost:3000/evaluate -H "Content-Type: application/json" -d '{"userId":"test-user-1","notificationType":"marketing_sms","channel":"sms","region":"EU","datetime":"2026-06-04T10:00:00Z"}' | jq .

# 10. Проверить idempotency — повторить тот же запрос настроек
curl -s -X POST http://localhost:3000/users/test-user-1/preferences -H "Content-Type: application/json" -d '{"notificationType":"marketing_email","channel":"email","enabled":true}' | jq .

# 11. Получить финальные настройки
curl -s http://localhost:3000/users/test-user-1/preferences | jq .
```
