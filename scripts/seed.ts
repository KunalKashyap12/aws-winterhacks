process.env['DYNAMODB_ENDPOINT'] ??= 'http://localhost:8000';
process.env['AWS_REGION'] ??= 'ap-south-1';

import { seedDemo } from '../backend/src/seed/seedDemo.js';
import { ensureAllLocalTables } from './local-db.js';

async function main(): Promise<void> {
  await ensureAllLocalTables();
  const result = await seedDemo();
  console.log(
    `Seeded Blanket Run demo data: ${String(result.pointsCount)} points, ${String(result.sheltersCount)} shelters, ${String(result.bundlesCount)} bundles.`,
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
