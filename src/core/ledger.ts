import { randomUUID } from 'node:crypto';
import type { NewTabInput, Note, TabEntry, TabQuery, TabUpdate, Task, TaskProgress } from './types.js';

export class Ledger {
  private tabs = new Map<string, TabEntry>();
  private tasks = new Map<string, Task>();
  private notes = new Map<string, Note>();

  private resolve<T>(map: Map<string, T>, id: string, kind: string): string {
    if (map.has(id)) return id;
    const matches = [...map.keys()].filter(k => k.startsWith(id));
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) throw new Error(`ambiguous ${kind} prefix: ${id} (${matches.length} matches)`);
    throw new Error(`unknown ${kind}: ${id}`);
  }

  resolveTabId(id: string): string { return this.resolve(this.tabs, id, 'tabId'); }
  resolveTaskId(id: string): string { return this.resolve(this.tasks, id, 'taskId'); }
  resolveNoteId(id: string): string { return this.resolve(this.notes, id, 'noteId'); }

  // ---- tabs ----
  addTab(input: NewTabInput): TabEntry {
    if (!input.url || !input.title) throw new Error('url and title are required');
    const now = new Date().toISOString();
    const tab: TabEntry = {
      id: randomUUID(),
      url: input.url,
      title: input.title,
      favicon: input.favicon,
      openedAt: input.openedAt ?? now,
      source: input.source ?? 'cli',
      session: input.session,
      tags: [...(input.tags ?? [])],
      taskId: input.taskId,
      noteId: input.noteId,
      createdAt: now,
      updatedAt: now,
    };
    if (tab.taskId) tab.taskId = this.resolveTaskId(tab.taskId);
    if (tab.noteId) tab.noteId = this.resolveNoteId(tab.noteId);
    this.tabs.set(tab.id, tab);
    return { ...tab, tags: [...tab.tags] };
  }

  getTab(id: string): TabEntry | undefined {
    let resolved: string;
    try { resolved = this.resolveTabId(id); } catch { return undefined; }
    const t = this.tabs.get(resolved);
    return t ? { ...t, tags: [...t.tags] } : undefined;
  }

  updateTab(id: string, update: TabUpdate): TabEntry {
    const resolved = this.resolveTabId(id);
    const t = this.tabs.get(resolved)!;
    if (update.title !== undefined) t.title = update.title;
    if (update.favicon !== undefined) t.favicon = update.favicon;
    if (update.tags !== undefined) t.tags = [...update.tags];
    if (update.taskId !== undefined) {
      t.taskId = update.taskId === null ? undefined : this.resolveTaskId(update.taskId);
    }
    if (update.noteId !== undefined) {
      t.noteId = update.noteId === null ? undefined : this.resolveNoteId(update.noteId);
    }
    if (update.session !== undefined) t.session = update.session;
    t.updatedAt = new Date().toISOString();
    return { ...t, tags: [...t.tags] };
  }

  deleteTab(id: string): boolean {
    try { return this.tabs.delete(this.resolveTabId(id)); } catch { return false; }
  }

  listTabs(query: TabQuery = {}): TabEntry[] {
    const q = { ...query };
    if (q.taskId) q.taskId = this.resolveTaskId(q.taskId);
    if (q.noteId) q.noteId = this.resolveNoteId(q.noteId);
    const out: TabEntry[] = [];
    for (const t of this.tabs.values()) {
      if (q.url && !t.url.toLowerCase().includes(q.url.toLowerCase())) continue;
      if (q.title && !t.title.toLowerCase().includes(q.title.toLowerCase())) continue;
      if (q.tag && !t.tags.includes(q.tag)) continue;
      if (q.taskId && t.taskId !== q.taskId) continue;
      if (q.noteId && t.noteId !== q.noteId) continue;
      if (q.source && t.source !== q.source) continue;
      if (q.session && t.session !== q.session) continue;
      if (q.from && t.openedAt < q.from) continue;
      if (q.to && t.openedAt > q.to) continue;
      out.push({ ...t, tags: [...t.tags] });
    }
    out.sort((a, b) => b.openedAt.localeCompare(a.openedAt));
    return out;
  }

  searchTabs(query: string): TabEntry[] {
    const s = query.toLowerCase();
    return this.listTabs().filter(t =>
      t.url.toLowerCase().includes(s) || t.title.toLowerCase().includes(s) || t.tags.some(tag => tag.toLowerCase().includes(s))
    );
  }

  linkTabToTask(tabId: string, taskId: string): TabEntry {
    return this.updateTab(tabId, { taskId: this.resolveTaskId(taskId) });
  }

  unlinkTabFromTask(tabId: string): TabEntry {
    return this.updateTab(tabId, { taskId: null });
  }

  linkTabToNote(tabId: string, noteId: string): TabEntry {
    return this.updateTab(tabId, { noteId: this.resolveNoteId(noteId) });
  }

  unlinkTabFromNote(tabId: string): TabEntry {
    return this.updateTab(tabId, { noteId: null });
  }

  // ---- tasks ----
  addTask(title: string): Task {
    if (!title) throw new Error('title is required');
    const now = new Date().toISOString();
    const task: Task = { id: randomUUID(), title, status: 'open', createdAt: now, updatedAt: now };
    this.tasks.set(task.id, task);
    return { ...task };
  }

  getTask(id: string): Task | undefined {
    let resolved: string;
    try { resolved = this.resolveTaskId(id); } catch { return undefined; }
    const t = this.tasks.get(resolved);
    return t ? { ...t } : undefined;
  }

  listTasks(): Task[] {
    return [...this.tasks.values()].map(t => ({ ...t })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  updateTask(id: string, update: { title?: string; status?: 'open' | 'done' }): Task {
    const resolved = this.resolveTaskId(id);
    const t = this.tasks.get(resolved)!;
    if (update.title !== undefined) {
      if (typeof update.title !== 'string' || !update.title.trim()) throw new Error('title must be a non-empty string');
      t.title = update.title;
    }
    if (update.status !== undefined) {
      if (update.status !== 'open' && update.status !== 'done') throw new Error("status must be 'open' or 'done'");
      t.status = update.status;
    }
    t.updatedAt = new Date().toISOString();
    return { ...t };
  }

  tasksWithTabs(): Array<Task & { tabs: TabEntry[]; done: boolean; progress: TaskProgress }> {
    return this.listTasks().map(task => {
      const tabs = this.listTabs({ taskId: task.id });
      return { ...task, tabs, done: task.status === 'done', progress: this.taskProgress(task.id) };
    });
  }

  taskProgress(taskId: string): TaskProgress {
    const resolved = this.resolveTaskId(taskId);
    const task = this.tasks.get(resolved)!;
    const tabs = this.listTabs({ taskId: resolved });
    const done = task.status === 'done';
    return {
      taskId: resolved,
      linked: tabs.length,
      done,
      percent: done ? 100 : tabs.length ? 50 : 0,
    };
  }

  // ---- notes ----
  addNote(title: string, body = ''): Note {
    if (!title) throw new Error('title is required');
    const now = new Date().toISOString();
    const note: Note = { id: randomUUID(), title, body, createdAt: now, updatedAt: now };
    this.notes.set(note.id, note);
    return { ...note };
  }

  getNote(id: string): Note | undefined {
    let resolved: string;
    try { resolved = this.resolveNoteId(id); } catch { return undefined; }
    const n = this.notes.get(resolved);
    return n ? { ...n } : undefined;
  }

  listNotes(): Note[] {
    return [...this.notes.values()].map(n => ({ ...n })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  updateNote(id: string, update: { title?: string; body?: string }): Note {
    const resolved = this.resolveNoteId(id);
    const n = this.notes.get(resolved)!;
    if (update.title !== undefined) n.title = update.title;
    if (update.body !== undefined) n.body = update.body;
    n.updatedAt = new Date().toISOString();
    return { ...n };
  }

  deleteNote(id: string): boolean {
    let resolved: string;
    try { resolved = this.resolveNoteId(id); } catch { return false; }
    const n = this.notes.get(resolved);
    if (!n) return false;
    this.notes.delete(resolved);
    for (const t of this.tabs.values()) {
      if (t.noteId === resolved) { t.noteId = undefined; t.updatedAt = new Date().toISOString(); }
    }
    return true;
  }

  notesWithTabs(): Array<Note & { tabs: TabEntry[] }> {
    return this.listNotes().map(note => ({ ...note, tabs: this.listTabs({ noteId: note.id }) }));
  }

  // ---- serialization ----
  toJSON(): LedgerState {
    return {
      version: 1,
      tabs: [...this.tabs.values()].map(t => ({ ...t, tags: [...t.tags] })),
      tasks: [...this.tasks.values()].map(t => ({ ...t })),
      notes: [...this.notes.values()].map(n => ({ ...n })),
    };
  }

  static fromJSON(state: LedgerState): Ledger {
    if (!state || state.version !== 1) throw new Error('unsupported ledger state version');
    const ledger = new Ledger();
    for (const t of state.tasks ?? []) ledger.tasks.set(t.id, { ...t });
    for (const n of state.notes ?? []) ledger.notes.set(n.id, { ...n });
    for (const t of state.tabs ?? []) ledger.tabs.set(t.id, { ...t, tags: [...(t.tags ?? [])] });
    return ledger;
  }
}

export interface LedgerState {
  version: 1;
  tabs: TabEntry[];
  tasks: Task[];
  notes: Note[];
}
