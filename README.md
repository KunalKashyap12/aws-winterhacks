# Blanket Run — Delhi NCR Winter Relief Dispatch

Real-time winter relief coordination platform for volunteer blanket and jacket distribution across Delhi NCR night shelters. Built with **TypeScript**, **React + Vite**, **Tailwind CSS**, **AWS SAM**, **API Gateway HTTP API v2**, **AWS Lambda (`nodejs22.x`)**, and **Amazon DynamoDB + DynamoDB Streams**.

---

## Core Problem & How It Works

Coordinating volunteer relief runs during a cold wave has two classic race conditions:

1. **Double-claims on the same donation pack:** Two volunteers tap **Claim** on the same bundle at the same time.
2. **Mid-route shelter changes:** A coordinator lowers a shelter's need (or another delivery arrives) while a volunteer is already en route.

**Blanket Run** solves both with **atomic DynamoDB transactions** (`TransactWriteCommand`) and **DynamoDB Stream reconciliation**:

- Every claim, release, delivery, and reassignment executes atomically across `Bundles`, `Shelters`, and `Events` with `ConditionExpression` guards and `ClientRequestToken` idempotency.
- If a shelter's `remaining = needs - reserved` drops below `0`, the DynamoDB Stream handler (`backend/src/handlers/streamReconcile.ts`) automatically flags the newest excess active claims as `AT_RISK` so volunteers can reassign or release them in one tap.

---

## System Architecture & Flow

```mermaid
flowchart LR
    V["Volunteer / Admin UI\n(React + Vite)"] -->|HTTP API| API["API Gateway HTTP v2\n/ local-api.ts"]
    API --> L1["Lambda Handlers\ndashboard / claims / bundles / admin / events"]
    L1 -->|TransactWriteCommand\nConditionExpression + Idempotency| DDB[("DynamoDB Tables\nPoints · Shelters · Bundles · Events")]
    DDB -->|DynamoDB Stream\nShelters MODIFY| SR["Stream Reconcile Lambda\nstreamReconcile.ts"]
    SR -->|Flag / Unflag AT_RISK| DDB
```

### Bundle State Lifecycle

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE: Seed / Add Bundle
    AVAILABLE --> CLAIMED: Volunteer Claim (TransactWrite)
    CLAIMED --> DELIVERED: Volunteer Deliver (TransactWrite)
    CLAIMED --> AVAILABLE: Volunteer Release / Admin Force-Release
    CLAIMED --> AT_RISK: Shelter need drops below reserved (Stream)
    AT_RISK --> CLAIMED: Need increases (Stream) or Reassigned
    AT_RISK --> AVAILABLE: Volunteer Release / Admin Force-Release
```

---

## Key Features

### Volunteer Experience
- **Home Dispatch Board (`/`)**:
  - Live summary strip (blankets & jackets ready, on the way, delivered, still needed).
  - **1. Pick up (Collection Points)** & **2. Drop off (Shelters)** side-by-side panels with area filters and scroll-locked slide-over drawers (`Show all`).
  - **3. Track: Claim Board** (`Available`, `Claimed`, `At risk`, `Delivered` lanes) + **Recent Activity** feed.
- **My Runs (`/runs`)**: View active claims, mark bundles **Delivered**, **Reassign** `AT_RISK` claims to shelters with open capacity, or **Release** back to stock.
- **Shelter Coverage (`/coverage`)**: Live breakdown of shelter needs, delivered counts, on-the-way reservations, and priority coverage percentages.
- **Fixed Volunteer Roster**: Volunteers sign in by selecting from the 5 fixed profiles (**Aarav**, **Kabir**, **Kunal**, **Meera**, **Rohan**) with persistent `volunteerId` tracking across runs.

### Coordinator / Admin Console (`/admin`)
- **Role-Gated Access**: Volunteers cannot open the Admin Console; coordinators sign in via **Admin Login** in the header (Coordinator PIN: `2026` in demo mode).
- **Live Volunteer Runs**: Track every active `CLAIMED` / `AT_RISK` run (`Depot → Shelter`), spot **Delayed (>45m)** claims, and **Force Release** stuck bundles back to stock (`POST /admin/bundles/:bundleId/release`).
- **High-Priority Shelter Queue**: Ranks shelters by highest remaining deficit and shows which volunteers are currently en route to each shelter.
- **Volunteer Roster & Parcel Trace**: Lists all 5 volunteers with their active (`Going to`) and completed (`Delivered`) parcels.
- **Shelter Needs & Donations**: Adjust shelter blanket/jacket targets, add donated bundles, or reset the demo dataset.

![Blanket Run Admin Console](docs/images/admin-console.png)

---

## Repository Structure

| Path | Purpose |
| --- | --- |
| `packages/shared` | Shared Zod schemas, TypeScript types, error codes, and DynamoDB table definitions (`dbSchema.ts`). |
| `backend` | AWS Lambda handlers (`admin`, `bundles`, `claims`, `dashboard`, `events`, `streamReconcile`), DynamoDB transaction builders, and Vitest unit/integration tests. |
| `frontend` | React 19 + Vite + Tailwind CSS v4 UI (`Home`, `My Runs`, `Shelter Coverage`, `Admin Console`, role-based sign-in). |
| `scripts` | Local DynamoDB runner (`local-db.ts`), local API wrapper (`local-api.ts`), stream poller (`local-stream-poller.ts`), seed script (`seed.ts`), and race-condition test (`concurrency-test.ts`). |
| `docs` | [Architecture](docs/ARCHITECTURE.md), [Design Decisions](docs/DECISIONS.md), and screenshots (`docs/images/`). |
| `template.yaml` | AWS SAM template defining the 4 DynamoDB tables, HTTP API v2 routes, and Lambda functions. |

---

## Local Development

Prerequisites: **Node.js 22+**, **npm 10+**, and **Java 17+** (for DynamoDB Local). No Docker or AWS account is required.

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start DynamoDB Local (terminal 1):**
   Downloads DynamoDB Local into `.local/dynamodb/` on first run and creates the 4 tables (`Points`, `Shelters`, `Bundles`, `Events`):
   ```bash
   npm run dev:db
   ```
3. **Seed demo data (terminal 2):**
   ```bash
   npm run seed
   ```
4. **Start the local API server (terminal 2):**
   Runs the Lambda handlers locally on `http://localhost:3001`:
   ```bash
   npm run dev:api
   ```
5. **Start the local stream poller (terminal 3):**
   Polls the DynamoDB Local `Shelters` stream and invokes `backend/src/handlers/streamReconcile.ts`:
   ```bash
   npm run dev:stream
   ```
6. **Start the frontend (terminal 4):**
   ```bash
   npm run dev:web
   ```
   Open `http://localhost:5173`.

---

## Verification Commands

- `npm run lint` — ESLint strict type-checked rules (`no-console`, no `any`, no `!`).
- `npm run typecheck` — Strict TypeScript check across all workspaces (`shared`, `backend`, `frontend`, `scripts`).
- `npm test` — Backend Vitest unit + DynamoDB Local integration tests (requires `dev:db` running on port `8000`) and frontend Vitest suite.
- `npm run build` — Builds `packages/shared`, `backend`, and `frontend` production bundles.
- `npm run concurrency` — Fires 25 concurrent claims at one bundle and concurrent claims against a capacity-limited shelter, verifying 1 winner, 24 `BUNDLE_UNAVAILABLE` 409s, and all invariants.

---

## AWS Deployment (SAM + Amplify Hosting)

1. **Deploy Backend (AWS SAM):**
   ```bash
   sam build
   sam deploy --guided
   ```
   Set parameters when prompted:
   - `AdminKey`: secret key (min 16 chars) required in `x-admin-key` for admin endpoints when `DemoMode=false`.
   - `AllowedOrigin`: your AWS Amplify app URL (e.g. `https://main.<app-id>.amplifyapp.com`).
   - `DemoMode`: `'true'` to enable `POST /admin/reset-demo` and demo Coordinator PIN mode, or `'false'` for production.
   Note the `HttpApiUrl` output.

2. **Deploy Frontend (AWS Amplify Hosting):**
   - Connect the repository in AWS Amplify Console (uses `amplify.yml` at repo root).
   - Set `VITE_API_URL` to the `HttpApiUrl` output from `sam deploy`.
   - Update `AllowedOrigin` in your SAM stack if needed.

---

## Pilot Scope & Limitations

- **Demo identity & PIN:** Volunteers select from the 5-person roster in `localStorage` and Admin login uses the demo Coordinator PIN (`2026`); Amazon Cognito is the production upgrade path.
- **Polling instead of WebSockets:** The frontend polls `/dashboard` and `/events` every 5 seconds (paused when the tab is hidden). API Gateway WebSockets or AppSync Events would enable sub-second push updates.
- **Single `FEED` partition key:** Audit events share `pk = "FEED"`, suitable for a city-level pilot; multi-city scale would shard by city or date bucket.
