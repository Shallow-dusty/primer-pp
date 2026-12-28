# Privacy Policy — Primer++ for Gemini™

_Updated 2026-12-28 for the v13.1 development build._

`Primer++ for Gemini™` is an unofficial, open-source browser extension and userscript that adds local insights, collections, archive/export, recipes, search/navigation, annotations, preferences, backup/restore, and other quality-of-life features to [Google Gemini](https://gemini.google.com/). This document describes what the software touches, where the data lives, and what it does **not** do.

## TL;DR

- **Primer++ uses local storage.** Sending a message, running a queue or confirming deletion uses Gemini's own page controls and affects your Gemini account.
- **No network requests** are made by the extension beyond what the Gemini page itself does. The extension does not contact any server, including the developer's.
- **Search & Navigator is optional.** While enabled, it indexes visible sidebar titles and loaded chat messages in memory. It can also search records you import. It does not crawl unopened conversations to populate the index.
- **Chat Notes context insertion uses only local metadata and notes.** It can insert saved titles, links, chat IDs, your local note text, or a packet of visible pinned notes into the composer after you click the action; it does not read hidden transcript bodies.
- **No account, no sign-up, no tracking ID.**
- **You are the operator and the only audience.** Export your data anytime, delete it anytime.

## What the extension stores locally

Persistent feature settings and records use `chrome.storage.local` (extension) or the corresponding userscript storage (`GM_setValue` in Tampermonkey / Violentmonkey). The live search index is scoped to the current browser session and account.

Data categories:

| Category | Purpose | Example keys |
|---|---|---|
| Local insights | Daily message activity by model, used for local history, trends, and streaks; these are not Gemini server quota values | `gemini_store_<account-scope>` |
| Collections | Collection/folder definitions, rules, ordering, and chat references you create | `gemini_folders_data_<account-scope>` |
| Recipes | Prompts, templates, variables, tags, and chains you choose to save | `gemini_prompt_vault_<account-scope>` |
| Message queue | Prompt text you explicitly add to the local queue, including Prompt Vault items you choose to queue | `gemini_message_queue_<your-email>` |
| Chat notes | Notes and pins you explicitly save for conversations | `gemini_chat_notes_<your-email>` |
| Local archives and search | Loaded titles and visible messages in the live index, imported records, and transcript data you select for backup | In-memory search index and explicit exports or restore data |
| Annotations | Notes, pins, quote anchors, and references you explicitly create | Account-scoped annotation records |
| Model and UI preferences | Preferred model, locale, theme, width, shortcut, and UI behavior you choose | Preference records |
| Panel preferences | Floating panel position, current theme, which modules are enabled | `gemini_panel_pos`, `gemini_current_theme`, `gemini_enabled_modules` |
| Portable restore state | Versioned manifest, selected restore plan, de-duplication identity, rollback snapshot, and resumable local progress for a backup/restore you start | Account-scoped restore records |

Legacy keys may use the Gemini account label shown by the page as an **on-device account scope** so data remains separated between accounts in one browser profile. New repositories preserve that compatibility without transmitting the label. Portable backup files may contain the local feature data you explicitly select; they are downloaded to a destination you control and are not cloud-synced by Primer++.

## What the extension reads from the page

To do its job, the content script (`content.js`) reads:

- The currently signed-in account label exposed by Gemini's own UI, solely for local account separation and display.
- The selected model and visible thinking level from Gemini's mode picker.
- Sidebar chat link titles and URLs, so it can render folder markers and counts.
- Page-level UI state needed by individual features (e.g., whether a message just sent successfully, so the counter can increment).
- Visible conversation messages for enabled search and message navigation, selected quotes and annotations, or a transcript export or context packet you request.
- The input editor for enabled input statistics, recipe shortcuts, draft protection and queue operations.
- Saved Chat Notes metadata and note text when you explicitly insert a local context reference or pinned-note packet into the composer.

### Additional boundaries

- Drafts do not become saved prompts or queued messages until you choose to save or enqueue them.
- A live search index can include messages viewed earlier on this page. Exports, annotations, imported records and restore snapshots may persist after the page closes.
- Transcript capture records visible text and supported structure. It does not download attachment files.
- The content script only runs on `https://gemini.google.com/*`.

## Permissions and why

| Permission | Why |
|---|---|
| `storage` | Persist local insights, collections, archives, recipes, queue items, annotations, preferences, enabled state, and restore progress in `chrome.storage.local`. |
| `contextMenus` | Add a "Reset Panel Position" item to the extension's toolbar-icon right-click menu. |
| Host: `https://gemini.google.com/*` | The only site the content script runs on. The extension does **not** request `<all_urls>` or any other host permission. |

The extension has **no** `tabs`, `webRequest`, `cookies`, `history`, `bookmarks`, `clipboardRead`, or `identity` permissions. It cannot see other tabs or your browsing history.

## What the extension does not do

- No analytics SDK, no Sentry, no Google Analytics, no telemetry of any kind.
- No remote code loading, no `eval`, no `new Function`, no `innerHTML`.
- No background syncing, no Primer++ cloud backup, no account creation. A portable backup is an explicit browser download; any later sync performed by your browser, operating system, or chosen folder is outside Primer++.
- No advertising, no monetization.

You can verify all of the above by reading the source: <https://github.com/Shallow-dusty/primer-pp>.

## Exporting and deleting your data

- **Export and backup**: archive/export actions produce files through the browser download flow. Usage exports contain local insights. Transcript archives contain visible conversation text captured only after you start the action; selected-chat capture records failed/empty items instead of fabricating content. Portable backup exports only the selected local feature stores. Context-packet insertion writes only into the Gemini composer and does not auto-send.
- **Restore**: before writing, a portable backup is parsed, version-checked, normalized, de-duplicated, and previewed. Selected restore operations keep local rollback/resume state; they do not upload the backup.
- **Delete**: use Primer++ feature controls to delete the relevant local record, remove the extension and its site data through the browser's extension/storage controls, or use your userscript manager's storage controls. Uninstall behavior varies by browser and userscript manager, so confirm stored data there if you need a complete wipe.

## Children's privacy

The extension does not knowingly collect data from anyone, including children under 13. It does not collect data at all.

## Changes to this policy

Material changes will be reflected by bumping the date at the top of this document and noted in the project's `docs/ROADMAP.md` and Release notes.

## Contact

Issues, questions, or suggestions: <https://github.com/Shallow-dusty/primer-pp/issues>.

---

_`Primer++ for Gemini™` is an unofficial community project. Gemini™ is a trademark of Google LLC. This project is not affiliated with, endorsed by, or sponsored by Google._
