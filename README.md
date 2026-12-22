# Web-ларёк

Aleksandr Smelov · [Репозиторий на GitHub](https://github.com/MeticulousAlex/bad-server)

## Первый запуск с Docker Compose

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up -d --wait mongo
docker compose exec -T mongo mongoimport --authenticationDatabase admin -u root -p example -d weblarek -c products --jsonArray < .dump/weblarek.products.json
docker compose up -d --build
docker compose exec backend node dist/seed.js
```

Сохраните пароли [учебных аккаунтов](.dump/README.md). Последняя команда покажет их только один раз.

[Каталог](http://localhost/) · [Вход](http://localhost/login/) · [Админка](http://localhost/admin/)

Для повторного запуска используйте `docker compose up -d`.

## Проверки

В папках `frontend` и `backend` выполните `npm ci`, `npm audit`, `npm run lint` и `npm run build`.

В `backend` также доступны `npm test` и `npm run load`. Для них нужна отдельная MongoDB без авторизации на `127.0.0.1:27017`.

## Итоги аудита

- Защита от XSS и CSRF
- Фильтрация NoSQL-запросов
- Безопасные регулярные выражения
- Ограничения загрузки файлов
- Контроль доступа
- Лимиты запросов и кэш
- `npm audit` — 0 уязвимостей
- Сборка и тесты пройдены

https://github.com/MeticulousAlex/bad-server
