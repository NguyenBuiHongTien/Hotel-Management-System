<h1 align="center">Hotel Management System (SOA)</h1>

<p align="center">
  Service-oriented hotel management with role-based dashboards,<br/>
  JWT-secured REST API, and full-stack Docker Compose deployment.
</p>

<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white">
  <img alt="Express" src="https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19.x-61DAFB?logo=react&logoColor=000">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=white">
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-7.x-47A248?logo=mongodb&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white">
</p>

---

## Table of contents

- [Overview](#overview)
- [Quick start (local)](#quick-start-local)
- [Screenshots](#screenshots)
- [Main features](#main-features)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Prerequisites](#prerequisites)
- [Environment configuration](#environment-configuration)
- [Local development](#local-development)
- [Docker Compose](#docker-compose-dev--prod)
- [Sample data (seed)](#sample-data-seed)
- [Main API](#main-api)
- [Useful scripts](#useful-scripts)
- [CI](#ci)
- [Roadmap](#roadmap)
- [Known limitations](#known-limitations-fresher--portfolio-scope)
- [License](#license)

---

## Overview

The system includes:

- **Backend**: Node.js + Express + MongoDB, REST API for hotel operations.
- **Frontend**: React + Vite, role-specific dashboards.
- **Deployment**: Docker Compose with `dev` and `prod` profiles.

Supported roles: `manager`, `receptionist`, `accountant`, `housekeeper`, `maintenance`.

### SOA in this coursework project

In many university SOA courses, **“service-oriented”** does not strictly mean many deployable microservices. This repository is a **modular monolith**: one Node/Express API with **clear route groups** (auth, bookings, rooms, invoices, …) and a **separate SPA client** — each group behaves like an internal **service boundary** you could later extract (e.g. billing service, inventory service) if you add async messaging and independent deployment. The README and `Postman_Collection.json` describe the public **contract** of those boundaries today.

**User-facing API messages** (validation, auth, rate limits, common errors) are returned in **English** for consistency with the codebase and OpenAPI docs. UI copy follows the same default; localize if your course requires another language.

---

## Quick start (local)

Minimal path to run the app on your machine (details in later sections):

```bash
# 1) MongoDB running on localhost:27017 (or: docker compose up mongodb -d)

# 2) Backend env
cd backend
cp .env.example .env          # Windows: Copy-Item .env.example .env
# Edit JWT_SECRET (≥ 16 chars) if needed

npm install
npm run seed:all              # users + room types + rooms
npm start                     # http://localhost:5000

# 3) Frontend (new terminal)
cd ../frontend
npm install
npm run dev                   # http://localhost:5173
```

Login (after seed): `receptionist@hotel.com` / `HotelDemo1` — see [Test accounts](#test-accounts-after-seeding-users).

Health check: `GET http://localhost:5000/api/health` → `{ "ok": true }`.

---

## Screenshots

Demo screens from a local run after `npm run seed:all` (see [Test accounts](#test-accounts-after-seeding-users)). Images live in [`docs/screenshots/`](docs/screenshots/).

<p align="center">
  <img src="docs/screenshots/login.png" alt="Login" width="420" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/receptionist-bookings.png" alt="Receptionist dashboard" width="420" />
</p>
<p align="center"><em>Login · Receptionist</em></p>

<p align="center">
  <img src="docs/screenshots/manager-dashboard.png" alt="Manager dashboard" width="420" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/accountant-invoices.png" alt="Accountant dashboard" width="420" />
</p>
<p align="center"><em>Manager · Accountant</em></p>

<p align="center">
  <img src="docs/screenshots/housekeeping-dashboard.png" alt="Housekeeping dashboard" width="420" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/maintenance-dashboard.png" alt="Maintenance dashboard" width="420" />
</p>
<p align="center"><em>Housekeeping · Maintenance</em></p>

<p align="center">
  <img src="docs/screenshots/forbidden.png" alt="Forbidden — wrong role" width="420" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/swagger-api-docs.png" alt="Swagger API docs" width="420" />
</p>
<p align="center"><em>Forbidden (wrong role) · Swagger <code>/api/docs</code></em></p>

---

## Main features

- JWT authentication and role-based access.
- Bookings, rooms, room types, and guests.
- Check-in / check-out and payments.
- Invoices, transactions, revenue and occupancy reports.
- Staff accounts (manager).
- Maintenance requests and workflow status.
- Role-specific dashboards (`/forbidden` for wrong role, `/not-found` for unknown routes when logged out).
- Optional Gmail API for booking reminders.

---

## Tech stack

### Backend

- Node.js, Express
- MongoDB, Mongoose
- JWT, bcryptjs
- express-validator, express-rate-limit, helmet
- Google APIs (Gmail)
- Jest, Supertest

### Frontend

- React + Vite
- react-router-dom
- CSS Modules
- recharts, lucide-react
- Vitest + Testing Library

### DevOps

- Docker, Docker Compose
- GitHub Actions — see [CI](#ci)

---

## Repository layout

```text
CK_SOA/
├─ LICENSE
├─ .env.example                    # Docker Compose (root) — copy to `.env`
├─ .github/
│  ├─ workflows/ci.yml
│  └─ pull_request_template.md
├─ backend/
│  ├─ .env.example                 # Local backend / seeds — copy to `backend/.env`
│  ├─ app.js                       # Express app factory (server + tests)
│  ├─ server.js
│  ├─ config/openapi.json
│  ├─ controllers/ middleware/ models/ routes/api/
│  ├─ scripts/seeders/
│  ├─ services/ tests/ validators/
│  └─ Dockerfile
├─ docs/
│  ├─ screenshots/                 # Demo images for README
│  ├─ branch-protection-checklist.md
│  └─ role-based-api-test-matrix.md
├─ frontend/
│  ├─ index.html                   # Vite entry
│  ├─ public/                      # favicon, manifest, robots.txt
│  ├─ src/                         # pages, components, services, hooks
│  ├─ vite.config.js
│  └─ Dockerfile
├─ mongo-init/rs-init.js
├─ docker-compose.yml
└─ Postman_Collection.json
```

---

## Prerequisites

- Node.js LTS (**18+** recommended; **CI uses Node 20**)
- npm
- **MongoDB** reachable at `mongodb://localhost:27017` for local dev (install locally, or start only the DB container: `docker compose up mongodb -d`)
- Docker Desktop (optional, for full `dev` / `prod` profiles)

---

## Environment configuration

### 1) Backend `backend/.env` (required for `npm start` and seeds)

The server **exits** if `JWT_SECRET` (≥ 16 characters) or `FRONTEND_URL` is missing.

Copy from the template (or run `npm run env:init` inside `backend/`):

```bash
cd backend
cp .env.example .env
```

Windows (PowerShell): `Copy-Item .env.example .env`

Example (comma-separated CORS origins for Vite `5173` and prod-style `3000`):

```env
MONGODB_URL=mongodb://localhost:27017/hotel_management
JWT_SECRET=your_strong_secret_at_least_16_chars
FRONTEND_URL=http://localhost:5173,http://localhost:3000
PORT=5000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GMAIL_REFRESH_TOKEN=
GMAIL_SENDER_EMAIL=
```

Optional booking reminder variables — see `backend/.env.example`.

> **Security:** never commit `backend/.env` or root `.env` to GitHub.

### 2) Frontend `frontend/.env` (optional)

```bash
cd frontend
cp .env.example .env
```

```env
VITE_API_URL=http://localhost:5000/api
```

### 3) Docker Compose — root `.env`

`docker-compose.yml` reads **`JWT_SECRET`** (and related vars) from **`.env` in the project root**:

```bash
# From repository root
cp .env.example .env
```

Windows (PowerShell): `Copy-Item .env.example .env`

The **`dev`** profile also mounts **`backend/.env`** into `backend-dev`. Use the **same `JWT_SECRET`** in root `.env` and `backend/.env` so the container starts correctly.

---

## Local development

### Before you start

1. **MongoDB** is running (`mongodb://localhost:27017/hotel_management`).
2. **`backend/.env`** exists (see [Environment configuration](#environment-configuration)).
3. (Recommended) **`npm run seed:all`** in `backend/` before first login.

### Step 1: Install dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### Step 2: Seed sample data (recommended)

```bash
cd backend
npm run seed:all
```

### Step 3: Run backend

```bash
cd backend
npm start
```

- API base: `http://localhost:5000/api`
- Health: `GET http://localhost:5000/api/health` → `{ "ok": true }`
- Swagger (non-production): `http://localhost:5000/api/docs`

### Step 4: Run frontend (Vite)

```bash
cd frontend
npm run dev
```

- UI: `http://localhost:5173`

---

## Docker Compose (`dev` / `prod`)

From the project root:

> **Before first run:** create **root** `.env` from `.env.example` (at least `JWT_SECRET`). For **`dev`**, also create **`backend/.env`**.

```bash
# MongoDB only (optional — if you seed/run backend on the host)
docker compose up mongodb -d

# Production profile (Nginx + optimized images)
docker compose --profile prod up -d --build

# Development profile (hot reload)
docker compose --profile dev up -d --build
```

| Profile | Frontend | Backend API |
| --- | --- | --- |
| `prod` | http://localhost:3000 | http://localhost:5000/api |
| `dev` | http://localhost:5173 | http://localhost:5000/api |

MongoDB: `mongodb://localhost:27017` — replica set `rs0`; fresh volumes run `mongo-init/rs-init.js`.

### Seed data with Docker

After MongoDB (and backend) are up, from your **host** (with `backend/.env` pointing at the container DB):

```bash
cd backend
# MONGODB_URL in backend/.env should be:
# mongodb://localhost:27017/hotel_management
npm run seed:all
```

Or exec into the dev backend container:

```bash
docker exec -it hotel_backend_dev sh -c "npm run seed:all"
```

Stop all services:

```bash
docker compose down
```

---

## Sample data (seed)

Seeds read **`backend/.env`** (`MONGODB_URL`). From `backend/`:

```bash
npm run seed:all
```

Individual seeds (order matters: `rooms` needs `room-types`):

```bash
npm run seed:users
npm run seed:room-types
npm run seed:rooms
```

### Test accounts (after seeding users)

| Email | Role |
| --- | --- |
| `manager@hotel.com` | manager |
| `receptionist@hotel.com` | receptionist |
| `accountant@hotel.com` | accountant |
| `housekeeper@hotel.com` | housekeeper |
| `maintenance@hotel.com` | maintenance |

**Password:** `HotelDemo1` (used for all seeded users).

---

## Main API

**Base URL:** `http://localhost:5000/api` (paths below are relative to `/api`).

Most routes require `Authorization: Bearer <token>`. **`POST /auth/login`** is public.

| Area | Endpoints |
| --- | --- |
| **Health** | `GET /health` (no auth) |
| **Auth** | `POST /auth/login`, `GET /auth/profile`, `POST /auth/logout` |
| **Bookings** | `GET\|POST /bookings`, `GET\|PUT /bookings/:bookingId`, `POST /bookings/:bookingId/cancel`, `POST /bookings/:bookingId/invoice` |
| **Check-in/out** | `POST /checkin`, `POST /checkout` (receptionist) |
| **Rooms** | `GET\|POST /rooms`, `GET\|PUT\|DELETE /rooms/:roomId`, `PUT /rooms/:roomId/status`; helpers: `GET /rooms/available`, `/cleaning`, `/maintenance`, `/status/realtime` |
| **Room types** | `GET\|POST /room-types`, `GET\|PUT\|DELETE /room-types/:id` |
| **Guests** | `GET\|POST /guests`, `GET\|PUT /guests/:guestId`, `DELETE /guests/:guestId` (delete: manager only) |
| **Employees** | `GET\|POST /employees`, `GET\|PUT\|DELETE /employees/:id` (manager only) |
| **Invoices** | `GET /invoices`, `GET /invoices/:invoiceId`, `GET /invoices/guest/:bookingId`, `GET /invoices/financial/:bookingId` |
| **Payments** | `GET /transactions`, `POST /payments` |
| **Reports** | `GET /reports/revenue`, `GET /reports/occupancy`, `GET /reports/comprehensive/export`, `POST /reports/revenue/save`, `POST /reports/occupancy/save`, `GET /reports`, `GET /reports/:reportId` (manager, accountant) |
| **Dashboard** | `GET /dashboard/revenue` (manager) |
| **Maintenance** | `POST /maintenance/issues`, `GET /maintenance/requests`, `GET /maintenance/requests/:requestId`, `PUT /maintenance/:requestId`, `PUT /maintenance/:requestId/complete` |

Import **`Postman_Collection.json`** for quick testing.

### Swagger UI

- **Dev / non-production:** `http://localhost:5000/api/docs`
- **Production:** set `ENABLE_SWAGGER=true` (see root `.env.example`)
- Spec: `backend/config/openapi.json`

---

## Useful scripts

### Backend (`backend/`)

| Script | Description |
| --- | --- |
| `npm start` | Run API server |
| `npm test` | Jest + Supertest |
| `npm run lint` | ESLint |
| `npm run seed:all` | Seed users, room types, rooms |
| `npm run env:init` | Create `backend/.env` from `.env.example` if missing |
| `npm run gmail:token` | Gmail OAuth refresh token helper |
| `npm run check-role` | Inspect user role in DB |
| `npm run fix-accountant` | Fix typo role `accounttant` → `accountant` |

### Frontend (`frontend/`)

| Script | Description |
| --- | --- |
| `npm run dev` | Vite dev server (`5173`) |
| `npm run build` | Production build |
| `npm test` | Vitest |
| `npm run lint` | ESLint |

---

## CI

GitHub Actions workflow: [`.github/workflows/ci.yml`](.github/workflows/ci.yml)

- **Triggers:** push to `main`, all pull requests
- **Backend job:** `npm ci` → lint → tests (`JWT_SECRET`, `NODE_ENV=test`)
- **Frontend job:** `npm ci` → lint → tests → `npm run build`
- **Node version in CI:** 20

---

## Roadmap

- [x] OpenAPI / Swagger UI (`/api/docs`, `backend/config/openapi.json`)
- [x] ESLint on backend and frontend; lint in CI
- [x] API smoke tests (auth, 401, `authorize` middleware)
- [x] XSS-safe invoice HTML export + `/forbidden` for wrong dashboard role
- [x] Basic CI: lint, tests, frontend build
- [ ] More backend integration tests and frontend UI tests
- [ ] Clearer service layer per bounded context
- [ ] Expand CI/CD: artifacts, automated deploy
- [ ] Finer-grained action-level authorization

---

## Known limitations (fresher / portfolio scope)

These are **accepted trade-offs** for a learning project; document them in interviews.

- **JWT in `localStorage`**: convenient for SPAs but vulnerable if XSS ever exists — mitigations include `httpOnly` cookies + CSRF (not implemented here).
- **Logout**: clears the client session; JWT is **not revoked server-side**.
- **Role guard**: UI redirects wrong-role users to **`/forbidden`**; API returns **403** — server rules are enforced on routes.
- **Invoice print/download**: guest/room fields are **HTML-escaped** before `document.write` / download.
- **API `message` fields**: **English** for consistency with tests and OpenAPI.

---

## License

This project is licensed under the [MIT License](LICENSE).
