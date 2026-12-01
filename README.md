<h1 align="center">Hotel Management System (SOA)</h1>

<p align="center">
  Service-oriented hotel management with role-based dashboards,<br/>
  JWT-secured REST API, and full-stack Docker Compose deployment.
</p>

<p align="center">
  <img alt="Node.js 20.19 or newer supported LTS" src="https://img.shields.io/badge/Node.js-20.19+-339933?logo=node.js&logoColor=white">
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
- [Room and booking workflow](#room-and-booking-workflow)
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

Start with a local MongoDB replica set. To run MongoDB in Docker, run this from the repository root:

```bash
docker compose up -d mongodb mongodb-init
```

In a terminal opened at the repository root:

```bash
cd backend
cp .env.example .env          # Windows: Copy-Item .env.example .env
# Set JWT_SECRET and the replica-set connection URL in backend/.env

npm ci
npm run seed:demo             # optional, local demonstration data
npm start                     # http://localhost:5000
```

In a second terminal opened at the repository root:

```bash
cd frontend
npm ci
npm run dev                   # http://localhost:5173
```

Login with a newly seeded account: `receptionist@hotel.com` / `HotelDemo1`. See [Test accounts](#test-accounts-after-seeding-users).

Health check: `GET http://localhost:5000/api/health` → `{ "ok": true }`.

---

## Screenshots

### Sign-in

#### Staff sign-in

![Staff sign-in](docs/screenshots/login.png)

### Manager

#### Revenue and occupancy overview

![Revenue and occupancy overview](docs/screenshots/manager-dashboard.png)

#### Monthly revenue trend and reports

![Monthly revenue trend and reports](docs/screenshots/manager-report.png)

#### Guest review moderation

![Guest review moderation](docs/screenshots/manager-guest-reviews.png)

#### Staff account management

![Staff account management](docs/screenshots/manager-staff.png)

#### Room inventory and status

![Room inventory and status](docs/screenshots/manager-rooms.png)

#### Room types, prices and cover photos

![Room types, prices and cover photos](docs/screenshots/manager-room-types.png)

### Receptionist

#### Booking management

![Booking management](docs/screenshots/receptionist-bookings.png)

#### Room status and cover photos

![Room status and cover photos](docs/screenshots/receptionist-rooms.png)

#### Guest arrivals and check-in

![Guest arrivals and check-in](docs/screenshots/receptionist-checkin.png)

#### Guest departures and check-out

![Guest departures and check-out](docs/screenshots/receptionist-checkout.png)

#### Guest profiles grouped by phone number

![Guest profiles grouped by phone number](docs/screenshots/receptionist-guest.png)

#### Invoice list and payment status

![Invoice list and payment status](docs/screenshots/receptionist-invoice.png)

#### Payment recording and paid invoices

![Payment recording and paid invoices](docs/screenshots/receptionist-payments.png)

#### Guest reviews

![Guest reviews](docs/screenshots/receptionist-reviews.png)

### Accountant

#### Invoice overview and recent invoices

![Invoice overview and recent invoices](docs/screenshots/accountant-invoices.png)

#### Payment transaction history

![Payment transaction history](docs/screenshots/accountant-transactions.png)

#### Monthly revenue trend and reports

![Monthly revenue trend and reports](docs/screenshots/accountant-reports.png)

### Housekeeping

#### Rooms that need cleaning

![Rooms that need cleaning](docs/screenshots/housekeeper-needcleaning.png)

#### Cleaning in progress

![Cleaning in progress](docs/screenshots/housekeeper-cleaning.png)

### Maintenance

#### Maintenance requests and rooms under repair

![Maintenance requests and rooms under repair](docs/screenshots/maintenance.png)

---

## Main features

- JWT authentication and role-based access.
- Bookings, rooms, room types, and guests.
- Check-in / check-out and payments.
- Invoices, transactions, revenue and occupancy reports.
- Staff accounts (manager).
- Maintenance requests and workflow status.
- Role-specific dashboards (`/forbidden` for wrong role, `/not-found` for unknown routes when logged out).
- Room-type cover photos configured by a manager with an HTTPS image URL.
- Manager revenue breakdown by month, quarter or year, with optional prior-year comparison for months and quarters. Manager and accountant reports include a monthly revenue trend.
- Post-checkout guest ratings and optional comments. Managers can hide or restore reviews. Receptionists can read visible reviews.
- HotelBooking REST integration for the separate customer-facing application. It supports online inventory, availability by stay dates, bookings, cancellations and room reviews.
- Optional Gmail API for booking, reminder and invoice emails. Checkout emails can include an expiring guest review link.

### Responsibilities by role

- **Manager** manages staff, rooms, room types and cover photos, monitors revenue and occupancy, creates reports, and moderates reviews.
- **Receptionist** handles bookings, check-in and checkout, guest profiles, invoice viewing, payment recording, and room issue reporting.
- **Accountant** reviews invoices and transactions, prints or downloads invoices, and creates revenue and occupancy reports.
- **Housekeeper** starts and completes cleaning, requests re-cleaning, and reports room issues.
- **Maintenance** accepts and completes maintenance requests and checks rooms awaiting repair.

## Room and booking workflow

- A confirmed booking reserves a room for its stay dates. The room keeps its operational status until a workflow changes it.
- Check-in requires an `available` room and makes it `occupied`. Check-out makes it `dirty` or sends it to `maintenance` when an open maintenance request is waiting.
- Housekeeping moves a room from `dirty` to `cleaning`, then to `available`. A re-cleaning request moves an `available` room back to `dirty`.
- A reported issue places a vacant room in `maintenance`. For an occupied room, the issue is recorded and the room enters maintenance after checkout. Completing the last open request sends the room to `dirty`.
- Cancelling a booking releases its reserved dates and leaves the room's operational status as it was. Online searches can offer published rooms in `available`, `dirty`, or `cleaning` when the dates do not overlap a confirmed or checked-in booking.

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

- Node.js **20.19+ on 20.x**, **22.13+ on 22.x**, or **24+** for frontend build and tests. CI uses Node 20.
- npm
- **MongoDB replica set** for transactions used by booking, check-in, checkout and maintenance. Compose configures `rs0` via `docker compose up -d mongodb mongodb-init`.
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
MONGODB_URL=mongodb://localhost:27017/hotel_management?directConnection=true
JWT_SECRET=your_strong_secret_at_least_16_chars
FRONTEND_URL=http://localhost:5173,http://localhost:3000
REVIEW_FRONTEND_URL=
PORT=5000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GMAIL_REFRESH_TOKEN=
GMAIL_SENDER_EMAIL=
```

Optional booking reminder variables — see `backend/.env.example`.

`REVIEW_FRONTEND_URL` sets the frontend origin used in checkout review invitations. With no value, the server uses the first origin in `FRONTEND_URL`. The chosen frontend must serve `/review`. Invitations expire after 30 days and allow one review per checked-out booking.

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

The **`dev`** profile bind-mounts `backend/` into `backend-dev`. Compose supplies `JWT_SECRET` from the root `.env`. Host-side backend commands read `backend/.env`.

---

## Local development

### Before you start

1. **MongoDB** is running (`mongodb://localhost:27017/hotel_management?directConnection=true`).
2. **`backend/.env`** exists (see [Environment configuration](#environment-configuration)).
3. (Recommended) **`npm run seed:demo`** in `backend/` before first login on a fresh local database.

### Step 1: Install dependencies

```bash
cd backend
npm ci

cd ../frontend
npm ci
```

### Step 2: Seed sample data (recommended)

```bash
cd backend
npm run seed:demo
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
docker compose up mongodb mongodb-init -d

# Production profile (Nginx + optimized images)
docker compose --profile prod up -d --build

# Development profile (hot reload)
docker compose --profile dev up -d --build
```

| Profile | Frontend | Backend API |
| --- | --- | --- |
| `prod` | http://localhost:3000 | http://localhost:5000/api |
| `dev` | http://localhost:5173 | http://localhost:5000/api |

Use one full profile at a time. Both backend services bind host port `5000`.

MongoDB uses replica set `rs0`. The `mongodb-init` service runs
`mongo-init/rs-init.js` for both fresh and existing volumes. It initializes only
an uninitialized replica set and waits for a writable primary. MongoDB's health
check also requires a writable primary; both backend profiles wait for this and
successful initialization before starting. Existing data is preserved.

For a backend running on the host, use
`MONGODB_URL=mongodb://localhost:27017/hotel_management?directConnection=true`
in `backend/.env`, because the replica set advertises the Docker hostname `mongodb`.

After changing the backend or Compose configuration, apply it with:

```bash
docker compose --profile prod up -d --build
```

### Hybrid development (Docker backend + host Vite)

For frontend development on Windows, start only the API and database services:

```powershell
# From the repository root
$env:REVIEW_FRONTEND_URL = 'http://127.0.0.1:5174'
docker compose --profile prod up -d --build mongodb mongodb-init backend

cd frontend
npm.cmd ci
$env:VITE_API_URL = '/api'
npm.cmd run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Open [the login page](http://127.0.0.1:5174/login). Vite forwards `/api` to the backend on port `5000`. Verify both services with `GET http://127.0.0.1:5174/api/health`. Docker Desktop shows the API and MongoDB containers. The frontend runs as a Node.js process on the host.

### Seed data with Docker

After MongoDB (and backend) are up, from your **host** (with `backend/.env` pointing at the container DB):

```bash
cd backend
# MONGODB_URL in backend/.env should be:
# mongodb://localhost:27017/hotel_management?directConnection=true
npm run seed:demo
```

Stop all services:

```bash
docker compose --profile prod --profile dev down
```

---

## Sample data (seed)

Point `MONGODB_URL` at a local test database. From `backend/`:

```bash
npm run seed:demo
```

This adds test accounts, rooms, bookings, invoices and maintenance fixtures. Existing records and passwords are preserved. See [Demo data](docs/demo-data.md) for the fixtures and the separate HotelBooking seed.

The legacy `seed:all`, `seed:users`, `seed:room-types` and `seed:rooms` scripts clear their target collections before inserting records. Use them only on disposable databases.

### Test accounts (after seeding users)

| Email | Role |
| --- | --- |
| `manager@hotel.com` | manager |
| `receptionist@hotel.com` | receptionist |
| `accountant@hotel.com` | accountant |
| `housekeeper@hotel.com` | housekeeper |
| `maintenance@hotel.com` | maintenance |

**Password for newly created demo accounts:** `HotelDemo1`.

---

## Main API

See [the HotelBooking API contract](docs/hotel-booking-api.md) for authentication, online room publication, idempotency, reviews, examples and integration tests.

**Base URL:** `http://localhost:5000/api` (paths below are relative to `/api`).

Staff routes require `Authorization: Bearer <token>`. Login and health are public. Review submission requires a signed stay invitation in the request body. HotelBooking uses a separate integration key.

| Area | Endpoints |
| --- | --- |
| **Health** | `GET /health` (no auth) |
| **Auth** | `POST /auth/login`, `GET /auth/profile`, `POST /auth/logout` |
| **Bookings** | `GET\|POST /bookings`, `GET\|PUT /bookings/:bookingId`, `POST /bookings/:bookingId/cancel`, `POST /bookings/:bookingId/invoice` |
| **Check-in/out** | `POST /checkin`, `POST /checkout` (receptionist) |
| **Rooms** | `GET\|POST /rooms`, `GET\|PUT\|DELETE /rooms/:roomId`, `PUT /rooms/:roomId/status` (housekeeping transitions); helpers `GET /rooms/available`, `/rooms/cleaning`, `/rooms/maintenance`, `/rooms/status/realtime` |
| **Room types** | `GET\|POST /room-types`, `GET\|PUT\|DELETE /room-types/:id` |
| **Guests** | `GET\|POST /guests`, `GET\|PUT /guests/:guestId`, `DELETE /guests/:guestId` (delete: manager only) |
| **Employees** | `GET\|POST /employees`, `GET\|PUT\|DELETE /employees/:id` (manager only) |
| **Invoices** | `GET /invoices`, `GET /invoices/:invoiceId`, `GET /invoices/guest/:bookingId`, `GET /invoices/financial/:bookingId` |
| **Payments** | `GET /transactions`, `POST /payments` |
| **Reports** | `GET /reports/revenue`, `GET /reports/occupancy`, `GET /reports/comprehensive/export`, `POST /reports/revenue/save`, `POST /reports/occupancy/save`, `GET /reports`, `GET /reports/:reportId` (manager, accountant) |
| **Dashboard** | `GET /dashboard/revenue` (manager) |
| **Maintenance** | `POST /maintenance/issues`, `GET /maintenance/requests`, `GET /maintenance/requests/:requestId`, `PUT /maintenance/:requestId`, `PUT /maintenance/:requestId/complete` |
| **Guest reviews** | `POST /reviews/submit` (invitation), `GET /reviews` (manager and receptionist), `PATCH /reviews/:reviewId/visibility` (manager) |

Import [the Postman collection](Postman_Collection.json) for quick testing. See the [role-based API matrix](docs/role-based-api-test-matrix.md) for staff permissions.

### Swagger UI

- **Dev / non-production:** `http://localhost:5000/api/docs`
- **Production:** pass `ENABLE_SWAGGER=true` to the backend process. For Docker, set it in a Compose override under `services.backend.environment`. The default production profile leaves Swagger disabled.
- Spec: `backend/config/openapi.json`

---

## Useful scripts

### Backend (`backend/`)

| Script | Description |
| --- | --- |
| `npm start` | Run API server |
| `npm test` | Jest + Supertest |
| `npm run lint` | ESLint |
| `npm run seed:demo` | Add local demo data while preserving existing records |
| `npm run seed:all` | Reset users, room types and rooms in a disposable database |
| `npm run test:hotel-booking` | Run HotelBooking integration tests against a test MongoDB replica set |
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
