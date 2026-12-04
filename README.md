# BrowserTabLedger

**A local-first ledger that records every open tab with provenance — URL, title, timestamp, source — and links it to tasks and notes, with one-click export to Markdown/JSON/CSV.**

![Desktop dashboard](docs/screenshots/desktop.png)

![Mobile dashboard](docs/screenshots/mobile.png)

## Why it's better than the alternatives

| Tool | What it does | What it lacks |
| --- | --- | --- |
| TabFS | Mounts tabs as a filesystem | No task/note linkage, no export |
| tabwrangler | Closes unused tabs | No provenance tracking, no work linkage |
| Tangram | Pinned-tab browser | No ledger/provenance model |
| WindowTabs | Desktop window grouping | Not web-tab provenance |
| **BrowserTabLedger** | Provenance-first ledger with task/note linkage and one-click export | — |

## Features

- **Tab capture** — URL, title, favicon, opened-at timestamp, source, session, tags
- **Provenance** — every entry carries when/where it was opened and how it was linked
- **Task linkage** — attach tabs to tasks; task progress (linked tab count, done flag, percent)
- **Note linkage** — attach tabs to notes; view notes alongside their tabs
- **One-click export** — Markdown, JSON, or CSV (filterable by task/tag/url/title/source/session/date)
- **Search & filter** — by URL, title, tag, task, note, source, session, date range
- **Local-first** — plain JSON file storage (`ledger.json` by default); no accounts, no network calls
- **Plugin-ready** — core logic is a framework-agnostic TypeScript package; a browser extension can wrap it

## Install & run

Requires Node.js >= 20.

```sh
npm install
npm run build        # compile TypeScript to dist/
npm test             # run vitest
npm run typecheck    # typecheck without emitting
```

### CLI

The CLI is exposed as `btl` after build (or via `npm run cli -- <args>` during development).

```sh
# Add a tab (provenance: opened-at, source, session, favicon)
btl add-tab --url https://example.com --title "Example" --favicon https://example.com/favicon.ico --source cli --session work --opened-at 2026-12-05T03:00:00Z --tags docs,web

# List / search / filter
btl list --search example --tag docs --from 2026-12-01 --to 2026-12-31
btl list --task <taskId> --note <noteId> --source cli --session work

# Link a tab to a task or note
btl task add --title "Ship ledger"
btl link <tabId> --task <taskId>
btl link <tabId> --note <noteId>
btl link <tabId> --unlink-task

# Tasks & notes
btl task list [--status open|done|all]
btl note add --title "Ideas" --body "..."
btl note list
btl note delete <id>

# Export (markdown | json | csv), optionally to a file
btl export --format markdown --out ledger.md
btl export --format json --exported-at 2026-12-05T00:00:00Z
btl export --format csv --tag docs
```

Global option: `--db <path>` (default `$BTL_DB` or `./ledger.json`).

CSV export notes: tags are joined with `;` (semicolon) inside the `tags` column (e.g. `docs;work`). Fields containing commas, quotes or newlines are quoted per RFC 4180.

### Web dashboard

```sh
npm run web          # tsx src/web/server.ts
# open http://localhost:4173  (PORT env var to change)
```

The dashboard provides tabs/tasks/notes views, search/filter, link/unlink dropdowns, a note editor, task progress bars, and a one-click export button (Markdown/JSON/CSV).

### HTTP API

- `GET /api/tabs?url=&title=&tag=&taskId=&noteId=&source=&session=&from=&to=&search=` — list tabs
- `POST /api/tabs` — create a tab (`{ url, title, favicon?, source?, session?, tags?, taskId?, noteId?, openedAt? }`)
- `DELETE /api/tabs/:id` — delete a tab
- `POST /api/tabs/:id/link` — link/unlink (`{ taskId?, noteId? }`)
- `GET /api/tasks` — tasks with linked tabs and progress
- `POST /api/tasks` — create a task (`{ title }`)
- `PATCH /api/tasks/:id` — update a task (`{ title?, status? }`; status must be `open` or `done`)
- `GET /api/notes` — notes with linked tabs
- `POST /api/notes` — create a note (`{ title, body? }`)
- `PATCH /api/notes/:id` — update a note (`{ title?, body? }`)
- `DELETE /api/notes/:id` — delete a note (unlinks its tabs)
- `GET /api/export?format=markdown|json|csv&exportedAt=&<filters>` — download export

## Tests

```sh
npm test             # full vitest suite
npm run typecheck    # tsc --noEmit
```

## Becoming a plugin (browser extension)

The core package is framework-agnostic and has no DOM or Node-specific dependencies beyond the storage layer. To wrap it in a browser extension:

1. **Import the core** — `import { Ledger, JsonFileStore, exportLedger } from 'browser-tab-ledger'` (or from `src/core/index.ts` during development).
2. **Provide a storage adapter** — implement the storage interface (`load()` / `save(data)`) backed by `chrome.storage.local` instead of the JSON file.
3. **Feed entries from `chrome.tabs`** — on tab activation/creation, call `ledger.addTab({ url, title, favicon, source: 'extension', session: <windowId or tabId>, openedAt: new Date().toISOString() })`.
4. **Export on demand** — call `exportLedger(ledger, 'markdown' | 'json' | 'csv')` and hand the string to a download or clipboard.
5. **Keep the UI thin** — the extension popup can render the same views (tabs/tasks/notes) by calling the same core methods; no separate backend needed.

```ts
import { Ledger } from 'browser-tab-ledger';

const ledger = new Ledger(new ChromeStorageAdapter()); // load/save via chrome.storage.local

chrome.tabs.onCreated.addListener(async (tab) => {
  await ledger.addTab({
    url: tab.url ?? '',
    title: tab.title ?? '',
    favicon: tab.favIconUrl,
    source: 'extension',
    session: String(tab.windowId),
    openedAt: new Date().toISOString(),
  });
});
```

## Data model

- **TabEntry** — id, url, title, favicon?, openedAt, source, session?, tags[], taskId?, noteId?, createdAt, updatedAt
- **Task** — id, title, status (`open`|`done`), createdAt, updatedAt
- **Note** — id, title, body, createdAt, updatedAt

Storage is a single JSON file (`ledger.json`); the store is swappable for SQLite or a browser-storage adapter.

## Development

- `npm run cli -- <args>` — run the CLI via tsx without building
- `npm run web` — run the dashboard via tsx without building
- `npm test` — run the full test suite
