# BLANKET RUN: Build Specification

> You are a senior full-stack and cloud engineer. Build the project described below end to end, to production-grade quality. Read this entire file before writing any code.

---

## 0. Agent Operating Rules (non-negotiable)

### 0.1 No hallucination

- Never invent APIs, package names, CLI flags, SAM/CloudFormation properties or AWS SDK method signatures. If you are not 100% sure, **verify in the official documentation** (AWS docs, SAM docs, npm registry, library docs) using your browsing or search tools before using it.
- If something cannot be verified, say so explicitly in your reply and choose the most conservative documented alternative. Do not guess.
- Never claim something works or passes unless you actually ran it and saw the output. Paste real command output when reporting results. Never fabricate test results.
- If a requirement in this file is ambiguous or contradicts itself, stop and ask one precise question. Do not silently assume. Record every assumption you do make in `docs/DECISIONS.md`.
- Do not pin dependency versions from memory. Install with the package manager, then check the resolved versions. Use current stable releases.

### 0.2 Code quality

- **Production-level code only.** No placeholder logic, no `TODO` stubs, no commented-out code, no dead code, no mock data outside the seed module, no `console.log` (use the structured logger).
- **DRY.** Any logic used twice lives in one place. Types and validation schemas are shared between frontend and backend through `packages/shared`. Never duplicate them.
- **TypeScript strict everywhere**: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. No `any`, no unchecked `as` casts, no non-null assertions (`!`) without a justification comment.
- Small files, single responsibility, explicit names. Handlers are thin. Business logic lives in `domain/`. Infrastructure access lives in `lib/`.
- Validate all external input (HTTP bodies, path/query params, environment variables, API responses on the frontend) with Zod at the boundary. Everything past the boundary is typed and trusted.
- Errors: a typed `AppError` hierarchy with stable machine-readable `code` values. Never leak stack traces or internals to clients. Log them server-side with a request id.
- Do not add a dependency unless it clearly earns its place. List every dependency and its reason in `docs/DECISIONS.md`.
- Comments explain **why**, never **what**.

### 0.3 Process

- Work through the phases in Section 12 in order. After each phase, run `typecheck`, `lint` and `test`, fix every failure, and report the real results.
- Start with Phase 0: write `docs/PLAN.md` (architecture, file tree, task list). Then proceed without waiting unless you hit a blocking question.
- Commit-sized, focused changes. Do not refactor unrelated files.

---

## 1. Product Overview

**Blanket Run** is a real-time coordination platform for a volunteer group that collects donated blankets and jackets and delivers them to shelters during winter (context: Delhi NCR cold waves).

Three things must always be visible and correct:

1. **What each collection point has** (stock of blankets and jackets).
2. **What each shelter still needs** (live, remaining need).
3. **Which pickups volunteers have claimed** (who, what, for which shelter, status).

### 1.1 The hard problem (this is the core of the project)

> Keep stock accurate when **two volunteers claim the same bundle**, or when **a shelter's needs change mid-route**.

The system must make these states **impossible**, not merely unlikely:

- A bundle claimed by two volunteers.
- A shelter's reserved quantity exceeding its need through concurrent claims.
- Stock/need numbers drifting out of sync after a release, reassignment, delivery or need edit.

And it must **gracefully recover** when a shelter's need drops below what is already reserved: affected volunteers are warned immediately and offered a one-tap reassignment to the best alternative shelter.

Every architectural choice below exists to solve this. Do not weaken it.

---

## 2. Scope

### In scope (MVP, must be complete and polished)

1. Live dashboard: collection point stock, shelter needs, claim board, activity feed, summary stats.
2. Volunteer identity (callsign, no password): claim, release, deliver, reassign.
3. Atomic claim with conflict handling (409 plus alternatives).
4. Admin console: edit shelter needs, add donated bundles, reset demo data.
5. Automatic AT_RISK detection and recovery when needs change.
6. Seed and reset tooling, concurrency test script, README with architecture diagram.

### Out of scope (do NOT build)

Real map tiles or turn-by-turn routing, SMS/email/push, payments, full user accounts or Cognito, multi-tenant support, i18n, native mobile apps.

---

## 3. Fixed Tech Stack

| Layer    | Choice                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------- |
| Language | TypeScript (strict) everywhere                                                                            |
| Frontend | React + Vite, React Router, TanStack Query, Tailwind CSS, Zod                                             |
| API      | **API Gateway HTTP API** to **AWS Lambda** (Node.js, latest Lambda-supported LTS runtime; verify in docs) |
| Database | **Amazon DynamoDB** (on-demand), **DynamoDB Streams** enabled on Shelters                                 |
| IaC      | **AWS SAM** (`template.yaml`), esbuild build method                                                       |
| SDK      | AWS SDK v3 (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`)                                          |
| Logging  | AWS Lambda Powertools Logger                                                                              |
| Testing  | Vitest (unit and integration), plus a standalone concurrency test script                                  |
| Tooling  | ESLint, Prettier, npm workspaces                                                                          |

Fonts are self-hosted via `@fontsource` packages. **No external CDNs** at runtime.

### 3.1 Local development (everything must run on this machine)

- **Database:** DynamoDB Local (verify the current recommended setup in the docs; Docker or the downloadable jar). A script creates the four tables and the GSI locally using the same key schema as `template.yaml`. Derive both from one source of truth where practical so they cannot drift.
- **API:** run the handlers locally, either with `sam local start-api` pointed at DynamoDB Local or a documented equivalent. Verify the exact flags and environment-variable mechanism in the docs.
- **Stream reconcile locally:** Lambda event source mappings do not fire locally. Provide a **dev-only** script `scripts/local-stream-poller.ts` that reads the Shelters stream from DynamoDB Local (verify the DynamoDB Streams client API in the docs) and invokes the **same** stream handler code used in production. It must not contain duplicated business logic and must not be bundled into the Lambda artifacts.
- **Frontend:** `npm run dev` with `VITE_API_URL` pointing at the local API.
- Provide root scripts: `npm run dev:db`, `dev:api`, `dev:stream`, `dev:web`, `seed`. Document all of them in the README.

---

## 4. Repository Structure

```
blanket-run/
├── template.yaml                 # SAM: tables, API, functions, stream, DLQ, alarms
├── package.json                  # npm workspaces root + shared scripts
├── tsconfig.base.json
├── packages/
│   └── shared/                   # Zod schemas, domain types, constants, error codes
│       └── src/
├── backend/
│   ├── src/
│   │   ├── handlers/             # thin Lambda entrypoints (one per route group + stream)
│   │   ├── domain/               # claims, shelters, bundles, reconcile, alternatives
│   │   ├── lib/                  # dynamo client, http helpers, errors, logger, env, auth
│   │   └── seed/                 # seed data + seedDemo() (shared by script and admin reset)
│   └── test/
├── frontend/
│   └── src/
│       ├── app/                  # router, providers, layout
│       ├── features/             # dashboard, claims, shelters, bundles, admin, activity
│       ├── components/           # design-system primitives
│       ├── lib/                  # api client, identity, formatters, hooks
│       └── styles/
├── scripts/
│   ├── seed.ts
│   └── concurrency-test.ts
└── docs/
    ├── PLAN.md
    ├── DECISIONS.md
    └── ARCHITECTURE.md
```

---

## 5. Data Model (DynamoDB)

All tables: `PAY_PER_REQUEST`, point-in-time recovery enabled, server-side encryption on.

### 5.1 `Points`

PK `pointId` (S). Attributes: `name`, `area`, `lat`, `lng`.

### 5.2 `Shelters` (Streams: `NEW_AND_OLD_IMAGES`)

PK `shelterId` (S). Attributes:

- `name`, `area`, `lat`, `lng`
- `needs`: map `{ blanket: N, jacket: N }`, the total outstanding need
- `reserved`: map, quantity currently held by active claims (CLAIMED or AT_RISK)
- `remaining`: map, **always equal to `needs - reserved`**
- `delivered`: map, cumulative delivered quantity
- `updatedAt` (ISO string)

**Why `remaining` is stored:** DynamoDB condition expressions cannot do arithmetic, so `needs - reserved >= qty` cannot be checked in a condition. The invariant `remaining = needs - reserved` is therefore maintained by **every** write path using update-expression arithmetic. Centralise these update expressions in one module (`domain/shelterExpressions.ts`) so the invariant cannot be broken by a stray write.

### 5.3 `Bundles`

PK `bundleId` (S). Attributes:

- `pointId`, `itemType` (`blanket` | `jacket`), `qty` (N, positive integer)
- `status`: `AVAILABLE | CLAIMED | AT_RISK | DELIVERED`
- `claimedBy` (volunteerId), `claimedByName`, `shelterId`, `claimedAt`, `flaggedAt`, `deliveredAt`
- `createdAt`, `updatedAt`
- **GSI `shelterId-index`**: PK `shelterId`, SK `claimedAt`. It is sparse: releasing a claim REMOVEs `shelterId`, `claimedBy`, `claimedByName`, `claimedAt`, `flaggedAt`.

### 5.4 `Events` (activity feed and audit log)

PK `pk` (S, constant `"FEED"`), SK `sk` (S, `<ISO timestamp>#<uuid>`). Attributes: `type`, `actorName`, `payload` (structured map, never pre-formatted text), `expiresAt` (TTL, 7 days). Event types: `BUNDLE_ADDED`, `BUNDLE_CLAIMED`, `CLAIM_RELEASED`, `CLAIM_REASSIGNED`, `BUNDLE_DELIVERED`, `SHELTER_NEEDS_UPDATED`, `CLAIM_FLAGGED_AT_RISK`, `CLAIM_UNFLAGGED`. A single constant partition key is acceptable at this scale; document that trade-off in `DECISIONS.md`.

---

## 6. Consistency Design (the heart of the system)

All mutations that touch more than one item use **`TransactWriteItems`**, always including an `Events` Put so the audit log can never disagree with the state. Always set `ReturnValuesOnConditionCheckFailure: ALL_OLD` on each item so failures can be attributed precisely. Always pass a `ClientRequestToken` derived from the client-supplied request id so network retries are idempotent (handle `IdempotentParameterMismatchException`).

### 6.1 Claim: `POST /claims`

Transaction items:

1. **Bundle** Update: set `status = CLAIMED`, `claimedBy`, `claimedByName`, `shelterId`, `claimedAt`. Condition: `status = AVAILABLE`.
2. **Shelter** Update: `reserved.<type> = reserved.<type> + :qty`, `remaining.<type> = remaining.<type> - :qty`. Condition: `attribute_exists(shelterId) AND remaining.<type> >= :qty`.
3. **Event** Put.

On `TransactionCanceledException`, map `CancellationReasons[i]` to a domain error:

- index 0 failed: `BUNDLE_UNAVAILABLE`
- index 1 failed: `SHELTER_NEED_EXCEEDED`

Return HTTP **409** with `{ code, message, alternatives }`. Alternatives are computed by the same function used in 6.5.

### 6.2 Release: `POST /claims/{bundleId}/release`

Bundle: status to `AVAILABLE`, REMOVE claim attributes. Condition: `claimedBy = :volunteerId AND status IN (CLAIMED, AT_RISK)`. Shelter: `reserved -= qty`, `remaining += qty`. Event.

### 6.3 Deliver: `POST /claims/{bundleId}/deliver`

Allowed only from `CLAIMED` (an `AT_RISK` bundle must first be reassigned or released). Bundle: `status = DELIVERED`, `deliveredAt`. Condition: `claimedBy = :volunteerId AND status = CLAIMED`. Shelter: `needs -= qty`, `reserved -= qty`, `delivered += qty` (so `remaining` is unchanged), condition `reserved.<type> >= :qty`. Event.

### 6.4 Reassign: `POST /claims/{bundleId}/reassign`

Single transaction of 4 items: Bundle (`shelterId = :new`, `status = CLAIMED`, clear `flaggedAt`; condition `claimedBy = :volunteerId AND shelterId = :old AND status IN (CLAIMED, AT_RISK)`), old Shelter release, new Shelter reserve (condition `remaining >= qty`), Event.

### 6.5 Alternatives: `GET /bundles/{bundleId}/alternatives`

Shelters other than the current one with `remaining[type] >= qty`, sorted by haversine distance from the bundle's collection point, top 3, each with `distanceKm` and `remaining`. Pure function in `domain/alternatives.ts`, unit tested.

### 6.6 Shelter needs update: `PATCH /shelters/{id}/needs` (admin)

Atomic update: `needs.<type> = :n`, `remaining.<type> = :n - reserved.<type>` (arithmetic of a value minus a path is valid in an UpdateExpression; verify in the docs). `remaining` may become negative. That is the **over-subscription signal**. Event.

### 6.7 AT_RISK reconciliation (DynamoDB Stream Lambda)

Triggered by Shelters stream. In the handler, skip cheaply unless a new image has any `remaining.<type> < 0` or an old image had one. Then run `reconcileShelter(shelterId, itemType)`, which must be **idempotent**, since stream delivery is at-least-once:

- `deficit = -remaining`.
- Query `shelterId-index` for that shelter and type, status in (CLAIMED, AT_RISK).
- `atRiskQty` = sum of qty of bundles already AT_RISK.
- If `deficit > atRiskQty`: flag additional CLAIMED bundles, **newest claim first**, until covered. Conditional update `status = CLAIMED` to `AT_RISK`, set `flaggedAt`, emit `CLAIM_FLAGGED_AT_RISK`.
- If `deficit < atRiskQty` (need was raised again): un-flag the most recently flagged AT_RISK bundles back to CLAIMED while coverage stays at or above the deficit; emit `CLAIM_UNFLAGGED`.
- The algorithm is a pure planning function (`planReconcile(...)` returning a list of flag/unflag operations) separated from I/O, so it is trivially unit tested.

Event source mapping config: `BisectBatchOnFunctionError`, bounded `MaximumRetryAttempts`, an SQS dead-letter destination, and a CloudWatch alarm on the DLQ.

### 6.8 Invariants (must be asserted in tests)

For every shelter and item type, at all times:

1. `remaining = needs - reserved`
2. `reserved = sum(qty of bundles with shelterId = this and status IN (CLAIMED, AT_RISK) and itemType = type)`
3. A bundle has `claimedBy` set **iff** its status is CLAIMED or AT_RISK (DELIVERED keeps history fields).
4. Under N concurrent claims on one bundle, **exactly one** succeeds.

---

## 7. API Specification

Base: HTTP API, JSON only. All responses include `requestId`. Errors: `{ error: { code, message, details? }, requestId }`. Success responses are validated against shared Zod schemas in tests. Set `Cache-Control: no-store` on reads.

| Method | Path                               | Auth      | Purpose                                                          |
| ------ | ---------------------------------- | --------- | ---------------------------------------------------------------- |
| GET    | `/dashboard`                       | none      | points, shelters, bundles, summary stats, serverTime             |
| GET    | `/events?limit=`                   | none      | latest activity (default 30, max 100)                            |
| POST   | `/claims`                          | volunteer | `{ bundleId, shelterId, volunteerId, volunteerName, requestId }` |
| POST   | `/claims/{bundleId}/release`       | volunteer | `{ volunteerId, requestId }`                                     |
| POST   | `/claims/{bundleId}/deliver`       | volunteer | `{ volunteerId, requestId }`                                     |
| POST   | `/claims/{bundleId}/reassign`      | volunteer | `{ volunteerId, newShelterId, requestId }`                       |
| GET    | `/bundles/{bundleId}/alternatives` | none      | best other shelters                                              |
| PATCH  | `/shelters/{shelterId}/needs`      | admin     | `{ needs: { blanket, jacket } }` (non-negative integers)         |
| POST   | `/points/{pointId}/bundles`        | admin     | add a donated bundle                                             |
| POST   | `/admin/reset-demo`                | admin     | reseed (only when `DEMO_MODE=true`)                              |

**Identity model:** volunteers have no password. The frontend generates a `volunteerId` (UUID) stored in `localStorage` plus a chosen callsign. Ownership is enforced server-side through DynamoDB conditions on `claimedBy`. Document honestly in the README that this is trust-based identity appropriate for a volunteer pilot, and that Cognito is the upgrade path. **Admin routes** require header `x-admin-key`, compared in constant time (`timingSafeEqual`) against a SAM `NoEcho` parameter. Never log the key.

**Platform hygiene:** API Gateway throttling configured; CORS restricted to an `AllowedOrigin` SAM parameter plus `http://localhost:5173`; least-privilege IAM per function (explicit table ARNs and actions, no `*`); structured JSON logs with correlation id; per-route log retention set; environment variables validated with Zod at cold start.

---

## 8. Frontend Specification

### 8.1 Routes

- `/` Ops Board (dashboard, main experience)
- `/runs` My Runs (the volunteer's claims; also a panel on `/` for desktop)
- `/admin` Admin console (admin key kept in `sessionStorage`, never `localStorage`)

### 8.2 Ops Board layout (desktop, 3 columns + header)

- **Header:** BLANKET RUN wordmark, `LIVE` indicator (pulsing dot plus "synced Ns ago"), volunteer callsign chip, link to Admin.
- **Stats strip:** four tiles: _In stock_, _Claimed_, _Delivered_, _Open need_, with animated number transitions (CSS only).
- **Left: Collection Points.** One card per point: name, area, and per-item stock meters (blankets, jackets) showing available quantity, plus a list of its AVAILABLE bundles with a `CLAIM` button each.
- **Center: Claim Board.** Kanban-style lanes: `AVAILABLE`, `CLAIMED`, `AT_RISK`, `DELIVERED`. Bundle cards show id, item type icon, qty, origin point, and claimer callsign.
- **Right: Shelters.** One card per shelter: name, area, and a **segmented need bar** per item type (delivered / reserved / remaining), numeric breakdown in mono font, and an "oversubscribed" visual state if `remaining < 0`.
- **Bottom or side: Activity Feed.** Reverse-chronological events rendered from structured payloads, with relative timestamps.
- **Mobile (< 768px):** bottom tab bar switching between Points, Board, Shelters, Feed; the AT_RISK banner stays sticky above everything.

### 8.3 Key flows

1. **First visit:** modal "Enter your callsign" (2 to 24 chars, validated). Generates and stores `volunteerId`.
2. **Claim:** `CLAIM` opens a drawer, "Assign to which shelter?". Eligible shelters (remaining >= qty) are listed by distance; ineligible ones are shown disabled with the reason. Confirm sends `POST /claims` with a fresh `requestId` (reused only if the same attempt is retried). The button is disabled while pending. **No optimistic updates** for claims: show a pending state, then reconcile from the server response and a dashboard refetch.
3. **Conflict (409):** a `ConflictDialog` with copy specific to `BUNDLE_UNAVAILABLE` ("Another volunteer just claimed this bundle") or `SHELTER_NEED_EXCEEDED` ("This shelter no longer needs that many"), listing the returned alternatives with one-tap claim.
4. **AT_RISK:** sticky red banner "Shelter X now needs only N. Your bundle may be undeliverable", with a `REASSIGN` button opening the alternatives drawer (data from `/alternatives`) and a `RELEASE` option.
5. **My Runs:** the volunteer's active claims with `DELIVER`, `REASSIGN`, `RELEASE`, plus a small delivered-history count.
6. **Admin:** per-shelter, per-item steppers to edit needs (shows resulting `remaining` and a warning preview if it would create over-subscription and how many claims would be flagged); "Add donated bundle" form (point, item type, qty); "Reset demo data" with a confirm dialog.

### 8.4 Data layer

- Typed API client: all responses parsed with the shared Zod schemas; a single `ApiError` class carrying `code`, `status`, `requestId`.
- TanStack Query: `/dashboard` and `/events` with `refetchInterval: 5000`, paused when the tab is hidden; mutations invalidate affected queries. Keep server state in Query only. No duplicate global store.
- Derived values (totals, per-point stock, per-shelter percentages) live in pure, unit-tested selector functions.

---

## 9. Design System: "Frostline Ops"

**Feel:** a winter mission-control console. Technical, calm, precise, a little cinematic. Think satellite ground station on a freezing night. **Dark theme only.**

### 9.1 Tokens (define as CSS variables and map in the Tailwind config)

| Token                    | Value                   |
| ------------------------ | ----------------------- |
| `--bg`                   | `#070B12`               |
| `--surface`              | `#0D1420`               |
| `--surface-2`            | `#121C2B`               |
| `--border`               | `#1E2B3E`               |
| `--text`                 | `#E6EEF8`               |
| `--text-dim`             | `#8DA2BC`               |
| `--ice` (primary accent) | `#5CE1FF`               |
| `--ice-glow`             | `rgba(92,225,255,0.35)` |
| `--available`            | `#4ADE80`               |
| `--claimed`              | `#FBBF24`               |
| `--at-risk`              | `#FB4B6B`               |
| `--delivered`            | `#7C8CA5`               |

Verify every text/background pair meets WCAG AA contrast.

### 9.2 Typography

Headings and body: **Space Grotesk**. All numbers, ids, labels and timestamps: **JetBrains Mono** (tabular numerals). Uppercase micro-labels with letter spacing (e.g. `STOCK`, `REMAINING`).

### 9.3 Visual language

- Page background: `--bg` with a faint dot grid and a soft radial frost glow (ice-blue) at the top; a very subtle falling-snow particle layer rendered with CSS or canvas at low opacity, disabled under `prefers-reduced-motion` and capped for performance.
- Cards: `--surface`, 1px `--border`, 12px radius, thin ice-colored top highlight line, hover raises border color to ice with a soft glow.
- Status pills: small mono uppercase with a colored dot. AT_RISK pulses (CSS animation, reduced-motion safe).
- Segmented bars with crisp 2px gaps; numbers always shown beside bars, never color-only.
- Buttons: primary = ice outline with glow fill on hover; destructive = at-risk color; clear `:focus-visible` rings.
- Micro-interactions: count-up on stat tiles, slide-in for new feed items, shake on conflict dialog open. All under 250ms and disabled for reduced motion.
- Empty, loading (skeletons, not spinners) and error states designed for every panel.

### 9.4 Accessibility

Full keyboard operation, visible focus, ARIA labels on icon buttons, `aria-live="polite"` region for toasts and feed updates, dialogs trap focus and restore it, no information conveyed by color alone.

---

## 10. Seed Data (exact, deterministic)

Fictional demo data using approximate Delhi NCR coordinates. Label the app "Demo data" in the footer.

**Points:** `p_hauzkhas` Hauz Khas Community Hall (28.5494, 77.2001), `p_saket` Saket Collection Desk (28.5245, 77.2066), `p_lajpat` Lajpat Nagar Market Office (28.5677, 77.2432).

**Shelters** (needs blanket / jacket): `s_yamuna` Yamuna Bank Night Shelter (28.6230, 77.2670) 60 / 20; `s_sarai` Sarai Kale Khan Shelter (28.5878, 77.2590) 40 / 30; `s_kashmere` Kashmere Gate Shelter (28.6676, 77.2284) 80 / 10; `s_nizamuddin` Nizamuddin Shelter (28.5880, 77.2500) 30 / 25. Initial `reserved` and `delivered` are 0, `remaining = needs`.

**Bundles** (`bundleId`: type qty):

- Hauz Khas: `b_hk_01` blanket 20, `b_hk_02` blanket 15, `b_hk_03` jacket 10, `b_hk_04` blanket 10, `b_hk_05` jacket 5
- Saket: `b_sk_01` blanket 25, `b_sk_02` jacket 12, `b_sk_03` blanket 10, `b_sk_04` jacket 8, `b_sk_05` blanket 30
- Lajpat: `b_lj_01` blanket 40, `b_lj_02` jacket 15, `b_lj_03` blanket 12, `b_lj_04` jacket 6, `b_lj_05` blanket 8

All start `AVAILABLE`. (Totals: 170 blankets, 56 jackets in stock vs 210 / 85 needed, so demand intentionally exceeds supply.) `seedDemo()` must be idempotent: clear then rewrite, safe to run repeatedly.

---

## 11. Testing Requirements

- **Unit (Vitest):** `planReconcile` (flag, unflag, idempotency, exact-cover edge cases), `alternatives` (sorting, filtering, ties), transaction builders (correct expressions and condition strings), selectors, and Zod schemas.
- **Integration:** run the domain functions against DynamoDB Local (verify setup in docs) or an equivalent documented approach. Cover claim, release, deliver, reassign, needs-update plus stream reconcile, asserting all invariants in 6.8 after each operation.
- **`scripts/concurrency-test.ts`:** fires N (default 25) simultaneous `POST /claims` at one bundle against the local API. Asserts exactly one 200 and N-1 409s with code `BUNDLE_UNAVAILABLE`, then fetches state and asserts invariants. Prints a clear summary table. This script is also used live in the demo.
- A second scenario in the same script: many volunteers claiming **different** bundles for one shelter with limited remaining need. Total reserved must never exceed need.
- Frontend: tests for the API client error mapping, selectors, and the conflict-dialog flow.

---

## 12. Phased Execution Plan

**Phase 0: Plan.** Write `docs/PLAN.md`, `docs/DECISIONS.md` skeleton. Verify unfamiliar docs (SAM esbuild build, HTTP API CORS and throttling, DynamoDB stream event filtering and failure handling, `TransactWriteItems` semantics).
**Phase 1: Foundation.** npm workspaces, tsconfig, ESLint/Prettier, `packages/shared` (schemas, types, error codes, constants).
**Phase 2: Infrastructure.** `template.yaml` with tables, GSI, stream, DLQ and alarm, HTTP API, functions with least-privilege roles, parameters (`AdminKey`, `AllowedOrigin`, `DemoMode`). Validate with `sam validate` and `sam build`.
**Phase 3: Backend domain.** `lib/` then `domain/` then handlers. Claim path first (it is the riskiest piece), then release, deliver, reassign, needs update, alternatives, reconcile and the stream handler.
**Phase 4: Backend verification.** Unit and integration tests, seed module and script, concurrency script. Everything green before touching the frontend.
**Phase 5: Frontend foundation.** Design tokens, Tailwind config, fonts, primitives (Card, Pill, Meter, SegmentedBar, Dialog, Drawer, Toast, Skeleton), API client, providers, identity.
**Phase 6: Screens.** Ops Board, claim flow with conflict handling, AT_RISK banner and reassign, My Runs, Activity feed, Admin console.
**Phase 7: Polish.** Responsive layouts, empty/error/loading states, accessibility pass, reduced-motion handling, performance check (no unnecessary re-renders; memoise selectors).
**Phase 8: Document.** Run the concurrency script against the local API, write README and `docs/ARCHITECTURE.md` (including a Mermaid architecture diagram and a "How we prevent double-claims" section).

---

## 13. Definition of Done

- [ ] `npm run typecheck`, `lint`, `test`, `build` all pass with real, reported output.
- [ ] The concurrency script proves exactly-one-winner against the local API.
- [ ] Reducing a shelter's need below its reserved quantity flags the right claims AT_RISK within seconds, and one-tap reassignment restores consistent numbers.
- [ ] Raising the need again un-flags claims correctly.
- [ ] Invariants in 6.8 hold after every operation, including repeated stream deliveries.
- [ ] No `any`, no duplicated logic, no dead code, no `console.log`, no secrets in the repo.
- [ ] The UI matches Section 9, is responsive down to 360px wide, and passes a keyboard-only walkthrough.
- [ ] README includes setup, architecture diagram, the consistency design, honest limitations (trust-based volunteer identity, polling instead of WebSockets, single feed partition), and the 3-minute demo script below.

---
