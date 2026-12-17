# Architectural & Engineering Decisions

This document records assumptions, verified API/infrastructure details, and dependency choices made during the build of **Blanket Run**.

## 1. Environment & Local Development Decisions

- **DynamoDB Local via Java JAR (`-sharedDb`)**: Docker is not installed on the local development machine, while OpenJDK 17 is available. `scripts/local-db.ts` downloads the official AWS DynamoDB Local archive (`https://s3.us-west-2.amazonaws.com/dynamodb-local/dynamodb_local_latest.zip`) into `.local/dynamodb/` (gitignored) and launches `DynamoDBLocal.jar -sharedDb -port 8000` so all clients share a single local instance regardless of dummy AWS credentials.
- **Local API Adapter (`scripts/local-api.ts`)**: AWS SAM CLI is not installed on the local development machine. Per Section 3.1 ("`sam local start-api` pointed at DynamoDB Local or a documented equivalent"), `scripts/local-api.ts` runs a lightweight Node `http` server on port `3001` that converts HTTP requests into API Gateway HTTP API v2 (`APIGatewayProxyEventV2`) payloads and invokes the exact production Lambda handlers in `backend/src/handlers/`.
- **Single-Source Table Schema (`packages/shared/src/dbSchema.ts`)**: Table names, key schemas, and GSI definitions are defined once in `packages/shared` and consumed by `scripts/local-db.ts` (and integration tests) to prevent drift with `template.yaml`.

## 2. Data Model & Consistency Decisions

- **Single `FEED` Partition Key in `Events`**: All audit events use `pk = "FEED"` and `sk = "<ISO timestamp>#<uuid>"` with a 7-day TTL (`expiresAt`). At pilot scale (a single city's winter relief coordination), write throughput is well within a single DynamoDB partition's 1,000 WCU limit and enables a single `Query` with `ScanIndexForward: false` for the live activity feed. For multi-city or high-throughput scale, this would be sharded by `cityId` or time bucket (`FEED#YYYY-MM-DD`).
- **Trust-Based Volunteer Identity**: Volunteers choose a callsign (2–24 chars) and receive a client-generated UUID (`volunteerId`) stored in `localStorage`. Ownership on `release`, `deliver`, and `reassign` is enforced server-side via DynamoDB `ConditionExpression` on `claimedBy = :volunteerId`. Amazon Cognito is the documented upgrade path for production multi-group deployments.
- **Idempotency via `ClientRequestToken`**: All `TransactWriteCommand` calls pass a deterministic `ClientRequestToken` derived from the client-supplied `requestId` (capped to 36 chars), ensuring network retries are idempotent.

## 3. Verified AWS / SAM Details

- **Lambda Runtime**: `nodejs22.x` (latest LTS Node.js runtime supported by AWS Lambda), bundled with SAM `BuildMethod: esbuild` (`Target: es2022`, `@aws-sdk/*` marked external as it is included in the `nodejs22.x` runtime).
- **Stream Error Handling**: `Shelters` DynamoDB Stream event source mapping uses `BisectBatchOnFunctionError: true`, `MaximumRetryAttempts: 3`, and `DestinationConfig.OnFailure.Destination` pointing to an SQS DLQ, monitored by a CloudWatch Alarm (`ApproximateNumberOfMessagesVisible >= 1`).

## 4. Dependencies

*(Updated as packages are installed and versions are resolved.)*
