import { describe, it, expect } from 'vitest';
import { Ledger } from '../src/core/index.js';

describe('id prefix resolution', () => {
  it('resolves tab/task/note prefixes in link/list/export paths', () => {
    const l = new Ledger();
    const task = l.addTask('T');
    const note = l.addNote('N');
    const tab = l.addTab({ url: 'https://x', title: 'X', taskId: task.id, noteId: note.id });
    const tabP = tab.id.slice(0, 8), taskP = task.id.slice(0, 8), noteP = note.id.slice(0, 8);
    expect(l.getTab(tabP)?.id).toBe(tab.id);
    expect(l.listTabs({ taskId: taskP }).map(t => t.id)).toContain(tab.id);
    expect(l.listTabs({ noteId: noteP }).map(t => t.id)).toContain(tab.id);
    const linked = l.linkTabToTask(tabP, taskP);
    expect(linked.taskId).toBe(task.id);
    const linkedNote = l.linkTabToNote(tabP, noteP);
    expect(linkedNote.noteId).toBe(note.id);
    expect(l.taskProgress(taskP).taskId).toBe(task.id);
    expect(l.getTask(taskP)?.id).toBe(task.id);
    expect(l.getNote(noteP)?.id).toBe(note.id);
    expect(l.deleteNote(noteP)).toBe(true);
    expect(l.getNote(note.id)).toBeUndefined();
  });
  it('throws on unknown prefix', () => {
    const l = new Ledger();
    expect(() => l.linkTabToTask('nope', 'nope')).toThrow();
  });
});
