import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/web/server.js';

let dir: string; let db: string; let server: any; let base: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'btl-web-'));
  db = join(dir, 'ledger.json');
  server = createApp(db);
  await new Promise<void>(r => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(async () => { await new Promise(r => server.close(r)); await rm(dir, { recursive: true, force: true }); });

async function api(path: string, opts?: RequestInit) {
  const r = await fetch(base + path, opts);
  const body = await r.text();
  return { status: r.status, body, json: async () => JSON.parse(body) };
}

describe('web dashboard API', () => {
  it('serves dashboard HTML', async () => {
    const r = await api('/');
    expect(r.status).toBe(200);
    expect(r.body).toContain('BrowserTabLedger');
  });

  it('creates a task, tab, links them, lists and exports', async () => {
    const task = await (await api('/api/tasks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Ship it' }) })).json();
    const tab = await (await api('/api/tabs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://example.com', title: 'Example', tags: 'web,docs' }) })).json();
    expect(tab.tags).toEqual(['web', 'docs']);
    const linked = await (await api(`/api/tabs/${tab.id}/link`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ taskId: task.id }) })).json();
    expect(linked.taskId).toBe(task.id);

    const tabs = await (await api('/api/tabs')).json();
    expect(tabs.tabs).toHaveLength(1);

    const tasks = await (await api('/api/tasks')).json();
    expect(tasks.tasks[0].tabs).toHaveLength(1);

    const exp = await api('/api/export?format=markdown');
    expect(exp.status).toBe(200);
    expect(exp.body).toContain('Example');

    const csv = await api('/api/export?format=csv');
    expect(csv.body).toContain('https://example.com');
  });

  it('filters tabs by tag and searches', async () => {
    await api('/api/tabs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://a.com', title: 'Alpha', tags: ['x'] }) });
    await api('/api/tabs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: 'https://b.com', title: 'Beta', tags: ['y'] }) });
    const byTag = await (await api('/api/tabs?tag=x')).json();
    expect(byTag.tabs).toHaveLength(1);
    expect(byTag.tabs[0].title).toBe('Alpha');
    const bySearch = await (await api('/api/tabs?search=beta')).json();
    expect(bySearch.tabs).toHaveLength(1);
  });

  it('creates and updates a note', async () => {
    const note = await (await api('/api/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'N', body: 'hello' }) })).json();
    const updated = await (await api(`/api/notes/${note.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ body: 'world' }) })).json();
    expect(updated.body).toBe('world');
  });
});

describe('POST /api/tabs JSON parse errors', () => {
  it('returns 400 with invalid JSON message for malformed body', async () => {
    const r = await api('/api/tabs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json' });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(j.error).toMatch(/invalid JSON body/i);
  });
});

describe('PATCH /api/tasks validation', () => {
  it('rejects invalid status with 400', async () => {
    const task = await (await api('/api/tasks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'T' }) })).json();
    const res = await api(`/api/tasks/${task.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'bogus' }) });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/status/);
    const ok = await api(`/api/tasks/${task.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'done' }) });
    expect(ok.status).toBe(200);
    expect((await ok.json()).status).toBe('done');
  });
});
