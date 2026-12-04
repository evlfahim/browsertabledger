import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const CLI = 'src/cli/index.ts';

let dir: string;
let db: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'btl-cli-'));
  db = join(dir, 'ledger.json');
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

async function cli(...args: string[]) {
  return run('npx', ['tsx', CLI, '--db', db, ...args], { cwd: process.cwd() });
}

describe('CLI', () => {
  it('add-tab then list shows the tab', async () => {
    const { stdout } = await cli('add-tab', '--url', 'https://example.com', '--title', 'Example', '--tags', 'a,b');
    const tab = JSON.parse(stdout);
    expect(tab.url).toBe('https://example.com');
    expect(tab.tags).toEqual(['a', 'b']);

    const list = await cli('list');
    expect(list.stdout).toContain('Example');
    expect(list.stdout).toContain('https://example.com');
  });

  it('task add and link tab to task', async () => {
    const taskOut = await cli('task', 'add', '--title', 'Research');
    const task = JSON.parse(taskOut.stdout);
    const tabOut = await cli('add-tab', '--url', 'https://a.example', '--title', 'A');
    const tab = JSON.parse(tabOut.stdout);
    const linkOut = await cli('link', tab.id, '--task', task.id);
    const linked = JSON.parse(linkOut.stdout);
    expect(linked.taskId).toBe(task.id);

    const list = await cli('list', '--task', task.id);
    expect(list.stdout).toContain('A');
  });

  it('note add, list, delete', async () => {
    const out = await cli('note', 'add', '--title', 'MyNote', '--body', 'hello');
    const note = JSON.parse(out.stdout);
    expect(note.title).toBe('MyNote');
    expect(note.body).toBe('hello');

    const list = await cli('note', 'list');
    expect(list.stdout).toContain('MyNote');

    const del = await cli('note', 'delete', note.id.slice(0, 8));
    expect(del.stdout).toContain('deleted');
    const list2 = await cli('note', 'list');
    expect(list2.stdout).toContain('(no notes)');
  });

  it('export json/csv/markdown', async () => {
    await cli('add-tab', '--url', 'https://a.example', '--title', 'A', '--tags', 'x');
    const json = await cli('export', '--format', 'json');
    const parsed = JSON.parse(json.stdout);
    expect(parsed.tabs).toHaveLength(1);

    const csv = await cli('export', '--format', 'csv');
    expect(csv.stdout.split('\n')[0]).toContain('url');
    expect(csv.stdout).toContain('https://a.example');

    const md = await cli('export', '--format', 'markdown');
    expect(md.stdout).toContain('# BrowserTabLedger');
    expect(md.stdout).toContain('Example'.replace('Example', 'A'));
  });

  it('export --out writes file', async () => {
    await cli('add-tab', '--url', 'https://a.example', '--title', 'A');
    const out = join(dir, 'out.csv');
    await cli('export', '--format', 'csv', '--out', out);
    const { readFile } = await import('node:fs/promises');
    const content = await readFile(out, 'utf8');
    expect(content).toContain('https://a.example');
  });
});

describe('task list empty-state distinction', () => {
  it('prints "(no done tasks)" when tasks exist but none done', async () => {
    await cli('task', 'add', '--title', 'Open one');
    const { stdout } = await cli('task', 'list', '--status', 'done');
    expect(stdout).toContain('(no done tasks)');
  });
  it('prints "(no tasks)" when no tasks exist', async () => {
    const { stdout } = await cli('task', 'list', '--status', 'done');
    expect(stdout).toContain('(no tasks)');
    expect(stdout).not.toContain('(no done tasks)');
  });
});

describe('CLI favicon', () => {
  it('add-tab --favicon stores the favicon URL', async () => {
    const { stdout } = await cli('add-tab', '--url', 'https://example.com', '--title', 'Example', '--favicon', 'https://example.com/favicon.ico');
    const tab = JSON.parse(stdout);
    expect(tab.favicon).toBe('https://example.com/favicon.ico');
  });
});
