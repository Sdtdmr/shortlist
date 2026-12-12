/**
 * Vercel Node fonksiyonları ile yerel Vite sunucusu arasında ortak HTTP adaptörü.
 * Sadece standart Node req/res API'si kullanılır.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleGame, handleParent, handleReveal, handleState, type Ctx, type Result } from './handlers.js';
import { SetupError } from './config.js';

export type RouteName = 'state' | 'game' | 'reveal' | 'parent';

const routes: Record<RouteName, (ctx: Ctx) => Promise<Result>> = {
  state: () => handleState(),
  game: handleGame,
  reveal: handleReveal,
  parent: handleParent,
};

const MAX_BODY = 64 * 1024;

async function readBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  // Vercel gövdeyi kendisi ayrıştırır; yerelde akıştan okuruz.
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : {};
    return (req.body ?? {}) as Record<string, unknown>;
  }
  if (req.method === 'GET' || req.method === 'HEAD') return {};
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new Error('body_too_large');
    chunks.push(chunk as Buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

export async function runRoute(name: RouteName, req: IncomingMessage, res: ServerResponse) {
  let result: Result;
  try {
    let body: Record<string, unknown>;
    try {
      body = await readBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
    } catch {
      result = { status: 400, body: { error: 'Geçersiz istek.' } };
      return send(res, result);
    }
    result = await routes[name]({ method: req.method || 'GET', body });
  } catch (err) {
    if (err instanceof SetupError) {
      console.error(`[api/${name}]`, err.message);
      return send(res, { status: 503, body: { error: err.message, code: 'setup' } });
    }
    // Hata mesajları cinsiyet içermez; yalnızca teknik açıklama loglanır.
    console.error(`[api/${name}]`, err instanceof Error ? err.message : 'bilinmeyen hata');
    result = { status: 500, body: { error: 'Bir şeyler ters gitti, birazdan tekrar dene. 🙏' } };
  }
  send(res, result);
}

function send(res: ServerResponse, result: Result) {
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.end(JSON.stringify(result.body));
}
