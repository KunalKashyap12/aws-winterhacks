import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';

process.env['DYNAMODB_ENDPOINT'] ??= 'http://localhost:8000';
process.env['AWS_REGION'] ??= 'ap-south-1';
process.env['ADMIN_KEY'] ??= 'blanket-run-dev-admin-key-2026';
process.env['DEMO_MODE'] ??= 'true';

const PORT = Number(process.env['API_PORT'] ?? 3001);
const ALLOWED_ORIGIN = process.env['ALLOWED_ORIGIN'] ?? 'http://localhost:5173';

async function readBody(req: IncomingMessage): Promise<string | undefined> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer));
  }
  if (chunks.length === 0) {
    return undefined;
  }
  return Buffer.concat(chunks).toString('utf8');
}

function buildApiGatewayEvent(
  req: IncomingMessage,
  url: URL,
  pathParameters: Record<string, string>,
  body: string | undefined,
): APIGatewayProxyEventV2 {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === 'string') {
      headers[k] = v;
    } else if (Array.isArray(v)) {
      headers[k] = v.join(',');
    }
  }

  const queryStringParameters: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    queryStringParameters[key] = value;
  });

  return {
    version: '2.0',
    routeKey: `${req.method ?? 'GET'} ${url.pathname}`,
    rawPath: url.pathname,
    rawQueryString: url.search.slice(1),
    headers,
    queryStringParameters,
    pathParameters,
    requestContext: {
      accountId: 'local',
      apiId: 'local-api',
      domainName: 'localhost',
      domainPrefix: 'localhost',
      http: {
        method: req.method ?? 'GET',
        path: url.pathname,
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: headers['user-agent'] ?? 'local',
      },
      requestId: randomUUID(),
      routeKey: `${req.method ?? 'GET'} ${url.pathname}`,
      stage: '$default',
      time: new Date().toISOString(),
      timeEpoch: Date.now(),
    },
    ...(body !== undefined ? { body } : {}),
    isBase64Encoded: false,
  };
}

function writeCorsHeaders(res: ServerResponse): void {
  res.setHeader('access-control-allow-origin', ALLOWED_ORIGIN);
  res.setHeader('access-control-allow-methods', 'GET,POST,PATCH,OPTIONS');
  res.setHeader('access-control-allow-headers', 'Content-Type,x-admin-key,x-user-role');
  res.setHeader('access-control-max-age', '600');
}

function sendLambdaResult(res: ServerResponse, result: APIGatewayProxyStructuredResultV2): void {
  writeCorsHeaders(res);
  res.statusCode = result.statusCode ?? 200;
  for (const [k, v] of Object.entries(result.headers ?? {})) {
    res.setHeader(k, String(v));
  }
  res.end(result.body ?? '');
}

async function main(): Promise<void> {
  const [
    { handler: dashboardHandler },
    { handler: eventsHandler },
    { handler: claimsHandler },
    { handler: bundlesHandler },
    { handler: adminHandler },
  ] = await Promise.all([
    import('../backend/src/handlers/dashboard.js'),
    import('../backend/src/handlers/events.js'),
    import('../backend/src/handlers/claims.js'),
    import('../backend/src/handlers/bundles.js'),
    import('../backend/src/handlers/admin.js'),
  ]);

  const server = createServer((req, res) => {
    void (async () => {
      if (req.method === 'OPTIONS') {
        writeCorsHeaders(res);
        res.statusCode = 204;
        res.end();
        return;
      }

      const url = new URL(req.url ?? '/', `http://localhost:${String(PORT)}`);
      const method = (req.method ?? 'GET').toUpperCase();
      const path = url.pathname;
      const body = await readBody(req);

      let result: APIGatewayProxyStructuredResultV2 | undefined;

      if (method === 'GET' && path === '/dashboard') {
        result = await dashboardHandler(buildApiGatewayEvent(req, url, {}, body));
      } else if (method === 'GET' && path === '/events') {
        result = await eventsHandler(buildApiGatewayEvent(req, url, {}, body));
      } else if (method === 'POST' && path === '/claims') {
        result = await claimsHandler(buildApiGatewayEvent(req, url, {}, body));
      } else if (
        method === 'POST' &&
        /^\/claims\/([^/]+)\/(release|deliver|reassign)$/.test(path)
      ) {
        const match = /^\/claims\/([^/]+)\/(release|deliver|reassign)$/.exec(path);
        const bundleId = decodeURIComponent(match?.[1] ?? '');
        result = await claimsHandler(buildApiGatewayEvent(req, url, { bundleId }, body));
      } else if (method === 'GET' && /^\/bundles\/([^/]+)\/alternatives$/.test(path)) {
        const match = /^\/bundles\/([^/]+)\/alternatives$/.exec(path);
        const bundleId = decodeURIComponent(match?.[1] ?? '');
        result = await bundlesHandler(buildApiGatewayEvent(req, url, { bundleId }, body));
      } else if (method === 'PATCH' && /^\/shelters\/([^/]+)\/needs$/.test(path)) {
        const match = /^\/shelters\/([^/]+)\/needs$/.exec(path);
        const shelterId = decodeURIComponent(match?.[1] ?? '');
        result = await adminHandler(buildApiGatewayEvent(req, url, { shelterId }, body));
      } else if (method === 'POST' && /^\/points\/([^/]+)\/bundles$/.test(path)) {
        const match = /^\/points\/([^/]+)\/bundles$/.exec(path);
        const pointId = decodeURIComponent(match?.[1] ?? '');
        result = await adminHandler(buildApiGatewayEvent(req, url, { pointId }, body));
      } else if (method === 'POST' && /^\/admin\/bundles\/([^/]+)\/release$/.test(path)) {
        const match = /^\/admin\/bundles\/([^/]+)\/release$/.exec(path);
        const bundleId = decodeURIComponent(match?.[1] ?? '');
        result = await adminHandler(buildApiGatewayEvent(req, url, { bundleId }, body));
      } else if (method === 'POST' && path === '/admin/reset-demo') {
        result = await adminHandler(buildApiGatewayEvent(req, url, {}, body));
      }

      if (!result) {
        writeCorsHeaders(res);
        res.statusCode = 404;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            error: { code: 'NOT_FOUND', message: `Route not found: ${method} ${path}` },
            requestId: randomUUID(),
          }),
        );
        return;
      }

      sendLambdaResult(res, result);
    })().catch((err: unknown) => {
      console.error('Local API error:', err);
      writeCorsHeaders(res);
      res.statusCode = 500;
      res.end(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Local server error' } }));
    });
  });

  server.listen(PORT, () => {
    console.log(`SardiShield local API listening at http://localhost:${String(PORT)}`);
    console.log(`DynamoDB endpoint: ${process.env['DYNAMODB_ENDPOINT'] ?? ''}`);
    console.log(`Demo admin key: ${process.env['ADMIN_KEY'] ?? ''}`);
  });
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
