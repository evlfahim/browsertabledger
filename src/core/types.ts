export interface TabEntry {
  id: string;
  url: string;
  title: string;
  favicon?: string;
  openedAt: string; // ISO timestamp
  source: string; // e.g. 'cli', 'extension', 'web'
  session?: string;
  tags: string[];
  taskId?: string;
  noteId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  status: 'open' | 'done';
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewTabInput {
  url: string;
  title: string;
  favicon?: string;
  source?: string;
  session?: string;
  tags?: string[];
  taskId?: string;
  noteId?: string;
  openedAt?: string;
}

export interface TabUpdate {
  title?: string;
  favicon?: string;
  tags?: string[];
  taskId?: string | null;
  noteId?: string | null;
  session?: string;
}

export interface TabQuery {
  url?: string;
  title?: string;
  tag?: string;
  taskId?: string;
  noteId?: string;
  source?: string;
  session?: string;
  from?: string; // ISO date
  to?: string;
}

export interface TaskProgress {
  taskId: string;
  linked: number;
  done: boolean;
  percent: number;
}
