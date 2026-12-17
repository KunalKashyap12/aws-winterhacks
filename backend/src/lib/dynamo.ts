import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { getEnv } from './env.js';

let cachedClient: DynamoDBClient | undefined;
let cachedDocClient: DynamoDBDocumentClient | undefined;

export function getDynamoClient(): DynamoDBClient {
  if (cachedClient) {
    return cachedClient;
  }
  const env = getEnv();
  const isLocal = Boolean(env.DYNAMODB_ENDPOINT);
  cachedClient = new DynamoDBClient({
    region: env.AWS_REGION,
    ...(env.DYNAMODB_ENDPOINT ? { endpoint: env.DYNAMODB_ENDPOINT } : {}),
    ...(isLocal
      ? {
          credentials: {
            accessKeyId: process.env['AWS_ACCESS_KEY_ID'] ?? 'local',
            secretAccessKey: process.env['AWS_SECRET_ACCESS_KEY'] ?? 'local',
          },
        }
      : {}),
  });
  return cachedClient;
}

export function getDocClient(): DynamoDBDocumentClient {
  if (cachedDocClient) {
    return cachedDocClient;
  }
  cachedDocClient = DynamoDBDocumentClient.from(getDynamoClient(), {
    marshallOptions: {
      removeUndefinedValues: true,
    },
  });
  return cachedDocClient;
}

export function resetDynamoClients(): void {
  cachedClient = undefined;
  cachedDocClient = undefined;
}
