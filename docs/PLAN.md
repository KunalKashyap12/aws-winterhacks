# Blanket Run — Implementation Plan

## 1. Architecture Overview

Blanket Run is a real-time winter relief coordination platform built on an event-driven serverless architecture:

- **Frontend (`frontend/`)**: React + Vite + TypeScript (strict) + Tailwind CSS + TanStack Query + React Router + Zod. Self-hosted Space Grotesk & JetBrains Mono fonts (`@fontsource`), dark-only "Frostline Ops" design system.
- **Shared (`packages/shared/`)**: Single source of truth for Zod schemas, TypeScript domain types, constants, error codes, and DynamoDB table/GSI schema definitions.
- **Backend (`backend/`)**: AWS Lambda handlers (`nodejs22.x`) behind API Gateway HTTP API v2, using `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`, and `@aws-lambda-powertools/logger`.
  - `handlers/`: Thin Lambda entrypoints validating input with Zod and delegating to `domain/`.
  - `domain/`: Pure business logic, DynamoDB transaction builders, `shelterExpressions.ts`, `alternatives.ts`, `reconcile.ts` (`planReconcile`), and `reconcileService.ts`.
  - `lib/`: DynamoDB document client, HTTP response/error helpers, `AppError` hierarchy, Powertools logger, Zod-validated env config, constant-time admin key check.
  - `seed/`: Deterministic Delhi NCR demo seed data and idempotent `seedDemo()`.
- **Infrastructure (`template.yaml`)**: AWS SAM template defining 4 DynamoDB tables (`Points`, `Shelters` with `NEW_AND_OLD_IMAGES` stream, `Bundles` with sparse GSI `shelterId-index`, `Events` with TTL), HTTP API v2 with CORS & throttling, least-privilege IAM per Lambda, `esbuild` bundling, SQS DLQ, and CloudWatch DLQ alarm.
- **Local Dev Tooling (`scripts/`)**:
  - `local-db.ts`: Downloads/starts DynamoDB Local (Java) and creates tables from the shared schema definition.
  - `local-api.ts`: Local HTTP server adapting Node `http` requests to API Gateway HTTP API v2 events and invoking the exact Lambda handlers (for environments without Docker/SAM CLI).
  - `local-stream-poller.ts`: Polls DynamoDB Local `Shelters` stream via `@aws-sdk/client-dynamodb-streams` and invokes the exact production stream handler.
  - `seed.ts`: CLI wrapper around `seedDemo()`.
  - `concurrency-test.ts`: Fires N simultaneous claims on one bundle + concurrent claims on a capacity-limited shelter, asserting invariants.

## 2. File Tree

```text
blanket-run/
├── template.yaml
├── package.json
├── tsconfig.base.json
├── eslint.config.mjs
├── .prettierrc
├── .gitignore
├── packages/
│   └── shared/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           ├── constants.ts
│           ├── errors.ts
│           ├── schemas.ts
│           └── dbSchema.ts
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── lib/
│   │   │   ├── env.ts
│   │   │   ├── logger.ts
│   │   │   ├── errors.ts
│   │   │   ├── dynamo.ts
│   │   │   ├── http.ts
│   │   │   └── auth.ts
│   │   ├── domain/
│   │   │   ├── shelterExpressions.ts
│   │   │   ├── alternatives.ts
│   │   │   ├── transactions.ts
│   │   │   ├── claims.ts
│   │   │   ├── shelters.ts
│   │   │   ├── bundles.ts
│   │   │   ├── dashboard.ts
│   │   │   ├── events.ts
│   │   │   ├── reconcile.ts
│   │   │   └── reconcileService.ts
│   │   ├── seed/
│   │   │   ├── data.ts
│   │   │   └── seedDemo.ts
│   │   └── handlers/
│   │       ├── dashboard.ts
│   │       ├── events.ts
│   │       ├── claims.ts
│   │       ├── bundles.ts
│   │       ├── admin.ts
│   │       └── streamReconcile.ts
│   └── test/
│       ├── unit/
│       │   ├── planReconcile.test.ts
│       │   ├── alternatives.test.ts
│       │   ├── transactions.test.ts
│       │   └── schemas.test.ts
│       └── integration/
│           └── workflows.test.ts
├── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── styles/
│       │   └── tokens.css
│       ├── lib/
│       │   ├── api.ts
│       │   ├── identity.ts
│       │   ├── formatters.ts
│       │   └── selectors.ts
│       ├── components/
│       │   ├── Card.tsx
│       │   ├── Pill.tsx
│       │   ├── Meter.tsx
│       │   ├── SegmentedBar.tsx
│       │   ├── Dialog.tsx
│       │   ├── Drawer.tsx
│       │   ├── Toast.tsx
│       │   ├── Skeleton.tsx
│       │   └── SnowOverlay.tsx
│       ├── features/
│       │   ├── auth/CallsignModal.tsx
│       │   ├── dashboard/
│       │   │   ├── Header.tsx
│       │   │   ├── StatsStrip.tsx
│       │   │   ├── PointsPanel.tsx
│       │   │   ├── ClaimBoard.tsx
│       │   │   └── SheltersPanel.tsx
│       │   ├── claims/
│       │   │   ├── ClaimDrawer.tsx
│       │   │   ├── ConflictDialog.tsx
│       │   │   ├── AtRiskBanner.tsx
│       │   │   ├── ReassignDrawer.tsx
│       │   │   └── MyRunsPage.tsx
│       │   ├── activity/ActivityFeed.tsx
│       │   └── admin/AdminPage.tsx
│       ├── app/
│       │   ├── providers.tsx
│       │   ├── Layout.tsx
│       │   └── App.tsx
│       └── test/
│           ├── api.test.ts
│           ├── selectors.test.ts
│           └── conflictDialog.test.tsx
├── scripts/
│   ├── package.json
│   ├── tsconfig.json
│   ├── local-db.ts
│   ├── local-api.ts
│   ├── local-stream-poller.ts
│   ├── seed.ts
│   └── concurrency-test.ts
├── docs/
│   ├── PLAN.md
│   ├── DECISIONS.md
│   └── ARCHITECTURE.md
└── README.md
```

## 3. Phased Task List

- **Phase 0**: Plan (`docs/PLAN.md`, `docs/DECISIONS.md`) & doc verification.
- **Phase 1**: Root npm workspaces, strict `tsconfig.base.json`, ESLint v9 flat config, Prettier, `packages/shared`.
- **Phase 2**: `template.yaml` with 4 tables, GSI, stream, SQS DLQ, CloudWatch alarm, HTTP API, 6 Lambda functions, least-privilege IAM, parameters.
- **Phase 3**: Backend `lib/`, `domain/`, `seed/`, `handlers/`.
- **Phase 4**: DynamoDB Local setup, backend unit & integration tests, `seed.ts`, `local-api.ts`, `local-stream-poller.ts`.
- **Phase 5**: Frontend tokens, Tailwind config, `@fontsource` fonts, UI primitives, API client, providers, identity.
- **Phase 6**: Ops Board, Claim/Conflict/Reassign flows, AT_RISK banner, My Runs, Activity Feed, Admin Console.
- **Phase 7**: Responsive polish (360px+), empty/loading/error states, WCAG AA contrast, keyboard nav, reduced motion, frontend tests.
- **Phase 8**: Run `concurrency-test.ts` against local API, write `docs/ARCHITECTURE.md` and `README.md`, final full verification.
