import { describe, it, expect, beforeEach } from 'vitest';
import { Ledger } from '../src/core/index.js';

let ledger: Ledger;
beforeEach(() => { ledger = new Ledger(); });

describe('tabs', () => {
  it('adds and retrieves a tab', () => {
    const t = ledger.addTab({ url: 'https://example.com', title: 'Example', source: 'cli', tags: ['a'] });
    expect(t.id).toBeTruthy();
    expect(t.openedAt).toBeTruthy();
    expect(ledger.getTab(t.id)?.title).toBe('Example');
  });

  it('requires url and title', () => {
    expect(() => ledger.addTab({ url: '', title: 'x' })).toThrow();
    expect(() => ledger.addTab({ url: 'https://x', title: '' })).toThrow();
  });

  it('updates a tab', () => {
    const t = ledger.addTab({ url: 'https://a', title: 'A' });
    const u = ledger.updateTab(t.id, { title: 'B', tags: ['x', 'y'] });
    expect(u.title).toBe('B');
    expect(u.tags).toEqual(['x', 'y']);
  });

  it('deletes a tab', () => {
    const t = ledger.addTab({ url: 'https://a', title: 'A' });
    expect(ledger.deleteTab(t.id)).toBe(true);
    expect(ledger.getTab(t.id)).toBeUndefined();
  });

  it('lists and filters tabs', () => {
    ledger.addTab({ url: 'https://a.com', title: 'Alpha', tags: ['x'], source: 'cli' });
    ledger.addTab({ url: 'https://b.com', title: 'Beta', tags: ['y'], source: 'web' });
    ledger.addTab({ url: 'https://c.com', title: 'Gamma', tags: ['x'], source: 'cli' });
    expect(ledger.listTabs({ tag: 'x' })).toHaveLength(2);
    expect(ledger.listTabs({ source: 'cli' })).toHaveLength(2);
    expect(ledger.listTabs({ title: 'beta' })).toHaveLength(1);
    expect(ledger.listTabs({ url: 'c.com' })).toHaveLength(1);
  });

  it('searches across url/title/tags', () => {
    ledger.addTab({ url: 'https://docs.example.com', title: 'Docs', tags: ['ref'] });
    ledger.addTab({ url: 'https://other.com', title: 'Other' });
    expect(ledger.searchTabs('docs')).toHaveLength(1);
    expect(ledger.searchTabs('ref')).toHaveLength(1);
    expect(ledger.searchTabs('zzz')).toHaveLength(0);
  });
});

describe('tasks and notes', () => {
  it('links and unlinks tabs to tasks', () => {
    const task = ledger.addTask('Write docs');
    const t = ledger.addTab({ url: 'https://a', title: 'A', taskId: task.id });
    expect(ledger.getTab(t.id)?.taskId).toBe(task.id);
    ledger.unlinkTabFromTask(t.id);
    expect(ledger.getTab(t.id)?.taskId).toBeUndefined();
    ledger.linkTabToTask(t.id, task.id);
    expect(ledger.getTab(t.id)?.taskId).toBe(task.id);
  });

  it('rejects unknown task/note ids', () => {
    expect(() => ledger.addTab({ url: 'https://a', title: 'A', taskId: 'nope' })).toThrow();
    expect(() => ledger.addTab({ url: 'https://a', title: 'A', noteId: 'nope' })).toThrow();
  });

  it('links and unlinks tabs to notes', () => {
    const note = ledger.addNote('Ideas', 'body');
    const t = ledger.addTab({ url: 'https://a', title: 'A' });
    ledger.linkTabToNote(t.id, note.id);
    expect(ledger.getTab(t.id)?.noteId).toBe(note.id);
    ledger.unlinkTabFromNote(t.id);
    expect(ledger.getTab(t.id)?.noteId).toBeUndefined();
  });

  it('reports tasks with their tabs', () => {
    const task = ledger.addTask('T');
    ledger.addTab({ url: 'https://a', title: 'A', taskId: task.id });
    ledger.addTab({ url: 'https://b', title: 'B', taskId: task.id });
    const withTabs = ledger.tasksWithTabs();
    expect(withTabs).toHaveLength(1);
    expect(withTabs[0].tabs).toHaveLength(2);
  });

  it('reports notes with their tabs', () => {
    const note = ledger.addNote('N');
    ledger.addTab({ url: 'https://a', title: 'A', noteId: note.id });
    const withTabs = ledger.notesWithTabs();
    expect(withTabs[0].tabs).toHaveLength(1);
  });

  it('updates task status', () => {
    const task = ledger.addTask('T');
    const u = ledger.updateTask(task.id, { status: 'done' });
    expect(u.status).toBe('done');
  });
});
