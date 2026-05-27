# КонфБридж — Платформа деловых онлайн-конференций

Российский аналог Zoom/Google Meet на основе микросервисной архитектуры.

## Стек

| Компонент | Технологии |
|---|---|
| auth-service | Python 3.12, FastAPI, SQLAlchemy, JWT, bcrypt |
| conference-service | Node.js 20, Express, WebSocket |
| media-service | Node.js 20, mediasoup 3, WebSocket |
| ai-service | Python 3.12, FastAPI, faster-whisper, LLM |
| Frontend | React 18, TypeScript, Vite, mediasoup-client |
| Инфраструктура | PostgreSQL 16, Redis 7, MinIO, coturn, Nginx |

## Быстрый старт

### 1. Клонировать и настроить

```bash
cp .env .env.local   # при необходимости отредактируйте
```

Ключевые переменные в `.env`:
- `ANNOUNCED_IP` — ваш публичный IP (для локальной разработки: `127.0.0.1`)
- `LLM_PROVIDER` — `ollama` (локально) или `gigachat`

### 2. Запустить

```bash
docker compose up --build -d
```

Первый запуск займёт 5–15 минут (сборка образов, загрузка модели Ollama).

### 3. Загрузить модель Ollama (один раз)

```bash
docker compose exec ollama ollama pull mistral
```

### 4. Открыть в браузере

```
http://localhost
```

## Архитектура

```
Браузер
  │
  ├─ HTTP/WS → Nginx :80
  │     ├─ /auth/*   → auth-service:8001
  │     ├─ /api/*    → conference-service:8002
  │     ├─ /media/*  → media-service:8003 (WS)
  │     ├─ /ai/*     → ai-service:8004
  │     └─ /         → frontend:3000
  │
  └─ RTP/RTCP (UDP) → media-service:40000-49999
```

## Сценарий работы

1. Регистрация / вход (`/register`, `/login`)
2. Дашборд — список конференций (`/dashboard`)
3. Создание конференции → автоматически открывается комната
4. Участники вводят URL конференции и присоединяются
5. Видео/аудио через WebRTC (mediasoup SFU)
6. Текстовый чат в реальном времени (WebSocket)
7. Хост завершает конференцию → AI обрабатывает запись
8. Готовый протокол (транскрипт + резюме + задачи) в личном кабинете

## Конфиденциальность

Содержимое комнат (чат, участники, медиа-состояние) хранится **только в Redis** с TTL 72 часа. В PostgreSQL попадают только факт конференции и AI-саммари.

## Переменные окружения

| Переменная | Описание |
|---|---|
| `JWT_SECRET` | Секрет для подписи токенов |
| `ANNOUNCED_IP` | IP-адрес media-service для WebRTC |
| `LLM_PROVIDER` | `ollama` или `gigachat` |
| `GIGACHAT_API_KEY` | Ключ GigaChat (если выбран) |
| `OLLAMA_MODEL` | Модель Ollama (по умолчанию: `mistral`) |
