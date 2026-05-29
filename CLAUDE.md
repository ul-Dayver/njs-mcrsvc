# Donation Service Demo - CLAUDE.md

Это живое руководство по нашему проекту. Пожалуйста, следуйте этим правилам при работе с кодом.

## Цель проекта

Сервис приема донатов для стримеров. Должен включать модули: авторизация-регистрация, прием платежей, чат поддержки с администратором.

## Технологии

- **Язык:** TypeScript (строгий режим)
- **Runtime:** npm
- **Фреймворк:** NestJS с адаптером Fastify + WebSocket (Socket.IO)
- **Базы данных:** PostgreSQL + ORM Prisma
- **Линтинг/форматирование:** ESLint + Prettier

## Структура проекта

```
.
├── prisma/
│   ├── schema.prisma (является **единственным источником достоверной информации** для БД. Ни одно приложение или рабочий процесс не имеет собственного файла `schema.prisma`)
├── src/
│   ├── modules/
│   │   ├── prisma/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── donations/
│   │   └── alerts/
│   ├── app.module.ts
│   └── main.ts
├── test/ (пока не делаем)
├── .env.example
├── .eslintrc.js
├── .prettierrc
├── tsconfig.json
├── package.json
```

## Рабочие процессы разработчиков

Все команды выполняются **для каждого приложения** из собственной директории приложения:

```bash
npm run i                # установка зависимостей
npm run dev              # режим разработки (proto:generate → nest start --watch)
npm run prisma:migrate   # для внесения изменений в структуру
npm run prisma:generate  # пересоздание схемы для Prisma client
```