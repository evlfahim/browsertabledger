import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let counter = 0;
vi.mock('node:crypto', () => ({
  randomUUID: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`,
}));
import { Ledger } from '../src/core/index.js';
import { exportLedger, toMarkdown, toJSON, toCSV } from '../src/core/export.js';

function fixture(): Ledger {
  const l = new Ledger();
  const task = l.addTask('Research');
  const note = l.addNote('Ideas', 'body text');
  l.addTab({ url: 'https://example.com/a', title: 'Example, A', source: 'cli', session: 's1', tags: ['x', 'y'], taskId: task.id, noteId: note.id, openedAt: '2026-01-01T00:00:00.000Z' });
  l.addTab({ url: 'https://example.com/b', title: 'Plain', source: 'web', openedAt: '2026-01-02T00:00:00.000Z' });
  return l;
}

const opts = { exportedAt: '2026-06-01T00:00:00.000Z' };

beforeEach(() => {
  counter = 0;
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-01T00:00:00.000Z'));
});
afterEach(() => { vi.useRealTimers(); });

describe('export snapshots', () => {
  it('markdown snapshot', () => {
    expect(toMarkdown(fixture(), {}, opts)).toMatchSnapshot();
  });
  it('json snapshot', () => {
    expect(toJSON(fixture(), {}, opts)).toMatchSnapshot();
  });
  it('csv snapshot', () => {
    expect(toCSV(fixture(), {}, opts)).toMatchSnapshot();
  });
  it('exportLedger dispatches', () => {
    const l = fixture();
    expect(exportLedger(l, 'markdown', {}, opts)).toBe(toMarkdown(l, {}, opts));
    expect(exportLedger(l, 'json', {}, opts)).toBe(toJSON(l, {}, opts));
    expect(exportLedger(l, 'csv', {}, opts)).toBe(toCSV(l, {}, opts));
  });
  it('empty ledger markdown snapshot', () => {
    expect(toMarkdown(new Ledger(), {}, opts)).toMatchSnapshot();
  });
  it('csv escapes commas/quotes/newlines', () => {
    const l = new Ledger();
    l.addTab({ url: 'https://x', title: 'a,"b"\nc', source: 'cli', openedAt: '2026-01-01T00:00:00.000Z' });
    const csv = toCSV(l, {}, opts);
    expect(csv).toContain('"a,""b""\nc"');
  });
});

describe('CLI export snapshot', () => {
  it('export markdown with --exported-at', async () => {
    const { mkdtemp, rm, readFile } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const run = promisify(execFile);
    const dir = await mkdtemp(join(tmpdir(), 'btl-exp-'));
    try {
      const db = join(dir, 'ledger.json');
      const cli = (...args: string[]) => run('npx', ['tsx', 'src/cli/index.ts', '--db', db, ...args]);
      await cli('add-tab', '--url', 'https://example.com', '--title', 'Example', '--opened-at', '2026-01-01T00:00:00.000Z');
      const { stdout } = await cli('export', '--format', 'markdown', '--exported-at', '2026-06-01T00:00:00.000Z');
      expect(stdout).toMatchSnapshot();
      const { stdout: csv } = await cli('export', '--format', 'csv', '--exported-at', '2026-06-01T00:00:00.000Z');
      expect(csv).toContain('https://example.com');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
