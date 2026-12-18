# SardiShield

Real-time winter relief coordination platform for volunteer blanket and jacket distribution (Delhi NCR cold wave pilot). Built with TypeScript, React + Vite, Tailwind CSS ("Frostline Ops" dark UI), AWS SAM, API Gateway HTTP API v2, AWS Lambda (`nodejs22.x`), and Amazon DynamoDB + DynamoDB Streams.

## Architecture & Consistency Design

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the Mermaid system diagram and detailed walkthrough of how `TransactWriteItems`, `remaining = needs - reserved` expressions, `ClientRequestToken` idempotency, and DynamoDB Stream `AT_RISK` reconciliation prevent double-claims and over-reservation.

## Local Development

Prerequisites: **Node.js 22+**, **npm 10+**, and **Java 17+** (for DynamoDB Local). No Docker or AWS account is required to run locally.

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start DynamoDB Local (terminal 1):**
   Downloads the official AWS DynamoDB Local archive into `.local/dynamodb/` on first run and creates the 4 tables (`Points`, `Shelters`, `Bundles`, `Events`) from `packages/shared/src/dbSchema.ts`:
   ```bash
   npm run dev:db
   ```
3. **Seed demo data (terminal 2):**
   ```bash
   npm run seed
   ```
4. **Start the local API server (terminal 2):**
   Wraps the exact Lambda handlers from `backend/src/handlers/` on `http://localhost:3001`:
   ```bash
   npm run dev:api
   ```
   Default dev admin key: `blanket-run-dev-admin-key-2026`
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

## Verification Commands

- `npm run typecheck` — Strict TypeScript check across all workspaces (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- `npm run lint` — ESLint strict type-checked rules (`no-console`, no `any`, no `!`).
- `npm test` — Backend unit + DynamoDB Local integration tests and frontend Vitest suite.
- `npm run build` — Builds `packages/shared`, `backend`, and `frontend` production bundle.
- `npm run concurrency` — Fires 25 concurrent claims at one bundle and concurrent claims against a capacity-limited shelter, verifying 1 winner, 24 `BUNDLE_UNAVAILABLE` 409s, and all invariants.

## AWS Deployment (SAM + Amplify Hosting)

1. **Deploy Backend (AWS SAM):**

   ```bash
   sam build
   sam deploy --guided
   ```

   Set parameters when prompted:
   - `AdminKey`: secret key (min 16 chars) required in `x-admin-key` for `/shelters/*/needs`, `/points/*/bundles`, `/admin/bundles/*/release`, and `/admin/reset-demo`.
   - `AllowedOrigin`: your AWS Amplify app URL (e.g. `https://main.<app-id>.amplifyapp.com`).
   - `DemoMode`: `'true'` to enable `POST /admin/reset-demo`, or `'false'` for production.
     Note the `HttpApiUrl` output.

2. **Deploy Frontend (AWS Amplify Hosting):**
   - Connect the repository in the AWS Amplify Console; it will use `amplify.yml` at the repo root.
   - Set environment variable `VITE_API_URL` to the `HttpApiUrl` output from `sam deploy`.
   - Deploy and update `AllowedOrigin` in your SAM stack if needed.

## Honest Limitations (Pilot Scope)

- **Trust-based volunteer identity:** Volunteers pick a callsign (2–24 chars) paired with a client-generated UUID in `localStorage`. Ownership is enforced server-side via DynamoDB `claimedBy` conditions, but there is no login/password; Amazon Cognito is the upgrade path for production.
- **Polling instead of WebSockets:** The frontend polls `/dashboard` and `/events` every 5 seconds (paused when the tab is hidden). Upgrading to API Gateway WebSockets or AppSync Events would provide sub-second push updates.
- **Single `FEED` partition key:** All audit events share `pk = "FEED"`, which is well within single-partition throughput for a city-level pilot; multi-city scale would shard by `cityId` or date bucket.

## 3-Minute Demo Script

1. **Seed & Open Ops Board:** Run `npm run seed` and open `http://localhost:5173`. Enter callsign `Frost-01`. Point out the 4 stats tiles (170 blankets, 56 jackets in stock vs 210 / 85 needed).
2. **Claim & Deliver:** Claim `b_hk_01` (20 blankets) for `Yamuna Bank Night Shelter`. Show `My Runs` and the live Activity Feed updating.
3. **Trigger `AT_RISK` & One-Tap Reassign:** Open `/admin`, enter admin key `blanket-run-dev-admin-key-2026`, and drop `Nizamuddin Shelter` blanket need below its reserved amount after claiming a bundle for it. Within ~1s, `dev:stream` flags the claim `AT_RISK` and the sticky red banner appears. Click **REASSIGN** and move the bundle to an alternative shelter in one tap.
4. **Prove Concurrency Safety:** Run `npm run concurrency` in the terminal to show 25 simultaneous `POST /claims` requests yielding **1** HTTP 200 and **24** HTTP 409 `BUNDLE_UNAVAILABLE` responses with all invariants intact.
