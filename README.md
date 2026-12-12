# Green Way

**Green Way** is a school waste-sorting and reward system built as a Computer Science project for Farabi International School (Atyrau, Kazakhstan).
Students bring sorted waste (plastic, paper and cardboard, metal). An administrator weighs it and creates a transaction; the student scans a QR code, confirms, and receives **EcoPoints (1 g = 100 EcoPoints)**, which can be exchanged for rewards in the Eco Store.

The interface is available in **English, Русский and Қазақша**.

> This repository contains **two versions** of the same application. Please read "Which version runs where" before trying to run anything.

## Online version: 3D machine + student app (GitHub Pages + Supabase)

The `docs/` folder is the published site (GitHub Pages, HTTPS):

| Page | What it is |
|---|---|
| `docs/index.html` | **Green Way Student**: the Supabase version of the app, connected to the project `green-way` (`https://eoyauozzqfcuwfkpmlnd.supabase.co`, public anon key) |
| `docs/machine.html` | **Green Way 3D Machine**: the 3D simulator (source in `machine-3d/`) |

How a transaction works:
1. The machine operator presses **Connect** on the 3D machine and signs in with an **administrator** account of the student app (the password is typed on screen and never stored in code).
2. After recognition and weighing the machine calls the server function `create_machine_tx` (`supabase-version/supabase/machine.sql`). The server rounds the weight, computes the EcoPoints (1 g = 100), sets a 10-minute expiry and returns a one-time code.
3. The machine screen shows a QR code containing `https://<site>/#tx-CODE`. The phone camera (or the app's scanner, or manual entry) opens the student app with that code.
4. The student sees the machine, item, category, weight and points and presses **Confirm**. `confirm_tx` credits the points atomically and only once.
5. The machine polls the transaction and shows "Points received in the app!".
Without a connection the machine falls back to printing a paper talon.

Setup that was done: `schema.sql` + `machine.sql` were applied to the Supabase project. Still needed in the Supabase dashboard: Authentication → Sign In / Providers → Email → turn **Confirm email** off (or configure SMTP), and set Authentication → URL Configuration → Site URL to the GitHub Pages address.

Tests: `npm test` also runs `tests/machine-sql.test.js` (15 checks: only an administrator can create machine transactions, server-side points and expiry, single use, item/machine shown to the student). The full two-device flow (machine on a PC, student on a separate phone-sized browser, QR decoded with jsQR, confirm, repeat and expiry rejected, offline fallback) was run against a local database built from the same SQL. It has **not yet been checked on a real phone with the live project**.

## Which version runs where

| | `artifact-version/` | `supabase-version/` |
|---|---|---|
| What it is | The current, working application that I built and tested | A port of the same app to a standard web stack (Supabase + any static host) |
| Where it runs | **Only inside Claude Artifacts** (claude.ai) | Any HTTPS static host (e.g. Vercel) after setup |
| Database / accounts | Claude Artifacts `db` and `user` services | Supabase (PostgreSQL, Auth, Realtime) |
| Status | Published and in use as a prototype | **Not deployed.** Code and SQL are tested only in an emulated environment (see Testing) |

**The artifact version does not work independently.** Its `index.html` calls `claude.use("db")` and `claude.use("user")`, which exist only inside a published Claude Artifact. If you open that file in a normal browser, you get the "open in claude.ai" message, because there is no database or user service. It is included as the source code of the working prototype, not as something you can host elsewhere.

## Features

- Role selection: **Administrator** and **Student**
- Administrator: dashboard, create transaction (category and weight → QR code with a 10-minute lifetime), transaction list with filters, student list, analytics, class ranking, rewards management (prices, hide/show, add), purchases
- Student: balance with animated EcoPoints, scan QR (camera, photo upload from the gallery, or manual code), history, Eco Store with purchase confirmation, profile and log out
- Transaction flow: admin creates → student scans → student sees category/weight/points/status → student confirms → points are credited once
- Multi-device live sync, three languages, light/dark theme, responsive design (phone for students, laptop for admin), `prefers-reduced-motion` support

## Repository structure

```
green-way/
├── README.md
├── package.json                      # only for running the tests
├── .gitignore
├── artifact-version/
│   ├── index.html                    # the working application (single file: HTML + CSS + JS)
│   └── db-rules.json                 # database access rules declared for the Claude Artifact
├── supabase-version/
│   ├── index.html                    # the same application on Supabase
│   ├── vercel.json                   # static hosting config (camera permission header)
│   └── supabase/
│       └── schema.sql                # tables, row-level security, server functions
└── tests/
    ├── artifact-ui.test.js           # simulated two-device test of the artifact version
    ├── supabase-sql.test.js          # runs schema.sql on PostgreSQL (PGlite) and tests security rules
    └── supabase-ui.test.js           # UI tests of the Supabase version against that same SQL
```

## Technologies and dependencies

- **Front end:** plain HTML, CSS and JavaScript in a single file (no framework, no build step)
- **Font:** Manrope (Google Fonts); icons are inline SVG
- **Libraries loaded from cdn.jsdelivr.net:** `qrcode-generator` 1.4.4 (draw QR codes), `jsQR` 1.4.0 (read QR codes where the browser has no built-in detector); `@supabase/supabase-js` 2.45.4 (Supabase version only)
- **Browser APIs:** `getUserMedia` (camera), `BarcodeDetector` (when available), `createImageBitmap`, `localStorage` (only language and UI settings)
- **Back end, artifact version:** Claude Artifacts `db` (shared document database with access rules) and `user` (account id and edit right)
- **Back end, Supabase version:** Supabase Auth, PostgreSQL with Row Level Security and `security definer` functions, Realtime
- **Tests (dev only):** Node.js, `jsdom`, `@electric-sql/pglite`, `qrcode-generator`, `jsqr`

## How to run

### Artifact version (`artifact-version/index.html`)
It cannot be run from GitHub or from a local file. To use it, the HTML must be published as a Claude Artifact with the `db` and `user` capabilities and the rules from `db-rules.json`. A live copy exists in my Claude account: https://claude.ai/artifact/C763NwK4JD3F3pDCTa9Hye. Students need access to that page at "Contributor" level to be able to write their own data.

### Supabase version (`supabase-version/`)
1. Create a Supabase project and run `supabase-version/supabase/schema.sql` in the SQL Editor.
2. In `supabase-version/index.html`, set `SB_URL` and `SB_KEY` (the public `anon` key) near the top of the script. Never use the `service_role` key.
3. Optionally set a school registration code: `update settings set value = 'CODE' where key = 'school_code';`
4. Register in the app, then make yourself administrator in SQL: `update profiles set role='admin' where id=(select id from auth.users where email='you@example.com');`
5. Deploy the `supabase-version/` folder to a static host over HTTPS (e.g. Vercel). HTTPS is required for camera access.

Until step 2 is done the page shows a "setup needed" screen instead of pretending to work.

## What depends on Claude Artifacts (artifact version)

| Part of the app | Depends on |
|---|---|
| All shared data: `students`, `profiles`, `tx`, `claims`, `purchases`, `rewards` | Artifact `db` (document collections, live `onSnapshot`) |
| Cross-device sync (admin laptop ↔ student phones) | Artifact `db` snapshots |
| "Is this person an administrator?" | `user.canEdit()`: the admin is whoever can edit the artifact |
| Who is the student (account id) | `user.id()`: students are identified by their claude.ai account, not by an email and password |
| Access rules (only admin writes transactions/prices; students write only their own profile) | Artifact `db` rules in `db-rules.json` |
| Preventing double confirmation | A lease (`acquire`) from the Artifact `db` plus a re-read before writing |
| Hosting and URL | Claude Artifacts |
| Storage | The artifact version uses **no file storage**; only `localStorage` for the language and the active profile on the device |

The data is stored by Claude Artifacts, not in this repository. The repository has no data and no seed or demo accounts. The six default rewards are part of the code (a price list), and prices can be changed by the administrator.

## Testing: what was and was not verified

Run `npm install` and then `npm test`.

Verified (in simulation):
- **artifact-ui.test.js: 50 checks** with jsdom, a simulated shared database and simulated cameras. Covers registration, several profiles, logout (data not leaked, admin unaffected), PIN, QR scan, repeated/expired/foreign QR, camera lifecycle (the stream stops on detection, close and navigation), purchase, deep link, three languages
- **supabase-sql.test.js: 35 checks** run `schema.sql` on real PostgreSQL (WASM) with simulated Supabase auth: row-level security, no direct writes, single-use QR, server-side expiry and points, purchase balance check, role cannot be self-assigned
- **supabase-ui.test.js: 37 checks** run the Supabase version's UI against that SQL

**Not verified:**
- A real phone camera (Android Chrome, Samsung Internet, iPhone Safari). The camera is likely blocked inside the claude.ai sandbox, so the artifact version relies on photo upload, the phone's own camera app (the QR contains a link) and manual code entry
- Real Supabase Auth, Realtime and a real Vercel deployment
- Decoding QR photos from a real gallery in a real browser (the QR payload was checked with jsQR in Node)
- Behaviour of the Artifact `acquire` lease on the real platform (the tests use a simulated lease)
- Concurrent purchases by one student on a real database
- Visual rendering on real devices

## Security notes and limitations (honest summary)

- **Artifact version has no server-side security.** All logic runs in the browser. The QR lifetime is checked with the client clock, and a user with write access could in principle tamper with their own claims or purchases. The database rules limit who can write which paths, and balances are recomputed from the records when read, but this is not secure against a determined user.
- The optional 4-digit PIN in the artifact version (SHA-256 hash stored in the database) only prevents accidental sign-ins on a shared classroom phone. It is not real authentication.
- **Supabase version** enforces the important rules on the server (points calculation, single use, expiry, balance, roles, row-level security). It has not been tested against a live Supabase project.
- Reward prices and the demo rewards are not agreed with the school; this is a prototype.

## Резюме по-русски

Green Way: школьная система сортировки отходов с баллами EcoPoints (1 г = 100 баллов). В репозитории две версии: `artifact-version/` — рабочий прототип, который работает **только внутри Claude Artifacts** (использует его базу данных и аккаунты), и `supabase-version/` — перенос на Supabase + Vercel, который ещё не развёрнут. Тесты (`npm test`) выполнены в имитации, настоящая камера телефона и реальный Supabase не проверялись.
