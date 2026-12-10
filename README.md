# Nivaas

A complete business workspace and AI CRM for a real estate brokerage in Vadodara. It brings property inventory, buyers, sellers, partners, smart matching, leads, follow ups, site visits, deals, brokerage tracking, a shared WhatsApp inbox, owner analytics and a voice assistant that understands Gujarati, Hindi and English into one place.

```
backend/    Python API (FastAPI, SQLAlchemy, SQLite or Postgres)
frontend/   Web app (Next.js App Router, Tailwind, TanStack Query)
```

## Run it locally

You need Python 3.11 or newer with [uv](https://docs.astral.sh/uv/), and Node 20 or newer.

**1. API**

```bash
cd backend
cp .env.example .env        # optional, every value has a sensible default
uv sync
uv run uvicorn app.main:app --port 8000 --reload
```

The first start creates `nivaas.db`, seeds the 37 Vadodara localities with their nearby links, property categories, roles and message templates, and loads a year of sample activity with photos on every listing, team activity, notes, an audit trail and notifications. API docs are at http://127.0.0.1:8000/docs.

**2. Web app**

```bash
cd frontend
npm install
npm run dev                 # or: npm run build && npm start
```

Open http://localhost:3000. The web app forwards every `/api` call to the API, so the browser only ever talks to one origin. Point it elsewhere with `API_ORIGIN=https://api.example.com`.

Or start both at once from the project root with `./run.sh`.

### First sign in

A fresh database starts empty: no places, property types, people or listings. Only the Vadodara city record and **one owner account** are created, from these settings:

| Variable | Meaning |
|---|---|
| `OWNER_EMAIL` | Owner sign in email (default `owner@vaastu.app`) |
| `OWNER_PASSWORD` | Owner password. If unset, a one time password is printed in the server log |
| `OWNER_NAME` | Shown in the app, editable later from My profile |
| `DATABASE_URL` | Use a permanent Postgres URL in production. SQLite on a temporary disk is wiped on every restart |

The owner then sets up the business from inside the app:

1. **Settings, Localities**: add the areas you work in.
2. **Settings, Preferences**: add property types, or press *Add standard types*.
3. **Team**: add managers, sales and accounts staff. Each person signs in with the email and password the owner gives them.
4. Add sellers, listings and buyers as usual.

For a sample business to explore, set `SEED_DEMO_DATA=true` on an empty database. Every demo account then uses the password `nivaas123` (owner@nivaas.app, priya@nivaas.app, rohan@nivaas.app, accounts@nivaas.app).

### Tests

```bash
cd backend && uv run pytest
cd frontend && npx tsc --noEmit && npm run lint
```

## What is inside

**Inventory.** Properties with type, configuration, areas, floor, furnishing, amenities and three price points (asking, expected and the lowest acceptable, which only authorised roles can see). Every price and status change is kept in a history. Possible duplicates are flagged on entry. Listings appear as cards or as price pins on a map, each with a photo gallery and full screen viewer.

**Localities.** A Vadodara master with zones, PIN codes, coordinates, sub localities, Gujarati and Hindi spoken names, and nearby links that the matching engine uses to suggest close alternatives. Everything is editable from settings and nothing about places is hardcoded in forms.

**People.** One contact record can be a buyer, a seller and a partner at the same time, so the same phone number never becomes two records. Buyers can hold several requirements, each with budget, area, localities, configuration, timeline and must haves.

**Smart matching.** Matching runs both ways. A new property is scored against every active requirement, and a new requirement against all live stock. Each match explains itself with a breakdown of budget, location, configuration, size, type, timeline and amenities, respects must haves, and can be shortlisted, shared or dismissed. Weights are tuned in settings.

**Pipeline.** A five step customer journey (New lead, Talking, Showing, Negotiating, Converted) with one tap next steps, undo, drag and drop on wide screens, and a separate list of lost leads that can be revived. The same journey shows on every buyer's profile. Also a daily follow up list (overdue, today, upcoming), a weekly site visit planner with outcome logging, and a deal board from interest to closing with negotiation rounds charted over time.

**Brokerage.** Expected, received and pending brokerage per deal, partner shares, employee incentives and the net amount to the company, with payments recorded against each deal.

**WhatsApp.** A shared inbox on the official Meta WhatsApp Cloud API. Unknown numbers that write in become leads automatically, every message lands on the customer timeline, and template messages are available for first contact. Without API keys the inbox runs in sandbox mode so the whole flow can be tried safely.

**Owner dashboard and analytics.** Live KPIs, business momentum, the lead funnel, demand against supply by zone, a leaderboard, and a full analytics page with date range, zone, locality, type, transaction and employee filters, a locality heat map, price per square foot by area, source conversion and a team table.

**Vaastu AI (assistant).** Ask by voice or text in Gujarati, Hindi or English, for example "આ મહિને કેટલી પ્રોપર્ટી વેચાઈ?" or "Show 2 BHK in Gotri under 70 lakh". It reads data only through permission checked functions, answers in the language it was asked in, and never changes anything until the user confirms the proposed action on screen. Speech uses Sarvam (Saarika for listening, Bulbul for speaking) when a key is set, and the browser speech engine otherwise.

**Editing.** Whatever a person can create they can also edit: customer profiles, requirements, leads, follow ups, visits, deals, offers, payments, timeline notes, listings and master data. Everyone can edit their own profile and password. Edits follow the same role and team visibility rules as creation, reassigning work needs the assign permission, and changes land in the audit trail.

**Security.** JWT sign in, role permissions stored in the database so the owner can reshape them, row level visibility by team, an audit trail of every important change, and webhook signature checks for WhatsApp.

## Offline first

The web app keeps working on a weak connection or none at all.

* Every query is cached in IndexedDB and restored on the next visit, so screens open instantly and stay readable offline.
* Changes made offline go into an outbox in IndexedDB, are applied to the screen right away, and replay in order once the network returns. A pill in the top bar shows the connection and how many changes are waiting.
* Each queued change carries an idempotency key. The API stores the first response for that key, so a retried request never creates a duplicate record.

## Configuration

All settings live in `backend/.env`. See `backend/.env.example` for the full list.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Defaults to SQLite. For Postgres run `uv sync --extra postgres` and use `postgresql+psycopg://user:pass@host/db` |
| `JWT_SECRET` | Change before going live |
| `CORS_ORIGINS` | Only needed when the web app calls the API directly from another origin |
| `SARVAM_API_KEY` | Turns on Sarvam speech to text and text to speech |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` | Meta Cloud API credentials. Leave empty for sandbox mode |
| `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` | Webhook verification and signature check. The webhook lives at `/api/whatsapp/webhook` |
| `SEED_DEMO_DATA` | `false` for a clean installation |
| `OWNER_EMAIL`, `OWNER_PASSWORD` | Sign in for the first owner account |

API keys stay on the server and never reach the browser.

## Project layout

```
backend/app
  core/        settings, database, security, permissions, row scope, idempotency
  models/      SQLAlchemy tables grouped by area
  schemas/     request and response shapes
  services/    business logic: matching, analytics, whatsapp, assistant, finance
  api/routes/  one small router per area, mounted under /api
  seed/        Vadodara master data and the demo business

frontend/src
  app/         routes (the signed in app lives under (app))
  features/    one folder per screen with its own small components
  components/  shared UI, charts, motion helpers and the app shell
  lib/         API client, offline outbox, query persistence, formatting
  types/       API types
```

## Sample photos

The demo listings use 95 real estate photos from Wikimedia Commons, stored in `frontend/public/placeholders` so they load offline. Each is used under its Creative Commons licence. Authors, licences and source links are listed in `frontend/public/placeholders/CREDITS.md`, and the credit also shows in the full screen photo viewer. The property form accepts photo links and can fill in a sample set for any property type.

## Deploying a demo

The API runs on Render and the web app on Vercel, both on free plans.

1. **Render**: New, then Blueprint, then pick this repo. `render.yaml` sets up the `nivaas-api` service. Copy its address once it is live, for example `https://nivaas-api.onrender.com`.
2. **Vercel**: Add New, then Project, then pick this repo. Set Root Directory to `frontend` and add the environment variable `API_ORIGIN` with the Render address. Deploy.

The demo uses SQLite on Render's temporary disk, so the sample data is rebuilt fresh whenever the API restarts or wakes up. The free API sleeps after about 15 minutes idle, so open the site a minute before a demo.
