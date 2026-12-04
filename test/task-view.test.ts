import { describe, it, expect, beforeEach } from 'vitest';
import { Ledger } from '../src/core/index.js';

let ledger: Ledger;
beforeEach(() => { ledger = new Ledger(); });

describe('task view', () => {
  it('lists tasks with linked tabs and progress', () => {
    const t = ledger.addTask('Research');
    ledger.addTab({ url: 'https://a', title: 'A', taskId: t.id });
    ledger.addTab({ url: 'https://b', title: 'B', taskId: t.id });
    const list = ledger.tasksWithTabs();
    expect(list).toHaveLength(1);
    expect(list[0].tabs).toHaveLength(2);
    expect(list[0].progress.linked).toBe(2);
    expect(list[0].progress.percent).toBe(50);
    expect(list[0].progress.done).toBe(false);
  });

  it('reports 100% when task done', () => {
    const t = ledger.addTask('X');
    ledger.addTab({ url: 'https://a', title: 'A', taskId: t.id });
    ledger.updateTask(t.id, { status: 'done' });
    const p = ledger.taskProgress(t.id);
    expect(p.percent).toBe(100);
    expect(p.done).toBe(true);
  });

  it('reports 0% for empty open task', () => {
    const t = ledger.addTask('Empty');
    expect(ledger.taskProgress(t.id).percent).toBe(0);
  });

  it('throws for unknown task', () => {
    expect(() => ledger.taskProgress('nope')).toThrow();
  });
});
