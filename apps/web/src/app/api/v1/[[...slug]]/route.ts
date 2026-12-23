import { createApp } from '@streamsphere/api/dist/app';
import { IncomingMessage, ServerResponse } from 'http';
import { Socket } from 'net';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

let cachedApp: ReturnType<typeof createApp> | null = null;
function getExpressApp() {
  if (!cachedApp) cachedApp = createApp();
  return cachedApp;
}

async function handleRequest(req: Request): Promise<Response> {
  const app = getExpressApp();
  const url = new URL(req.url);
  const fullPath = url.pathname + url.search;
  const bodyBuffer = req.method === 'GET' || req.method === 'HEAD'
    ? Buffer.alloc(0)
    : Buffer.from(await req.arrayBuffer());

  return new Promise<Response>((resolve, reject) => {
    const socket = new Socket();
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    Object.defineProperty(socket, 'remoteAddress', { value: clientIp, configurable: true });
    const incoming = new IncomingMessage(socket);
    incoming.method = req.method;
    incoming.url = fullPath;

    req.headers.forEach((value, key) => {
      incoming.headers[key.toLowerCase()] = value;
    });

    if (bodyBuffer.length > 0) {
      incoming.push(bodyBuffer);
    }
    incoming.push(null);

    const res = new ServerResponse(incoming);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: any, ...args: any[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return origWrite(chunk, ...args);
    }) as any;

    res.end = ((chunk?: any, ...args: any[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const headers = new Headers();
      const rawHeaders = res.getHeaders();
      for (const [k, v] of Object.entries(rawHeaders)) {
        if (v === undefined) continue;
        if (Array.isArray(v)) {
          for (const item of v) headers.append(k, String(item));
        } else {
          headers.set(k, String(v));
        }
      }
      const status = res.statusCode || 200;
      const body = status === 204 || status === 304 ? null : Buffer.concat(chunks);
      resolve(new Response(body, { status, headers }));
      return origEnd(chunk, ...args);
    }) as any;

    res.on('error', reject);
    app(incoming as any, res as any);
  });
}

export async function GET(req: Request) {
  return handleRequest(req);
}
export async function POST(req: Request) {
  return handleRequest(req);
}
export async function PUT(req: Request) {
  return handleRequest(req);
}
export async function PATCH(req: Request) {
  return handleRequest(req);
}
export async function DELETE(req: Request) {
  return handleRequest(req);
}
export async function OPTIONS(req: Request) {
  return handleRequest(req);
}
