import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ledger, JsonFileStore, exportLedger } from '../src/core/index.js';

let dir: string;
let path: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'btl-prov-')); path = join(dir, 'ledger.json'); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe('provenance fields', () => {
  it('defaults openedAt to now and source to cli', () => {
    const l = new Ledger();
    const t = l.addTab({ url: 'https://a.example', title: 'A' });
    expect(t.source).toBe('cli');
    expect(t.openedAt).toBeTruthy();
    expect(new Date(t.openedAt).toString()).not.toBe('Invalid Date');
  });

  it('round-trips openedAt/source/session through JSON store', async () => {
    const store = new JsonFileStore(path);
    const l = new Ledger();
    const t = l.addTab({ url: 'https://a.example', title: 'A', source: 'extension', session: 'sess-1', openedAt: '2026-12-05T00:00:00.000Z' });
    await store.save(l);
    const reloaded = await store.load();
    const r = reloaded.getTab(t.id)!;
    expect(r.openedAt).toBe('2026-12-05T00:00:00.000Z');
    expect(r.source).toBe('extension');
    expect(r.session).toBe('sess-1');
  });

  it('includes provenance in markdown/csv exports', () => {
    const l = new Ledger();
    l.addTab({ url: 'https://a.example', title: 'A', source: 'extension', session: 's1', openedAt: '2026-12-05T00:00:00.000Z' });
    const md = exportLedger(l, 'markdown');
    expect(md).toContain('- Opened: 2026-12-05T00:00:00.000Z');
    expect(md).toContain('- Source: extension');
    expect(md).toContain('- Session: s1');
    const csv = exportLedger(l, 'csv');
    expect(csv).toContain('extension');
    expect(csv).toContain('s1');
  });

  it('filters by source and session', () => {
    const l = new Ledger();
    l.addTab({ url: 'https://a.example', title: 'A', source: 'cli', session: 's1' });
    l.addTab({ url: 'https://b.example', title: 'B', source: 'extension', session: 's2' });
    expect(l.listTabs({ source: 'extension' })).toHaveLength(1);
    expect(l.listTabs({ session: 's1' })).toHaveLength(1);
  });
});
