# SardiShield — Architecture

## System Overview

SardiShield is an event-driven serverless coordination platform built on AWS SAM, API Gateway HTTP API v2, AWS Lambda (`nodejs22.x`), and Amazon DynamoDB with DynamoDB Streams.

```mermaid
flowchart LR
  Web["React + Vite SPA<br/>(Frostline Ops)"] -->|HTTPS JSON| Api["API Gateway HTTP API v2<br/>(CORS + Throttling)"]
  Api -->|"GET /dashboard"| DashFn["DashboardFunction"]
  Api -->|"GET /events"| EventsFn["EventsFunction"]
  Api -->|"POST /claims/*"| ClaimsFn["ClaimsFunction"]
  Api -->|"GET /bundles/*/alternatives"| BundlesFn["BundlesFunction"]
  Api -->|"PATCH /shelters/*/needs<br/>POST /points/*/bundles<br/>POST /admin/reset-demo"| AdminFn["AdminFunction"]

  DashFn -->|Scan| DDB[("Amazon DynamoDB<br/>Points / Shelters / Bundles / Events")]
  EventsFn -->|Query FEED| DDB
  ClaimsFn -->|TransactWriteItems| DDB
  BundlesFn -->|Get + Scan| DDB
  AdminFn -->|TransactWriteItems| DDB

  DDB -->|"Shelters Stream<br/>(NEW_AND_OLD_IMAGES)"| StreamFn["StreamReconcileFunction<br/>(Bisect + MaxRetry 3)"]
  StreamFn -->|Query shelterId-index<br/>+ TransactWriteItems| DDB
  StreamFn -->|OnFailure| DLQ["SQS Dead-Letter Queue"]
  DLQ -->|ApproximateNumberOfMessagesVisible >= 1| Alarm["CloudWatch Alarm"]
```

## How We Prevent Double-Claims and Over-Reservation

Every state-changing operation that touches more than one record executes inside a single DynamoDB `TransactWriteItems` call, always paired with an `Events` `Put` so the audit log can never diverge from table state.

1. **Bundle exclusivity (`POST /claims`)**:
   - Item 0 updates the `Bundles` item with `ConditionExpression: "#status = :available"`.
   - Under `N` concurrent claim requests for the same `bundleId`, DynamoDB serializes the conditional writes and **at most one** succeeds. The remaining `N - 1` fail with `TransactionCanceledException` (`CancellationReasons[0].Code === "ConditionalCheckFailed"`), which the handler maps to HTTP `409` with `code: "BUNDLE_UNAVAILABLE"`.
2. **Shelter capacity invariant (`remaining = needs - reserved`)**:
   - DynamoDB condition expressions cannot perform arithmetic across attributes, so `Shelters` stores `remaining` explicitly alongside `needs` and `reserved`.
   - Every write path uses centralized expressions in `backend/src/domain/shelterExpressions.ts` to update `reserved` and `remaining` in lockstep.
   - Item 1 of the claim transaction enforces `ConditionExpression: "attribute_exists(shelterId) AND remaining.#t >= :qty"`. If concurrent claims exhaust a shelter's remaining need, `CancellationReasons[1]` fails and returns HTTP `409` with `code: "SHELTER_NEED_EXCEEDED"` plus up to 3 Haversine-sorted alternative shelters.
3. **Idempotent retries**:
   - Every `TransactWriteCommand` supplies a deterministic `ClientRequestToken` derived from the operation and client `requestId`, preventing duplicate reservations on network retries.
4. **Mid-route shelter need drops (`AT_RISK` reconciliation)**:
   - Admin need updates (`PATCH /shelters/{shelterId}/needs`) atomically adjust `needs` and `remaining` (allowing `remaining` to become negative as the over-subscription signal).
   - The `Shelters` DynamoDB Stream triggers `StreamReconcileFunction`, which invokes the pure `planReconcile()` planner to flag the newest `CLAIMED` bundles as `AT_RISK` until the deficit is covered (or un-flag `AT_RISK` bundles if needs are raised again).
   - `AT_RISK` bundles cannot be delivered directly; volunteers see a sticky alert banner with one-tap `REASSIGN` (4-item atomic transaction moving the reservation to an alternative shelter) or `RELEASE`.
