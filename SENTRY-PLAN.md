# BrowserTabLedger

> A local-first ledger that records every open tab with provenance (URL, title, timestamp, source) and links it to tasks and notes, with one-click export to Markdown/JSON/CSV.

Task: BrowserTabLedger: local-first browser tab ledger that links open tabs to tasks/notes and one-click export; better than tab managers by adding provenance and task linkage, later a browser extension #productivity #web #browser _(idea from Jarvis)_

## Why it is better than what exists
- TabFS: mounts tabs as a filesystem but has no task/note linkage or export
- tabwrangler: closes unused tabs but doesn't track provenance or link to work
- Tangram: pinned-tab browser but no ledger/provenance model
- WindowTabs: desktop window grouping, not web-tab provenance

## Features
- Tab capture: record URL, title, favicon, timestamp, and window/session context
- Provenance: every tab entry carries when/where it was opened and how it was linked
- Task linkage: attach a tab to a task (todo list) and see task progress from its tabs
- Note linkage: attach a tab to a note/doc and view the note alongside the tab
- One-click export: export ledger as Markdown, JSON, or CSV (filterable by task/tag)
- Search and filter: by URL, title, task, tag, date
- Local-first: all data in a local SQLite/JSON file, no accounts or network calls
- Browser extension hook: core logic is a pure library so a browser extension can wrap it later

## Stack
TypeScript + Node (CLI + local web dashboard, SQLite via better-sqlite3 or plain JSON file), no paid services

## Becoming a plugin
Core logic lives in a framework-agnostic TypeScript package (ledger.ts: capture/link/export) with a thin CLI and web UI on top; a browser extension can import the same package and use chrome.tabs to feed entries into the ledger.

## Steps
- [x] 1. Scaffold project: npm init, TypeScript, vitest, and a src/core + src/cli + src/web layout
- [x] 2. Implement ledger core (types, add/update/list/search tabs, link/unlink to tasks and notes) with unit tests
- [x] 3. Add local storage layer (SQLite or JSON file) with persistence tests
- [x] 4. Build CLI: add-tab, list, link, export (markdown/json/csv) commands with tests
- [x] 5. Build local web dashboard (list, filter, link, export button) consuming the same core
- [x] 6. Add provenance fields (opened_at, source, session) and verify entries round-trip
- [x] 7. Add one-click export endpoint/command with snapshot tests for markdown/json/csv
- [x] 8. Add task view: list tasks with their linked tabs and progress
- [x] 9. Add note view: list notes with linked tabs and a note editor
- [x] 10. Write README with run instructions and plugin-wrapping guide (import core package, add browser extension adapter)
- [x] 11. Make link/list/export resolve id prefixes consistently (like note delete) for tabs, tasks, and notes
- [x] 12. Distinguish 'no tasks' from 'no done tasks' in task list output and surface JSON parse errors distinctly in POST /api/tabs
- [ ] 13. Validate status values on PATCH /api/tasks and document the CSV tag separator (';') in the README
- [ ] 14. Add a --favicon flag to CLI add-tab and document it
