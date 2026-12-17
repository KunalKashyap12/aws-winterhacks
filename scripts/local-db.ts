import { spawn, execFileSync } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import {
  CreateTableCommand,
  DescribeTableCommand,
  DynamoDBClient,
  ResourceNotFoundException,
  UpdateTimeToLiveCommand,
  type AttributeDefinition,
  type GlobalSecondaryIndex,
  type KeySchemaElement,
} from '@aws-sdk/client-dynamodb';
import { DB_TABLES, type TableDefinition } from '@blanket-run/shared';

const DYNAMODB_LOCAL_URL =
  'https://s3.us-west-2.amazonaws.com/dynamodb-local/dynamodb_local_latest.zip';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const LOCAL_DB_DIR = resolve(SCRIPT_DIR, '..', '.local', 'dynamodb');
const ZIP_PATH = resolve(LOCAL_DB_DIR, 'dynamodb_local_latest.zip');
const JAR_PATH = resolve(LOCAL_DB_DIR, 'DynamoDBLocal.jar');
const LIB_PATH = resolve(LOCAL_DB_DIR, 'DynamoDBLocal_lib');

export const LOCAL_DYNAMO_ENDPOINT =
  process.env['DYNAMODB_ENDPOINT'] ?? 'http://localhost:8000';

export function createLocalDynamoClient(endpoint = LOCAL_DYNAMO_ENDPOINT): DynamoDBClient {
  return new DynamoDBClient({
    region: process.env['AWS_REGION'] ?? 'ap-south-1',
    endpoint,
    credentials: {
      accessKeyId: 'local',
      secretAccessKey: 'local',
    },
  });
}

async function ensureDynamoDbLocalJar(): Promise<void> {
  if (existsSync(JAR_PATH)) {
    return;
  }

  mkdirSync(LOCAL_DB_DIR, { recursive: true });
  console.log(`Downloading DynamoDB Local from ${DYNAMODB_LOCAL_URL}...`);
  const res = await fetch(DYNAMODB_LOCAL_URL);
  if (!res.ok || !res.body) {
    throw new Error(`Failed to download DynamoDB Local: ${String(res.status)} ${res.statusText}`);
  }

  const nodeStream = Readable.fromWeb(res.body);
  await pipeline(nodeStream, createWriteStream(ZIP_PATH));

  console.log(`Extracting DynamoDB Local to ${LOCAL_DB_DIR}...`);
  if (process.platform === 'win32') {
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `Expand-Archive -Path '${ZIP_PATH}' -DestinationPath '${LOCAL_DB_DIR}' -Force`,
      ],
      { stdio: 'inherit' },
    );
  } else {
    execFileSync('unzip', ['-o', ZIP_PATH, '-d', LOCAL_DB_DIR], { stdio: 'inherit' });
  }

  if (!existsSync(JAR_PATH)) {
    throw new Error(`DynamoDBLocal.jar not found at ${JAR_PATH} after extraction`);
  }
}

async function waitForDynamoReady(client: DynamoDBClient, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await client.send(new DescribeTableCommand({ TableName: '__ping__' }));
      return;
    } catch (err) {
      if (err instanceof ResourceNotFoundException) {
        return;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  throw new Error(`DynamoDB Local did not become ready within ${String(timeoutMs)}ms`);
}

async function ensureTable(client: DynamoDBClient, def: TableDefinition): Promise<void> {
  try {
    await client.send(new DescribeTableCommand({ TableName: def.defaultTableName }));
    return;
  } catch (err) {
    if (!(err instanceof ResourceNotFoundException)) {
      throw err;
    }
  }

  const attrMap = new Map<string, 'S' | 'N'>();
  attrMap.set(def.partitionKey.name, def.partitionKey.type);
  if (def.sortKey) {
    attrMap.set(def.sortKey.name, def.sortKey.type);
  }
  for (const gsi of def.globalSecondaryIndexes ?? []) {
    attrMap.set(gsi.partitionKey.name, gsi.partitionKey.type);
    if (gsi.sortKey) {
      attrMap.set(gsi.sortKey.name, gsi.sortKey.type);
    }
  }

  const AttributeDefinitions: AttributeDefinition[] = [...attrMap.entries()].map(
    ([AttributeName, AttributeType]) => ({ AttributeName, AttributeType }),
  );

  const KeySchema: KeySchemaElement[] = [
    { AttributeName: def.partitionKey.name, KeyType: 'HASH' },
    ...(def.sortKey ? [{ AttributeName: def.sortKey.name, KeyType: 'RANGE' as const }] : []),
  ];

  const GlobalSecondaryIndexes: GlobalSecondaryIndex[] | undefined =
    def.globalSecondaryIndexes?.map((gsi) => ({
      IndexName: gsi.indexName,
      KeySchema: [
        { AttributeName: gsi.partitionKey.name, KeyType: 'HASH' },
        ...(gsi.sortKey ? [{ AttributeName: gsi.sortKey.name, KeyType: 'RANGE' as const }] : []),
      ],
      Projection: { ProjectionType: 'ALL' },
    }));

  await client.send(
    new CreateTableCommand({
      TableName: def.defaultTableName,
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions,
      KeySchema,
      ...(GlobalSecondaryIndexes ? { GlobalSecondaryIndexes } : {}),
      ...(def.streamViewType
        ? { StreamSpecification: { StreamEnabled: true, StreamViewType: def.streamViewType } }
        : {}),
    }),
  );

  if (def.ttlAttribute) {
    await client.send(
      new UpdateTimeToLiveCommand({
        TableName: def.defaultTableName,
        TimeToLiveSpecification: {
          AttributeName: def.ttlAttribute,
          Enabled: true,
        },
      }),
    );
  }

  console.log(`Created table: ${def.defaultTableName}`);
}

export async function ensureAllLocalTables(client = createLocalDynamoClient()): Promise<void> {
  for (const table of DB_TABLES) {
    await ensureTable(client, table);
  }
}

async function main(): Promise<void> {
  await ensureDynamoDbLocalJar();

  console.log('Starting DynamoDB Local on port 8000...');
  const child = spawn(
    'java',
    [`-Djava.library.path=${LIB_PATH}`, '-jar', JAR_PATH, '-sharedDb', '-port', '8000'],
    { cwd: LOCAL_DB_DIR, stdio: 'inherit' },
  );

  const client = createLocalDynamoClient();
  await waitForDynamoReady(client);
  await ensureAllLocalTables(client);
  console.log('DynamoDB Local is ready with all 4 tables.');

  const shutdown = (): void => {
    child.kill('SIGTERM');
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
