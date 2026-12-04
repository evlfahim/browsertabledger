#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { Ledger, JsonFileStore, exportLedger, type TabQuery } from '../core/index.js';

const DEFAULT_DB = process.env.BTL_DB ?? './ledger.json';

function usage(): never {
  console.error(`Usage: btl <command> [options]

Commands:
  add-tab --url <url> --title <title> [--favicon <url>] [--tags a,b] [--source s] [--session s] [--opened-at iso] [--task <id>] [--note <id>]
  list [--url q] [--title q] [--tag t] [--task <id>] [--note <id>] [--source s] [--session s] [--from iso] [--to iso] [--search q]
  link <tabId> --task <taskId> | --note <noteId> | --unlink-task | --unlink-note
  task add --title <title>
  task list [--status open|done|all]
  note add --title <title> [--body <body>]
  note list
  note delete <id>
  export --format markdown|json|csv [--out <file>] [--exported-at iso] [--url q] [--tag t] [--task <id>] [--note <id>]

Options: --db <path> (default $BTL_DB or ./ledger.json)
`);
  process.exit(2);
}

function parseQuery(values: Record<string, any>): TabQuery {
  const q: TabQuery = {};
  if (values.url) q.url = String(values.url);
  if (values.title) q.title = String(values.title);
  if (values.tag) q.tag = String(values.tag);
  if (values.task) q.taskId = String(values.task);
  if (values.note) q.noteId = String(values.note);
  if (values.source) q.source = String(values.source);
  if (values.session) q.session = String(values.session);
  if (values.from) q.from = String(values.from);
  if (values.to) q.to = String(values.to);
  return q;
}

async function main() {
  const argv = process.argv.slice(2);

  // global --db
  const dbIdx = argv.indexOf('--db');
  let dbPath = DEFAULT_DB;
  if (dbIdx >= 0) {
    dbPath = argv[dbIdx + 1];
    argv.splice(dbIdx, 2);
  }
  const cmd = argv[0];
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') usage();
  const rest = argv.slice(1);

  const store = new JsonFileStore(dbPath);
  const ledger = await store.load();

  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      url: { type: 'string' }, title: { type: 'string' }, favicon: { type: 'string' }, tags: { type: 'string' },
      source: { type: 'string' }, session: { type: 'string' }, task: { type: 'string' }, 'opened-at': { type: 'string' },
      note: { type: 'string' }, body: { type: 'string' }, format: { type: 'string' },
      out: { type: 'string' }, 'exported-at': { type: 'string' }, search: { type: 'string' }, from: { type: 'string' },
      to: { type: 'string' }, tag: { type: 'string' }, unlinkTask: { type: 'boolean', short: 'u' },
      unlinkNote: { type: 'boolean' }, status: { type: 'string' },
    },
  });

  switch (cmd) {
    case 'add-tab': {
      if (!values.url || !values.title) { console.error('add-tab requires --url and --title'); process.exit(2); }
      const tab = ledger.addTab({
        url: values.url, title: values.title, favicon: values.favicon,
        tags: values.tags ? values.tags.split(',').map(s => s.trim()).filter(Boolean) : undefined,
        source: values.source, session: values.session,
        openedAt: values['opened-at'],
        taskId: values.task, noteId: values.note,
      });
      await store.save(ledger);
      console.log(JSON.stringify(tab, null, 2));
      return;
    }
    case 'list': {
      let tabs = values.search ? ledger.searchTabs(values.search) : ledger.listTabs(parseQuery(values));
      for (const t of tabs) {
        console.log(`${t.openedAt}  ${t.title}  <${t.url}>  [${t.source}]${t.tags.length ? '  #' + t.tags.join(',') : ''}${t.taskId ? '  task:' + t.taskId.slice(0, 8) : ''}${t.noteId ? '  note:' + t.noteId.slice(0, 8) : ''}`);
      }
      if (tabs.length === 0) console.log('(no tabs)');
      return;
    }
    case 'link': {
      const tabId = positionals[0];
      if (!tabId) { console.error('link requires <tabId>'); process.exit(2); }
      if (values.unlinkTask) ledger.unlinkTabFromTask(tabId);
      else if (values.unlinkNote) ledger.unlinkTabFromNote(tabId);
      else if (values.task) ledger.linkTabToTask(tabId, values.task);
      else if (values.note) ledger.linkTabToNote(tabId, values.note);
      else { console.error('link requires --task <id>, --note <id>, --unlink-task or --unlink-note'); process.exit(2); }
      await store.save(ledger);
      console.log(JSON.stringify(ledger.getTab(tabId), null, 2));
      return;
    }
    case 'task': {
      if (positionals[0] === 'list') {
        const status = values.status;
        let tasks = ledger.tasksWithTabs();
        if (status && status !== 'all') tasks = tasks.filter(t => t.status === status);
        for (const t of tasks) {
          console.log(`${t.status === 'done' ? '[x]' : '[ ]'} ${t.title}  (${t.tabs.length} tab${t.tabs.length === 1 ? '' : 's'}, ${t.progress.percent}%)`);
          for (const tab of t.tabs) console.log(`      - ${tab.title} <${tab.url}>`);
        }
        if (tasks.length === 0) {
          const total = ledger.tasksWithTabs().length;
          if (status && status !== 'all' && total > 0) console.log(`(no ${status} tasks)`);
          else console.log('(no tasks)');
        }
        return;
      }
      if (positionals[0] === 'add') {
        if (!values.title) { console.error('task add requires --title'); process.exit(2); }
        const task = ledger.addTask(values.title);
        await store.save(ledger);
        console.log(JSON.stringify(task, null, 2));
        return;
      }
      usage();
      return;
    }
    case 'note': {
      if (positionals[0] === 'list') {
        const notes = ledger.notesWithTabs();
        for (const n of notes) {
          console.log(`${n.id.slice(0,8)}  ${n.title}  (${n.tabs.length} tab${n.tabs.length === 1 ? '' : 's'})`);
          for (const tab of n.tabs) console.log(`      - ${tab.title} <${tab.url}>`);
        }
        if (notes.length === 0) console.log('(no notes)');
        return;
      }
      if (positionals[0] === 'delete') {
        const id = positionals[1];
        if (!id) { console.error('note delete requires <id>'); process.exit(2); }
        const full = ledger.listNotes().find(n => n.id === id || n.id.startsWith(id))?.id;
        if (!full) { console.error(`unknown noteId: ${id}`); process.exit(1); }
        if (!ledger.deleteNote(full)) { console.error(`unknown noteId: ${id}`); process.exit(1); }
        await store.save(ledger);
        console.log('deleted');
        return;
      }
      if (positionals[0] === 'add') {
        if (!values.title) { console.error('note add requires --title'); process.exit(2); }
        const note = ledger.addNote(values.title, values.body ?? '');
        await store.save(ledger);
        console.log(JSON.stringify(note, null, 2));
        return;
      }
      usage();
      return;
    }
    case 'export': {
      const format = (values.format ?? 'markdown') as 'markdown' | 'json' | 'csv';
      if (!['markdown', 'json', 'csv'].includes(format)) { console.error('--format must be markdown|json|csv'); process.exit(2); }
      const out = exportLedger(ledger, format, parseQuery(values), { exportedAt: values['exported-at'] });
      if (values.out) {
        const { writeFile } = await import('node:fs/promises');
        await writeFile(values.out, out, 'utf8');
        console.log(`exported ${format} to ${values.out}`);
      } else {
        process.stdout.write(out);
      }
      return;
    }
    default:
      usage();
  }
}

main().catch(err => { console.error(`error: ${err.message}`); process.exit(1); });
