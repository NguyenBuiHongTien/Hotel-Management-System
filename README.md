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

## Main features

- JWT authentication and role-based access.
- Bookings, rooms, room types, and guests.
- Check-in / check-out and payments.
- Invoices, transactions, revenue and occupancy reports.
- Staff accounts (manager).
- Maintenance requests and workflow status.
- Role-specific dashboards.
- Optional Gmail API for booking reminders.

---

## Screenshots

Store demo images under **`docs/screenshots/`** (PNG, JPG, or WebP). In Markdown, paths are **relative to the repository root** (same folder as this `README.md`).

### Recommended captures

| Suggested filename | What to show |
| --- | --- |
| `login.png` | Login page |
| `receptionist-bookings.png` | Receptionist — bookings (or guests / rooms tab) |
| `manager-dashboard.png` | Manager — dashboard or reports |
| `accountant-invoices.png` | Accountant — invoices or transactions |
| `housekeeping-dashboard.png` | Housekeeping dashboard |
| `maintenance-dashboard.png` | Maintenance dashboard |
| `forbidden.png` | `/forbidden` when opening another role’s URL |
| `swagger-api-docs.png` | Swagger UI at `/api/docs` (non-production or `ENABLE_SWAGGER=true`) |

More naming ideas: [`docs/screenshots/README.md`](docs/screenshots/README.md).

### How to add images to this README

1. Save files into `docs/screenshots/` (e.g. `docs/screenshots/login.png`).
2. Embed using **Markdown** (simplest):

   ```markdown
   ![Login](docs/screenshots/login.png)
   ```

3. Or use **HTML** for width (useful on GitHub for large captures):

   ```html
   <p align="center">
     <img src="docs/screenshots/login.png" alt="Login" width="780" />
   </p>
   ```

4. Optional caption (italic line directly under the image in Markdown):

   ```markdown
   ![Login](docs/screenshots/login.png)
   *Seeded accounts — see “Test accounts” below*
   ```

5. Commit **both** the images and `README.md`, then push. Keep individual files reasonably small (large binaries slow down `git clone`).

### Gallery template

**Uncomment** the block below (remove the `<!--` and `-->` lines) **after** the matching files exist. Until then, leave it commented so GitHub does not show broken images.

<!--
<p align="center">
  <img src="docs/screenshots/login.png" alt="Login" width="420" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/receptionist-bookings.png" alt="Receptionist bookings" width="420" />
</p>
<p align="center"><em>Login · Receptionist — bookings</em></p>

<p align="center">
  <img src="docs/screenshots/manager-dashboard.png" alt="Manager dashboard" width="420" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/accountant-invoices.png" alt="Accountant invoices" width="420" />
</p>
<p align="center"><em>Manager · Accountant</em></p>

<p align="center">
  <img src="docs/screenshots/housekeeping-dashboard.png" alt="Housekeeping" width="420" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/maintenance-dashboard.png" alt="Maintenance" width="420" />
</p>
<p align="center"><em>Housekeeping · Maintenance</em></p>

<p align="center">
  <img src="docs/screenshots/forbidden.png" alt="Forbidden role" width="420" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/swagger-api-docs.png" alt="Swagger UI" width="420" />
</p>
<p align="center"><em>Forbidden (wrong role) · Swagger <code>/api/docs</code></em></p>
-->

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
- GitHub Actions (CI: **lint** + backend tests + frontend tests + build — see `.github/workflows/ci.yml`)

---

## Repository layout

```text
CK_SOA/
├─ LICENSE
├─ .env.example              # Template for Docker Compose (root) — copy to `.env`
├─ backend/
│  ├─ .env.example           # Template for local backend / seed scripts — copy to `backend/.env`
│  ├─ app.js                 # Express app factory (used by server + tests)
│  ├─ server.js              # listen + DB connect + scheduler
│  ├─ config/
│  │  ├─ openapi.json        # OpenAPI spec for Swagger UI
│  │  └─ ...
│  ├─ eslint.config.mjs
│  ├─ controllers/
│  ├─ middleware/
│  ├─ models/
│  ├─ routes/api/
│  ├─ scripts/seeders/
│  ├─ services/
│  ├─ tests/
│  └─ ...
├─ docs/
│  ├─ screenshots/           # Demo images for this README (see docs/screenshots/README.md)
│  └─ ...
├─ frontend/
│  ├─ .env.example
│  ├─ eslint.config.js
│  ├─ src/components/
│  ├─ src/pages/             # Login, Forbidden, NotFound, role dashboards
│  ├─ src/services/
│  ├─ src/hooks/
│  ├─ src/utils/             # e.g. escapeHtml for safe print/download HTML
│  ├─ src/config/api.js
│  ├─ vite.config.js
│  └─ Dockerfile
├─ .github/workflows/ci.yml
├─ mongo-init/rs-init.js
├─ docker-compose.yml
└─ Postman_Collection.json
```

---

## Prerequisites

- Node.js LTS (18+ recommended; CI uses Node 20)
- npm
- MongoDB (if not using Docker locally)
- Docker Desktop (if using Docker)

---

## Environment configuration

### 1) Backend `backend/.env`

Copy from the template (or run `npm run env:init` inside `backend/` to create `backend/.env` if it is missing):

```bash
cd backend
cp .env.example .env
```

Windows (PowerShell): `Copy-Item .env.example .env`

Fill at least **`MONGODB_URL`**, **`JWT_SECRET`** (≥ 16 characters), and **`FRONTEND_URL`**. For local dev you often hit both Vite (`5173`) and a production-style frontend (`3000`); **comma-separated** origins are supported, for example:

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

Optional booking reminder tuning (defaults exist) — see full list in `backend/.env.example`.

> Security: do not commit real secrets to GitHub.

### 2) Frontend `frontend/.env` (optional)

Copy `frontend/.env.example` to `frontend/.env` if you need to change the API base URL:

```env
VITE_API_URL=http://localhost:5000/api
```

### 3) Docker Compose — root `.env`

`docker-compose.yml` substitutes variables such as **`JWT_SECRET`** from a **`.env` file in the project root`** (Compose convention). Copy the template from the repository root:

```bash
cp .env.example .env
```

Windows (PowerShell): `Copy-Item .env.example .env` — then edit `JWT_SECRET` and optional Gmail variables.

The **`dev`** profile also mounts **`backend/.env`** into `backend-dev` for other settings; keep **`JWT_SECRET`** consistent with the root `.env` value you use for Compose so the backend container starts correctly.

---

## Local development

### Step 1: Install dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### Step 2: Run backend

```bash
cd backend
npm start
```

Backend: `http://localhost:5000` — health check: `GET http://localhost:5000/api/health` → `{ "ok": true }`.

### Step 3: Run frontend (Vite)

```bash
cd frontend
npm run dev
```

Frontend: `http://localhost:5173`

---

## Docker Compose (`dev` / `prod`)

From the project root:

> **Before first run:** create **root** `.env` from `.env.example` (at least `JWT_SECRET`). For **`dev`**, ensure `backend/.env` exists too (see [Environment configuration](#environment-configuration)).

```bash
# Production profile (Nginx + optimized image)
docker compose --profile prod up -d --build

# Development profile (hot reload via volume mounts)
docker compose --profile dev up -d --build
```

After **`prod`** profile:

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000/api`

After **`dev`** profile:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`

MongoDB: `mongodb://localhost:27017` (container runs replica set `rs0`; on a fresh volume, `mongo-init/rs-init.js` runs `rs.initiate`).

Stop:

```bash
docker compose down
```

---

## Sample data (seed)

Seeds read **`backend/.env`** (including `MONGODB_URL`). From `backend/`:

```bash
npm run seed:all
```

Or individual seeds:

```bash
npm run seed:users
npm run seed:room-types
npm run seed:rooms
```

### Test accounts (after seeding users)

- `manager@hotel.com`
- `receptionist@hotel.com`
- `accountant@hotel.com`
- `housekeeper@hotel.com`
- `maintenance@hotel.com`

Default password (after `npm run seed:users`): `HotelDemo1` (8+ chars, letter + number).

---

## Main API

**Base URL:** `http://localhost:5000/api` (paths below are relative to `/api`).

Most endpoints require `Authorization: Bearer <token>`; `POST /auth/login` is public.

- **Health:** `GET /health` (no auth)
- **Auth:** `POST /auth/login`, `GET /auth/profile`, `POST /auth/logout`
- **Bookings:** `GET|POST /bookings`, `GET|PUT /bookings/:bookingId`, `POST /bookings/:bookingId/cancel`, `POST /bookings/:bookingId/invoice`
- **Check-in/out:** `POST /checkin`, `POST /checkout`
- **Rooms:** `GET|POST /rooms`, `GET /rooms/:roomId`, `PUT /rooms/:roomId`, `PUT /rooms/:roomId/status` (plus helper `GET`s: available, cleaning, maintenance, …)
- **Room types:** `GET|POST /room-types`, `GET|PUT|DELETE /room-types/:id`
- **Guests:** `GET|POST /guests`, `GET|PUT|DELETE /guests/:guestId`
- **Employees (manager):** `GET|POST /employees`, `GET|PUT|DELETE /employees/:id`
- **Invoices / payments:** `GET /invoices`, `GET /invoices/:invoiceId`, `GET /invoices/guest/:bookingId`, `GET /invoices/financial/:bookingId`, `GET /transactions`, `POST /payments`
- **Reports:** `GET /reports/revenue`, `GET /reports/occupancy`, plus save/export routes (see `reportRoutes.js`)
- **Dashboard (manager):** `GET /dashboard/revenue`
- **Maintenance:** `POST /maintenance/issues`, `GET /maintenance/requests`, `GET /maintenance/requests/:requestId`, `PUT /maintenance/:requestId`, `PUT /maintenance/:requestId/complete`

Import `Postman_Collection.json` for quick API testing.

### Interactive API docs (Swagger UI)

When the backend is **not** in `NODE_ENV=production`, OpenAPI documentation is served at:

- **`http://localhost:5000/api/docs`**

To enable `/api/docs` in production as well (e.g. private demo), set `ENABLE_SWAGGER=true` in the environment. The spec file lives at `backend/config/openapi.json` (extend it as you add routes).

---

## Useful scripts

### Backend

- `npm start`: run server
- `npm test`: Jest tests
- `npm run lint`: ESLint
- `npm run seed:all`: run all seeds
- `npm run env:init`: create `backend/.env` from `backend/.env.example` if missing
- `npm run gmail:token`: obtain Gmail refresh token
- `npm run check-role`: inspect user role
- `npm run fix-accountant`: fix mis-typed accountant role

### Frontend

- `npm run dev`: Vite dev server
- `npm run build`: production build
- `npm test`: Vitest
- `npm run lint`: ESLint

---

## Roadmap

- [x] OpenAPI / Swagger UI (`/api/docs`, `backend/config/openapi.json`).
- [x] ESLint on backend and frontend; lint in CI.
- [x] Additional API smoke tests (auth validation, protected route 401, `authorize` middleware).
- [x] XSS-safe invoice HTML export + `/forbidden` page for wrong dashboard role.
- [ ] More backend integration tests and frontend UI tests.
- [ ] Clearer service layer per bounded context.
- [x] Basic CI: GitHub Actions runs lint, backend tests, frontend tests and build.
- [ ] Expand CI/CD: artifacts, automated deploy.
- [ ] Finer-grained action-level authorization.

---

## Known limitations (fresher / portfolio scope)

These are **accepted trade-offs** for a learning project; document them in interviews.

- **JWT in `localStorage`**: convenient for SPAs but vulnerable if XSS ever exists in the app — mitigations include `httpOnly` cookies + CSRF strategy (not implemented here).
- **Logout**: clears the client session; the JWT is **not revoked server-side** (stateless JWT).
- **Role guard**: the UI redirects wrong-role users to **`/forbidden`**; the API still returns **403** — always enforce rules on the server (already done).
- **Invoice print/download**: guest and room fields are **HTML-escaped** before `document.write` / file download to reduce XSS risk from stored data.
- **API response `message` fields** (errors, rate limits, auth): **English**; keep new endpoints aligned so clients and tests stay predictable.

---

## License

This project is licensed under the [MIT License](LICENSE).
