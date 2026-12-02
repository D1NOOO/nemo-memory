import { randomUUID } from 'node:crypto';
import { appendFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import isBlockedLetterText from './letter-filter.js';

const maxBodyBytes = 4096;
const maxLetterLength = 600;
const dataPath = '/var/lib/nemo-garden';
const auditPath = `${dataPath}/submissions.jsonl`;
const database = new DatabaseSync(`${dataPath}/remembrances.sqlite`);
database.exec('CREATE TABLE IF NOT EXISTS remembrances (visitor TEXT PRIMARY KEY) WITHOUT ROWID');
const addRemembrance = database.prepare('INSERT INTO remembrances (visitor) VALUES (?) ON CONFLICT DO NOTHING');
const hasRemembrance = database.prepare('SELECT 1 FROM remembrances WHERE visitor = ?');
const countRemembrances = database.prepare('SELECT COUNT(*) AS count FROM remembrances');

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

async function handleLetter(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return sendJson(response, 405, { result: 'method_not_allowed' });
  }
  const contentType = request.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') return sendJson(response, 415, { result: 'invalid' });

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size <= maxBodyBytes) chunks.push(chunk);
  }
  if (size > maxBodyBytes) return sendJson(response, 413, { result: 'invalid' });

  let text;
  try {
    text = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.text;
  } catch {
    return sendJson(response, 400, { result: 'invalid' });
  }
  if (typeof text !== 'string' || text.length > maxLetterLength || !text.trim()) {
    return sendJson(response, 400, { result: 'invalid' });
  }

  const result = isBlockedLetterText(text) ? 'blocked' : 'accepted';
  const date = Date.now();
  const id = randomUUID();
  const clientIp = request.headers['x-nemo-client-ip'];
  const record = {
    id,
    time: new Date(date).toISOString(),
    ip: isIP(clientIp) ? clientIp : request.socket.remoteAddress,
    userAgent: request.headers['user-agent']?.slice(0, 512) ?? null,
    result,
  };

  try {
    await appendFile(auditPath, `${JSON.stringify(record)}\n`, { mode: 0o600, flush: true });
  } catch (error) {
    console.error('Could not save letter audit record:', error.code);
    return sendJson(response, 503, { result: 'unavailable' });
  }

  return result === 'blocked'
    ? sendJson(response, 422, { result })
    : sendJson(response, 201, { result, id, date });
}

function handleRemembrance(request, response) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    return sendJson(response, 405, { result: 'method_not_allowed' });
  }
  let visitor = request.headers.cookie?.match(/(?:^|;\s*)nemo_remembrance=([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})(?:;|$)/)?.[1];
  if (request.method === 'POST') {
    if (request.headers['content-type'] !== 'application/json') return sendJson(response, 415, { result: 'invalid' });
    request.resume();
    if (!visitor) return sendJson(response, 409, { result: 'cookie_required' });
    addRemembrance.run(visitor);
  } else if (!visitor) {
    visitor = randomUUID();
    response.setHeader('Set-Cookie', `nemo_remembrance=${visitor}; Path=/api/remembrances; Max-Age=31536000; HttpOnly; SameSite=Lax`);
  }
  return sendJson(response, 200, {
    count: countRemembrances.get().count,
    remembered: Boolean(hasRemembrance.get(visitor)),
  });
}

async function routeRequest(request, response) {
  const path = request.url.split('?')[0];
  if (path === '/api/letters') return handleLetter(request, response);
  if (path === '/api/remembrances') return handleRemembrance(request, response);
  return sendJson(response, 404, { result: 'not_found' });
}

createServer({ requestTimeout: 15000 }, (request, response) => {
  routeRequest(request, response).catch((error) => {
    console.error('Could not process garden request:', error.code);
    if (!response.destroyed) sendJson(response, 500, { result: 'unavailable' });
  });
}).listen(3000, '0.0.0.0');
