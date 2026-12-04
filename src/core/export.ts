import type { Ledger } from './ledger.js';
import type { TabQuery } from './types.js';

export function toMarkdown(ledger: Ledger, query: TabQuery = {}): string {
  const tabs = ledger.listTabs(query);
  const lines: string[] = ['# BrowserTabLedger', '', `Exported: ${new Date().toISOString()}`, ''];
  if (tabs.length === 0) {
    lines.push('_No tabs found._');
    return lines.join('\n') + '\n';
  }
  for (const t of tabs) {
    lines.push(`## ${t.title}`);
    lines.push('');
    lines.push(`- URL: ${t.url}`);
    lines.push(`- Opened: ${t.openedAt}`);
    lines.push(`- Source: ${t.source}`);
    if (t.session) lines.push(`- Session: ${t.session}`);
    if (t.tags.length) lines.push(`- Tags: ${t.tags.join(', ')}`);
    if (t.taskId) lines.push(`- Task: ${t.taskId}`);
    if (t.noteId) lines.push(`- Note: ${t.noteId}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function toJSON(ledger: Ledger, query: TabQuery = {}): string {
  return JSON.stringify({ tabs: ledger.listTabs(query), tasks: ledger.listTasks(), notes: ledger.listNotes() }, null, 2) + '\n';
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return '"' + value.replace(/"/g, '""') + '"';
  return value;
}

export function toCSV(ledger: Ledger, query: TabQuery = {}): string {
  const tabs = ledger.listTabs(query);
  const header = ['id', 'title', 'url', 'openedAt', 'source', 'session', 'tags', 'taskId', 'noteId'];
  const rows = tabs.map(t => [t.id, t.title, t.url, t.openedAt, t.source, t.session ?? '', t.tags.join(';'), t.taskId ?? '', t.noteId ?? '']);
  const lines = [header.map(csvEscape).join(',')];
  for (const r of rows) lines.push(r.map(csvEscape).join(','));
  return lines.join('\n') + '\n';
}

export type ExportFormat = 'markdown' | 'json' | 'csv';

export function exportLedger(ledger: Ledger, format: ExportFormat, query: TabQuery = {}): string {
  switch (format) {
    case 'markdown': return toMarkdown(ledger, query);
    case 'json': return toJSON(ledger, query);
    case 'csv': return toCSV(ledger, query);
  }
}
