# Occupational-Safety Inspection Certificates

A web application for issuing, tracking, and archiving occupational-safety inspection certificates, backed by a local SQLite database with a legacy Excel register kept in sync.

It is a single-purpose internal tool: an inspector logs in, looks up an employer, fills in the declared activities, and prints an official certificate while every action is recorded in an auditable journal.

## Features

- **Certificate issuing** — build a certificate from an employer's fiscal code, one or more declared activities with CAEN codes and addresses, and print-ready A4 output via the browser print dialog.
- **Employer lookup** — search a pre-imported employer registry by fiscal code or by name, with diacritic-insensitive matching; previously entered employers are reused as a fallback source.
- **Address autocomplete** — suggestions drawn from imported street/locality data plus a self-learning store of custom addresses.
- **Atomic certificate numbering** — each new certificate is assigned the next sequential number inside a database transaction.
- **Automatic supersession** — when a new certificate is validated for an employer, any still-active certificates for the same fiscal code are cancelled automatically and logged.
- **History & search** — browse the most recent certificates and full-text search by name, fiscal code, or certificate number.
- **Audit journal** — every create / edit / cancel / pickup / auto-cancel action is logged with the acting user and, for edits, a field-level diff of what changed.
- **Role-based access** — `admin` and `inspector` roles; sensitive actions such as cancelling a certificate are enforced server-side for admins only.
- **Single active session** — only one user holds the working session at a time, coordinated by a heartbeat with automatic release on timeout.
- **Excel mirroring** — certificate creates, edits, cancellations, and pickups are written back into an existing `.xlsx` register so the legacy spreadsheet stays current.

## Tech stack

**Frontend**
- Angular 21 (standalone components, Reactive Forms, hash-based Router)
- TypeScript 5.9
- RxJS 7.8

**Backend**
- Node.js + Express 4
- better-sqlite3 12 (synchronous SQLite, WAL mode)
- ExcelJS 4 and SheetJS (`xlsx`) for reading and writing spreadsheets
- CORS

**Tooling**
- Angular CLI / `@angular/build`
- Vitest 4 + jsdom for tests
- Prettier

> The repository still carries Electron 41 and `@electron/rebuild` as dev dependencies — leftovers from the project's earlier life as a desktop app (see *Architecture*).

## Architecture

The app is split into an **Angular single-page frontend** and an **Express API** over a **SQLite** database.

The frontend (`src/`) is a standalone-component Angular app: a login screen, the certificate form, a history view, and a journal view, with a small `ApiService` wrapping `fetch` calls to `/api/*`. It uses hash-based routing, so deep links and refreshes work without server-side route configuration. It is compiled with `ng build` into `dist/`, which the Express server serves as static files. In development, `ng serve` proxies `/api` to the running Express process (`src/proxy.conf.json`).

The backend (`server.js`) exposes the REST API and owns all persistence through `core/database.js`. SQLite is accessed via better-sqlite3 in WAL mode; the schema (employers, certificates, per-certificate activities, CAEN codes, an import log, and the journal) is created on startup and extended with idempotent `ALTER TABLE` guards so the database can evolve in place. Authentication is a simple file-based user store (`core/users.json`) with `admin`/`inspector` roles — appropriate for a small internal deployment, not for public exposure.

A few engineering decisions are worth calling out, all visible in the code:

- **Electron → web migration.** The project began as an Electron desktop app and was migrated to a Node/Express web app. The `main` entry is now `server.js`, the Electron packages survive only as dev dependencies, and the original migration notes are kept out of the repo via `.gitignore`.
- **Bulk Excel → SQLite import.** The seed scripts in `core/` import large spreadsheets (tens of thousands of employer rows, plus CAEN codes and existing certificates) into SQLite using prepared statements wrapped in transactions for speed. Imports are idempotent: each source file is recorded in an `import_log` table and skipped on re-run.
- **Atomic certificate numbering.** The next number is computed as `MAX(nr_certificat) + 1` and the insert runs inside a transaction, keeping numbering consistent.
- **Dual-write to a legacy register.** To keep an existing `.xlsx` workbook readable for users outside the app, every mutation is mirrored into the spreadsheet, with explicit handling for the case where the file is locked open (`EBUSY`).
- **Single-active-user session.** A lightweight in-memory session is acquired on login, refreshed by a client heartbeat, and released on logout or after a timeout, so two people can't edit the register at once.
- **Diacritic-insensitive search.** Lookups normalize Romanian diacritics both in JavaScript and directly in SQL, so searches match regardless of accented characters.

## Getting started

> **Note on data:** the source spreadsheets, the SQLite database, the localities/streets dataset, and the user file are **not** included in the repository — they are gitignored (`data/*.xlsx`, `data/*.db`, `core/users.json`, and related files). The steps below describe how the database is seeded; the import scripts only run if you provide the corresponding source files. Without them you can still build and run the server, but lookups will be empty.

### Prerequisites
- Node.js (with npm). `better-sqlite3` is a native dependency, so `node_modules` must be built on the target machine rather than copied.

### Install
```bash
npm install
```

### Seed the database (requires the source data files in place)
```bash
# Imports existing certificates, the employer registry, and CAEN codes from the Excel files in data/
node core/import-data.js

# Imports streets and localities from the OSM dataset, and creates the custom-address table
node core/import-strazi.js

# Optional one-time backfill of phone numbers / legal representatives
node core/import-telefon-si-backfill.js
```
You also need a `core/users.json` file (gitignored) describing the application users and their roles, e.g. `{ "user", "parola", "nume", "rol" }`.

### Run

Build the frontend, then start the server, which serves the built app and the API on one port:
```bash
npm run build
npm run server      # http://localhost:3000  (set PORT to change)
```

For frontend development with live reload, run the API and the Angular dev server side by side:
```bash
npm run server      # API on :3000
npm start           # ng serve, proxies /api to :3000
```

Other scripts: `npm run watch` (rebuild on change), `npm test` (Vitest).

