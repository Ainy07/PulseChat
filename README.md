# PulseChat — Real-Time Messaging & Notification Platform

Full-stack real-time messaging & notification platform built with **React**, **FastAPI**, **MySQL**, **Redis Pub/Sub**, **WebSockets**, **Celery**, and **WebRTC**.

---

## Live Demo & Deployment

- **Frontend (Live App)**: https://pulse-chat-teal-tau.vercel.app
- **Backend API**: https://pulsechat-backend-jxtu.onrender.com
- **API Docs (Swagger)**: https://pulsechat-backend-jxtu.onrender.com/docs
- **Health Check**: https://pulsechat-backend-jxtu.onrender.com/api/v1/health

### Where Each Service Is Deployed

| Component | Platform | Details |
| --- | --- | --- |
| **Frontend (React + Vite)** | **Vercel** | Hosted at `pulse-chat-teal-tau.vercel.app` (root: `app/frontend`) |
| **Backend (FastAPI + WebSockets)** | **Render** | Hosted at `pulsechat-backend-jxtu.onrender.com` (Docker, root: `app/backend`) |
| **Database (MySQL 8.0)** | **Aiven** | Managed cloud MySQL (`aiomysql` async driver) |
| **Cache & Pub/Sub (Redis)** | **Upstash** | Serverless TLS Redis for WebSocket Pub/Sub, presence & Celery broker |

> **Note:** On Render's free tier, the backend may spin down after inactivity, so the very first request can take ~30–50 seconds to wake up.

---

## Features

- **1:1 & Group Chat** — Instant messaging with auto-reconnecting WebSockets
- **Voice & Video Calls** — Peer-to-peer calling using WebRTC
- **24h Stories with Music** — Share disappearing updates with audio
- **Rich Messaging** — Polls, live location, GIF/memes, animated stickers, emoji picker (`@emoji-mart`)
- **Read Receipts & Presence** — Multi-device online status, typing indicators, and read/delivered receipts
- **Attachments & Search** — Upload/share media & files (images, PDFs, audio/video, text) and search messages
- **Notifications & Background Jobs** — Celery workers & Celery Beat for async notifications, attachment processing, and scheduled cleanup
- **Auth & Security** — Argon2 password hashing + JWT access/refresh tokens with automatic Axios refresh interceptor
- **Themes** — Dark & Light theme support
- **Observability** — Structured JSON logging (`structlog`), health/metrics endpoints, and Grafana dashboard

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 5, React Router DOM 6, Axios, Emoji Mart (`@emoji-mart/react`, `@emoji-mart/data`) |
| **Backend** | Python 3.12+, FastAPI, Uvicorn, Pydantic v2, pydantic-settings, python-multipart |
| **Database & ORM** | MySQL 8.0, SQLAlchemy 2.0 (Async), `aiomysql`, Alembic (migrations) |
| **Real-Time & Caching** | WebSockets, Redis 7 (Pub/Sub, presence, caching) |
| **Background Tasks** | Celery 5, Celery Beat, Redis broker & result backend |
| **Security** | Argon2 (`argon2-cffi`), PyJWT (`HS256`), `cryptography`, `email-validator` |
| **Observability** | `structlog`, `/api/v1/health`, `/api/v1/metrics`, Grafana 11.3 |
| **Testing & Tooling** | `pytest`, `pytest-asyncio`, `httpx`, `ruff`, Locust (load testing) |
| **DevOps** | Docker, Docker Compose |

---

## About the Project

**PulseChat** is a full-stack, real-time messaging and notification platform designed to work like a modern chat application (WhatsApp / Slack style). Users can register, log in securely, chat 1:1 or in groups, make voice/video calls, post 24-hour stories with music, share media, and receive instant notifications.

### How It Works

1. **Authentication & Security** — Users sign up and log in using **Argon2** hashed passwords and **JWT** access/refresh tokens. The React frontend automatically refreshes expired tokens using an Axios interceptor, and the app also supports a **PIN lock** screen.
2. **Real-Time Messaging & Presence** — All live events (1:1/group messages, typing indicators, online/offline presence, and read/delivered receipts) flow through **WebSockets** backed by **Redis Pub/Sub**, allowing instant delivery across devices and multiple backend instances.
3. **Rich Chat Features** — Beyond plain text, users can send **voice notes**, **images/PDFs/videos**, **polls**, **live location**, **GIF/memes**, **animated stickers**, **emojis**, and make peer-to-peer **voice/video calls via WebRTC**.
4. **24h Stories & Notifications** — Users can post disappearing 24-hour stories with music. In the background, **Celery Workers** and **Celery Beat** handle notifications, attachment processing, and scheduled cleanup jobs via Redis.
5. **Pages & Dashboards** — The app includes Login/Register, Chat Dashboard, Notifications, Settings (dark/light themes), Profile, Group Creation, and an **Admin Dashboard**.
6. **Monitoring & Logging** — The backend emits structured JSON logs (`structlog`) and exposes `/api/v1/health` and `/api/v1/metrics`, which are visualized in **Grafana**.

---

## How to Run

### Option 1: Run with Docker Compose (Recommended)

1. Go to the project folder:
   ```bash
   cd "Real-Time Notification & Messaging System"
   ```

2. Create the `.env` file from the example:
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*

3. Build and start all services:
   ```bash
   docker compose up --build
   ```

4. Run database migrations (in a new terminal):
   ```bash
   docker compose exec backend alembic upgrade head
   ```

5. Access the services:
   - **Frontend**: http://localhost:3000
   - **Backend API Docs (Swagger)**: http://localhost:8000/docs
   - **Health Check**: http://localhost:8000/api/v1/health
   - **Grafana**: http://localhost:3001
   - **MySQL**: `localhost:3306`
   - **Redis**: `localhost:6380`

---

### Option 2: Run Locally (Without Docker for App)

Make sure **MySQL 8.0** and **Redis 7** are running and configured in `backend/.env`.

#### Backend
```bash
cd "Real-Time Notification & Messaging System/backend"
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# Linux/macOS:
# source .venv/bin/activate

pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

#### Celery Worker & Beat (optional, for background jobs)
```bash
cd "Real-Time Notification & Messaging System/backend"
celery -A app.workers.celery_app worker --loglevel=info -Q notifications,attachments,maintenance,celery
celery -A app.workers.celery_app beat --loglevel=info
```

#### Frontend
```bash
cd "Real-Time Notification & Messaging System/frontend"
npm install
npm run dev
```

---

## Running Tests

```bash
cd "Real-Time Notification & Messaging System/backend"
pytest -v
```

### Linting
```bash
ruff check .
```

### Load Testing (Locust)
```bash
cd "Real-Time Notification & Messaging System/backend"
locust -f locust/locustfile.py
```

---

## Key Environment Variables (`.env.example`)

| Variable | Description |
| --- | --- |
| `APP_NAME`, `APP_ENV`, `DEBUG` | Application settings |
| `API_V1_PREFIX` | API prefix (default: `/api/v1`) |
| `DATABASE_URL` | Async MySQL connection URL (`mysql+aiomysql://...`) |
| `REDIS_URL` | Redis connection URL |
| `JWT_SECRET_KEY`, `JWT_ALGORITHM` | JWT signing config (`HS256`) |
| `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS` | Token expiry settings |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Redis URLs for Celery |
| `UPLOAD_DIR`, `MAX_UPLOAD_SIZE_BYTES` | Attachment upload directory & size limit (10 MB default) |

---

## Database Backup & Restore (MySQL)

- **Backup**:
  ```bash
  docker compose exec mysql mysqldump -u pulsechat -ppulsechat_dev_password pulsechat > backup.sql
  ```
- **Restore**:
  ```bash
  cat backup.sql | docker compose exec -T mysql mysql -u pulsechat -ppulsechat_dev_password pulsechat
  ```
