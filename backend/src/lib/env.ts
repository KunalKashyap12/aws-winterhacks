import { z } from 'zod';

const EnvSchema = z.object({
  POINTS_TABLE: z.string().min(1).default('blanket-run-points'),
  SHELTERS_TABLE: z.string().min(1).default('blanket-run-shelters'),
  BUNDLES_TABLE: z.string().min(1).default('blanket-run-bundles'),
  EVENTS_TABLE: z.string().min(1).default('blanket-run-events'),
  DYNAMODB_ENDPOINT: z.url().optional(),
  AWS_REGION: z.string().min(1).default('ap-south-1'),
  ADMIN_KEY: z.string().min(1).optional(),
  DEMO_MODE: z.enum(['true', 'false']).default('false'),
  LOG_LEVEL: z.enum(['DEBUG', 'INFO', 'WARN', 'ERROR']).default('INFO'),
});

export type EnvConfig = z.infer<typeof EnvSchema>;

let cachedEnv: EnvConfig | undefined;

export function getEnv(): EnvConfig {
  if (cachedEnv) {
    return cachedEnv;
  }
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = undefined;
}
