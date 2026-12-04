# BrowserTabLedger

Local-first ledger that records every open tab with provenance (URL, title, timestamp, source) and links it to tasks and notes, with one-click export to Markdown/JSON/CSV.

## Layout
- `src/core/` — framework-agnostic ledger package (types, capture/link/export)
- `src/cli/` — CLI entry point (`btl`)
- `src/web/` — local web dashboard server
- `test/` — vitest tests

## Develop
- `npm install`
- `npm run build` — compile TypeScript to `dist/`
- `npm test` — run vitest
- `npm run typecheck` — typecheck without emitting

Status: scaffold (step 1). See SENTRY-PLAN.md for the full roadmap.
