import { describe, it, expect, beforeEach } from 'vitest';
import { Ledger } from '../src/core/index.js';

let ledger: Ledger;
beforeEach(() => { ledger = new Ledger(); });

describe('note view', () => {
  it('lists notes with linked tabs', () => {
    const n = ledger.addNote('Research', 'body');
    ledger.addTab({ url: 'https://a', title: 'A', noteId: n.id });
    ledger.addTab({ url: 'https://b', title: 'B', noteId: n.id });
    const list = ledger.notesWithTabs();
    expect(list).toHaveLength(1);
    expect(list[0].tabs).toHaveLength(2);
    expect(list[0].body).toBe('body');
  });

  it('updates note title and body', () => {
    const n = ledger.addNote('T', 'old');
    const u = ledger.updateNote(n.id, { title: 'T2', body: 'new' });
    expect(u.title).toBe('T2');
    expect(u.body).toBe('new');
  });

  it('deleteNote unlinks tabs and returns true', () => {
    const n = ledger.addNote('N');
    const t = ledger.addTab({ url: 'https://a', title: 'A', noteId: n.id });
    expect(ledger.deleteNote(n.id)).toBe(true);
    expect(ledger.getNote(n.id)).toBeUndefined();
    expect(ledger.getTab(t.id)?.noteId).toBeUndefined();
    expect(ledger.deleteNote(n.id)).toBe(false);
  });

  it('throws for unknown note on update', () => {
    expect(() => ledger.updateNote('nope', { title: 'x' })).toThrow();
  });
});
