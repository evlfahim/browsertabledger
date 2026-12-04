#!/usr/bin/env node
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Ledger, JsonFileStore, exportLedger, type TabQuery } from '../core/index.js';

const DEFAULT_DB = process.env.BTL_DB ?? './ledger.json';
const PORT = Number(process.env.PORT ?? 4173);

const __dirname = dirname(fileURLToPath(import.meta.url));

function parseQuery(url: URL): TabQuery {
  const q: TabQuery = {};
  for (const key of ['url', 'title', 'tag', 'taskId', 'noteId', 'source', 'session', 'from', 'to'] as const) {
    const v = url.searchParams.get(key);
    if (v) (q as any)[key] = v;
  }
  return q;
}

async function readBody(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch (e: any) { throw new Error(`invalid JSON body: ${e?.message ?? 'parse error'}`); }
}

function sendJSON(res: ServerResponse, status: number, data: unknown) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(body);
}

function sendText(res: ServerResponse, status: number, body: string, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'content-type': type });
  res.end(body);
}

export function createApp(dbPath: string = DEFAULT_DB) {
  const store = new JsonFileStore(dbPath);

  const app = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const path = url.pathname;
      const method = req.method ?? 'GET';
      const ledger = await store.load();

      // ---- static dashboard ----
      if (method === 'GET' && (path === '/' || path === '/index.html')) {
        const candidates = [join(__dirname, 'dashboard.html'), join(__dirname, '..', '..', 'src', 'web', 'dashboard.html')];
        let html: string | null = null;
        for (const c of candidates) { try { html = await readFile(c, 'utf8'); break; } catch {} }
        if (!html) return sendJSON(res, 500, { error: 'dashboard.html not found' });
        return sendText(res, 200, html, 'text/html; charset=utf-8');
      }

      // ---- API ----
      if (path === '/api/tabs' && method === 'GET') {
        const search = url.searchParams.get('search');
        const tabs = search ? ledger.searchTabs(search) : ledger.listTabs(parseQuery(url));
        return sendJSON(res, 200, { tabs });
      }
      if (path === '/api/tabs' && method === 'POST') {
        const body = await readBody(req);
        const tab = ledger.addTab({
          url: body.url, title: body.title, favicon: body.favicon,
          source: body.source, session: body.session, openedAt: body.openedAt,
          tags: Array.isArray(body.tags) ? body.tags : (body.tags ? String(body.tags).split(',').map(s => s.trim()).filter(Boolean) : undefined),
          taskId: body.taskId || undefined, noteId: body.noteId || undefined,
        });
        await store.save(ledger);
        return sendJSON(res, 201, tab);
      }
      const tabMatch = path.match(/^\/api\/tabs\/([^/]+)$/);
      if (tabMatch && method === 'DELETE') {
        const ok = ledger.deleteTab(tabMatch[1]);
        if (!ok) return sendJSON(res, 404, { error: 'unknown tabId' });
        await store.save(ledger);
        return sendJSON(res, 200, { deleted: true });
      }
      const linkMatch = path.match(/^\/api\/tabs\/([^/]+)\/link$/);
      if (linkMatch && method === 'POST') {
        const body = await readBody(req);
        const id = linkMatch[1];
        if (body.unlinkTask) ledger.unlinkTabFromTask(id);
        else if (body.unlinkNote) ledger.unlinkTabFromNote(id);
        else if (body.taskId) ledger.linkTabToTask(id, body.taskId);
        else if (body.noteId) ledger.linkTabToNote(id, body.noteId);
        else return sendJSON(res, 400, { error: 'provide taskId, noteId, unlinkTask or unlinkNote' });
        await store.save(ledger);
        return sendJSON(res, 200, ledger.getTab(id));
      }

      if (path === '/api/tasks' && method === 'GET') return sendJSON(res, 200, { tasks: ledger.tasksWithTabs() });
      if (path === '/api/tasks' && method === 'POST') {
        const body = await readBody(req);
        const task = ledger.addTask(body.title);
        await store.save(ledger);
        return sendJSON(res, 201, task);
      }
      const taskMatch = path.match(/^\/api\/tasks\/([^/]+)$/);
      if (taskMatch && method === 'PATCH') {
        const body = await readBody(req);
        if (body.status !== undefined && body.status !== 'open' && body.status !== 'done') {
          return sendJSON(res, 400, { error: "status must be 'open' or 'done'" });
        }
        if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim())) {
          return sendJSON(res, 400, { error: 'title must be a non-empty string' });
        }
        const task = ledger.updateTask(taskMatch[1], { title: body.title, status: body.status });
        await store.save(ledger);
        return sendJSON(res, 200, task);
      }

      if (path === '/api/notes' && method === 'GET') return sendJSON(res, 200, { notes: ledger.notesWithTabs() });
      if (path === '/api/notes' && method === 'POST') {
        const body = await readBody(req);
        const note = ledger.addNote(body.title, body.body ?? '');
        await store.save(ledger);
        return sendJSON(res, 201, note);
      }
      const noteMatch = path.match(/^\/api\/notes\/([^/]+)$/);
      if (noteMatch && method === 'DELETE') {
        if (!ledger.deleteNote(noteMatch[1])) return sendJSON(res, 404, { error: 'unknown noteId' });
        await store.save(ledger);
        return sendJSON(res, 200, { deleted: true });
      }
      if (noteMatch && method === 'PATCH') {
        const body = await readBody(req);
        const note = ledger.updateNote(noteMatch[1], { title: body.title, body: body.body });
        await store.save(ledger);
        return sendJSON(res, 200, note);
      }

      if (path === '/api/export' && method === 'GET') {
        const format = (url.searchParams.get('format') ?? 'markdown') as 'markdown' | 'json' | 'csv';
        if (!['markdown', 'json', 'csv'].includes(format)) return sendJSON(res, 400, { error: 'bad format' });
        const out = exportLedger(ledger, format, parseQuery(url), { exportedAt: url.searchParams.get('exportedAt') ?? undefined });
        const type = format === 'json' ? 'application/json; charset=utf-8' : format === 'csv' ? 'text/csv; charset=utf-8' : 'text/markdown; charset=utf-8';
        res.writeHead(200, { 'content-type': type, 'content-disposition': `attachment; filename="ledger.${format === 'markdown' ? 'md' : format}"` });
        return res.end(out);
      }

      return sendJSON(res, 404, { error: 'not found' });
    } catch (err: any) {
      return sendJSON(res, 400, { error: err?.message ?? 'error' });
    }
  });

  return app;
}

// run directly
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`BrowserTabLedger dashboard: http://localhost:${PORT}`);
    console.log(`DB: ${DEFAULT_DB}`);
  });
}
