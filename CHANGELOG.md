# Changelog

## 0.1.0

Initial release.

- Tab capture with provenance: URL, title, favicon, opened-at timestamp, source, session, tags
- Task linkage with progress (linked tab count, done flag, percent)
- Note linkage with a note editor
- One-click export to Markdown, JSON, or CSV (filterable by task/tag/url/title/source/session/date)
- Search and filter across URL, title, tag, task, note, source, session, date range
- Local-first JSON file storage (swappable store)
- CLI (`btl`): add-tab, list, link, task/note management, export
- Local web dashboard with tabs/tasks/notes views, filters, and export button
- Framework-agnostic core package for browser-extension wrapping
