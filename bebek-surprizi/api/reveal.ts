import type { IncomingMessage, ServerResponse } from 'node:http';
import { runRoute } from '../server/http.js';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return runRoute('reveal', req, res);
}
