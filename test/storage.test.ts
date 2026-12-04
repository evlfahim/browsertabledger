import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ledger, JsonFileStore } from '../src/core/index.js';

let dir: string;
let path: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'btl-test-'));
  path = join(dir, 'ledger.json');
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe('JsonFileStore', () => {
  it('returns empty ledger when file missing', async () => {
    const store = new JsonFileStore(path);
    const l = await store.load();
    expect(l.listTabs()).toHaveLength(0);
  });

  it('persists and reloads tabs, tasks, notes', async () => {
    const store = new JsonFileStore(path);
    const l = new Ledger();
    const task = l.addTask('Research');
    const note = l.addNote('Ideas', 'body');
    l.addTab({ url: 'https://a.example', title: 'A', tags: ['x'], taskId: task.id, noteId: note.id, source: 'cli', session: 's1' });
    await store.save(l);

    const reloaded = await store.load();
    expect(reloaded.listTasks()).toHaveLength(1);
    expect(reloaded.listNotes()).toHaveLength(1);
    const tabs = reloaded.listTabs();
    expect(tabs).toHaveLength(1);
    expect(tabs[0].tags).toEqual(['x']);
    expect(tabs[0].taskId).toBe(task.id);
    expect(tabs[0].noteId).toBe(note.id);
    expect(tabs[0].session).toBe('s1');
  });

  it('round-trips through multiple saves', async () => {
    const store = new JsonFileStore(path);
    const l = new Ledger();
    l.addTab({ url: 'https://a.example', title: 'A' });
    await store.save(l);
    const l2 = await store.load();
    l2.addTab({ url: 'https://b.example', title: 'B' });
    await store.save(l2);
    const l3 = await store.load();
    expect(l3.listTabs()).toHaveLength(2);
  });

  it('throws on unsupported version', async () => {
    const store = new JsonFileStore(path);
    const { writeFile } = await import('node:fs/promises');
    await writeFile(path, JSON.stringify({ version: 99, tabs: [], tasks: [], notes: [] }));
    await expect(store.load()).rejects.toThrow(/version/);
  });
});
