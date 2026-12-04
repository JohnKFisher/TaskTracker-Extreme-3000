# DECISIONS

## 2026-12-04 — Retain Homegrown Apps direct launch with a narrow FinderInfo delivery warning
Rationale: The signed and notarized original app, publication copy, and permanent archive pass full strict verification. Finder replacement plus iCloud synchronization can add `com.apple.FinderInfo` to the outer bundle, causing full strict verification of the delivered copy to fail while recursive signature, strict symlink, notarization, Gatekeeper, and Apple distribution checks remain valid. Keep Homegrown Apps as the convenient direct-launch destination. Permit only this observed outer-bundle metadata case through the central verifier's explicit private-delivery mode, which reports `accepted_with_delivery_metadata_warning`, rejects resource forks and nested FinderInfo, and proves full strict verification on an equivalent copy with only the outer FinderInfo removed. Keep full strict verification mandatory for build outputs, archives, signing, notarization, and official external distribution. Requalify after macOS updates; retain local installation from synchronized artifacts as a contingency, not the current architecture.
Status: approved

## 2026-12-04 — Build macOS Public artifacts through Cernan's centralized distribution path
Rationale: A normal Tauri universal build does not by itself prove the app has the required Developer ID signature, Hardened Runtime, secure timestamp, notarization ticket, staple, or Gatekeeper acceptance. The Public lane now builds the universal `.app` without Tauri signing, pins a build-specific project attestation and verifier policy, signs and notarizes through the centralized Cernan services, then packages the stapled app into a UDZO image with the existing Applications-folder install affordance. The final app and DMG are independently verified before they are considered distribution-ready. The project's GitHub workflows remain available and unchanged; a version-only build qualification push uses `[skip ci]` so it does not invoke the automatic release workflow.
Status: approved

## 2026-12-04 — Keep Task Tracker's supported build categories focused
Rationale: The app has no separate developer-only product features or App Store distribution lane. Internal builds continue to use the existing local development/build workflow. Public builds explicitly disable Tauri WebView developer tools and use the centralized distribution requirements. A separate Development edition should be added only if the project gains a concrete developer-feature set worth shipping.
Status: approved

## 2026-04-11 — Use Tauri v2 for the desktop shell
Rationale: The current app is a cross-platform personal desktop tool and the repo already uses a Tauri v2 structure with a native shell plus web UI. This keeps the app lightweight and avoids Electron-level overhead for a sidebar utility.
Status: approved

## 2026-04-11 — Keep the frontend lightweight and framework-free
Rationale: The renderer is currently plain HTML, CSS, and JavaScript with a vendored drag-and-drop library rather than a heavy frontend framework. That fits the project goal of low friction, inspectable behavior, and minimal dependency churn.
Status: approved

## 2026-04-11 — Store user data locally in JSON, with optional user-chosen sync
Rationale: The current design keeps tasks, notes, config, and hidden-ticket state in local JSON files, and allows an optional sync folder chosen by the user for cross-machine sharing. This supports a local-first workflow while keeping the data inspectable and recoverable.
Status: approved

## 2026-04-11 — Keep machine-specific settings out of synced data
Rationale: The app intentionally keeps `local-settings.json` and window state machine-local while syncing only the user content that benefits from cross-device sharing. That avoids accidental propagation of per-machine UI state.
Status: approved

## 2026-04-11 — Treat Desk365 as an integration, not the product core
Rationale: The codebase and README both position the kanban task board, notes, and local persistence as the core experience, with Desk365 ticket fetching layered on top. This keeps the app useful even when the ticket integration is unavailable or unconfigured.
Status: approved

## 2026-04-11 — Build and distribute through GitHub Actions artifacts
Rationale: The repo already uses a multi-platform GitHub Actions workflow that builds Windows and macOS artifacts on pushes to `main` and manual dispatch. That matches the project's documented distribution path and avoids making local Rust toolchains a release prerequisite.
Status: superseded

## 2026-04-11 — Windows is the primary UX tie-breaker
Rationale: The project still targets both Windows and macOS, but platform-specific UX decisions now resolve in favor of Windows conventions unless there is an explicit exception. This keeps the cross-platform behavior predictable and matches the current product direction.
Status: approved

## 2026-04-11 — Store Desk365 API keys only in the OS credential store
Rationale: `config.json` now stores only non-secret Desk365 settings, while the API key lives in the platform credential store. This removes plaintext secret storage without adding any network dependency or hidden fallback.
Status: approved

## 2026-04-11 — Use version.json as the single checked-in version source
Rationale: App version/build metadata now comes from `version.json`, with helper scripts to sync tracked files and bump patch/build values intentionally. This replaces the old gitignored build-counter flow and makes builds reproducible from committed source.
Status: approved

## 2026-04-11 — Do not silently fall back when a configured sync folder is unavailable
Rationale: If the chosen shared-data folder disappears, the app now reports that condition and pauses shared-data access instead of writing divergent local copies. This protects data integrity and makes degraded states visible.
Status: approved

## 2026-04-11 — Prefer one Windows installer and a universal macOS DMG in CI
Rationale: For this personal-use app, publishing one Windows NSIS installer is less confusing than publishing both an installer and a portable EXE, while macOS distribution is cleaner as a single universal DMG than as split architecture artifacts. This keeps the default downloads simple and platform-appropriate.
Status: approved

## 2026-04-11 — Separate push-build artifacts from tagged GitHub releases
Rationale: Building on every push to `main` keeps fast feedback and downloadable artifacts available, while publishing GitHub Releases only from version tags avoids cluttering Releases with every commit. This creates a cleaner release path without losing automatic CI builds.
Status: approved

## 2026-04-12 — Ad-hoc sign macOS CI builds when Apple signing credentials are not configured
Rationale: A macOS `.app` downloaded from the internet is more reliable on Apple Silicon when it is at least ad-hoc signed, even if full Developer ID signing and notarization are not available yet. This improves the default build quality while still being honest that Gatekeeper exceptions may remain necessary.
Status: superseded by Developer ID signing/notarization workflow

## 2026-04-12 — On macOS, closing the main window saves and quits instead of hiding to tray
Rationale: The app runs as an accessory on macOS, so hiding the only window makes recovery awkward without a dock icon. Keeping the tray-first hide behavior on Windows preserves the primary-platform workflow while making macOS close semantics practical.
Status: approved

## 2026-04-12 — Treat version bumps on main as release-publish triggers
Rationale: For this repo, increasing the checked-in app version means the work is intentionally ready to publish for now. Releasing directly from `main` when `version.json` changes matches that workflow better than requiring a separate manual tag push.
Status: approved

## 2026-04-13 — Keep Desk365 ticket payloads machine-local while syncing only shared task state
Rationale: Tasks, notes, Desk365 hostname config, and hidden-ticket state benefit from cross-machine sharing, but live Desk365 ticket payloads are fresher and less collision-prone when each machine fetches them directly. This keeps shared storage smaller and avoids turning the sync folder into a ticket cache.
Status: approved

## 2026-04-13 — Use revisioned shared JSON with watcher-driven refresh and conservative merge behavior
Rationale: The shared-folder workflow now needs to tolerate two machines running at once, so the app adds document revisions, file watching, periodic reconciliation, merge-safe task/hidden-ticket saves, and one-time legacy-path import when a new sync folder is chosen. This favors convergence and visible warnings over silent overwrites.
Status: approved

## 2026-04-13 — On first rebuilt launch, import legacy local shared data without auto-adopting old sync paths
Rationale: The first Windows launch after the rebuild should recover old tasks and config automatically when legacy local data exists, but it should do so conservatively by importing into the new local app-data location rather than silently repointing the app at an old synced folder. This reduces surprise and preserves explicit sync-folder choice.
Status: approved

## 2026-04-13 — Use Sortable fallback drag mode and expose a manual legacy import button
Rationale: WebView2 drag behavior on Windows proved less reliable with the native drag path, so the kanban now uses Sortable's fallback drag handling for more predictable cross-column moves. A manual settings button to scan known legacy locations gives the owner an explicit recovery path if first-run import misses older task/config files.
Status: approved

## 2026-04-13 — GitHub Releases should describe commit changes since the previous release
Rationale: Fixed placeholder release notes are too vague to be useful, especially for personal builds that may accumulate several targeted fixes between version bumps. The release workflow now generates the body from commit subjects since the prior release tag while skipping the routine version-bump commit.
Status: approved

## 2026-04-13 — Normalize picked storage paths and allow explicit legacy-file import
Rationale: Windows storage bugs showed that relying only on automatic legacy scanning and raw dialog path strings was too brittle. The app now normalizes dialog-picked filesystem paths, recovers missing sync-folder settings from legacy `local-settings.json`, and lets the owner explicitly import an older task/settings JSON file when needed.
Status: approved

## 2026-04-13 — Split task boards into Work and optional Personal views
Rationale: The existing kanban remains the work board, but a second Personal board with the same layout is now supported in the same shared task document via a per-task `board` field. Personal-tab visibility is machine-local through local settings so each machine can choose whether to surface it without changing synced shared data.
Status: approved

## 2026-04-17 — Auto-expand collapsed categories when tasks are added, except Done
Rationale: Collapsing a category is a deliberate space-saving choice, but adding a task to a collapsed category while it stays hidden creates confusion about whether the add worked. Auto-expanding on task gain makes the result immediately visible. Done is explicitly excluded because the user may want it permanently collapsed and tasks landing there (via move, sync, or auto-archive) should not override that.
Status: approved

## 2026-04-17 — Tab counts exclude Done tasks
Rationale: Done tasks are complete work awaiting auto-deletion; showing them in the tab count inflates the apparent workload and makes the count less useful as a quick gauge of remaining work.
Status: approved

## 2026-04-17 — Pin button visual state: gray when off, red when always-on-top is active
Rationale: The icon alone (📌) is ambiguous without a clear active/inactive state. Using a distinct red color for active and a dimmed gray for inactive makes the always-on-top state immediately readable at a glance without any additional UI.
Status: approved

## 2026-04-17 — Standing column is optional, defaulting to visible
Rationale: Standing is a useful catch-all for recurring or ambient tasks, but not every workflow needs it. Making it toggleable in Settings > Layout per machine lets the owner try living without it without losing any data — tasks in Standing are preserved and return if the column is re-enabled.
Status: approved

## 2026-04-17 — Update check: check-and-notify only, no silent auto-install
Rationale: A full silent auto-updater requires cryptographic signing infrastructure and would force a change from portable EXE to a bundled Windows installer. For a personal app used on a handful of machines, a lightweight startup check against the GitHub releases API that shows a clickable banner when a new version exists gives the benefit of awareness with almost none of the complexity.
Status: approved

## 2026-04-17 — Auto-capitalize the first character of new task titles
Rationale: Task titles typed in lowercase first letter are common and look inconsistent in the board. Capitalizing at entry is low-friction and easy to override; it avoids making every card look like a note fragment.
Status: approved

## 2026-04-17 — Settings page: merge Storage + Sync Folder, rename Tabs → Layout, reorder
Rationale: Storage status and sync folder configuration are the same topic and were unnecessarily split. The Tabs section was renamed Layout because it now controls column visibility too, not just tab visibility. Appearance moved to the top as the most frequently touched section.
Status: approved

## 2026-04-17 — New ticket button in the tickets bar opens the Desk365 create-ticket page
Rationale: The tickets panel is read-only by design (it shows existing tickets), but opening a new ticket is a natural companion action. A small + button in the existing bottom bar opens the Desk365 create-ticket URL derived from the configured domain, adding no new vertical space and staying hidden until a domain is configured.
Status: approved

## 2026-04-17 — Remove legacy hardcoded personal OneDrive path from migration helper
Rationale: The legacy import path contained a personal organization name. Since the migration is one-time and flagged complete on any machine that has already run the app, the path can be removed without data loss risk. The function now returns None.
Status: approved

## 2026-05-05 — Suppress renderAllColumns during active task card edit
Rationale: The notes textarea called saveTasks on every keystroke; the resulting persistTasks call replaced the tasks array and re-rendered all columns, destroying the expanded card mid-edit. Now renderAllColumns is skipped when a card is expanded, and DOM values are patched back into the newly-created task object so in-flight edits are not lost.
Status: approved

## 2026-05-05 — Keyboard navigation on task cards
Rationale: Cards are now focusable (tabIndex 0). Arrow keys navigate within a column, Enter expands, Escape collapses with focus restored, and Delete/Backspace triggers the delete confirm. Reduces mouse dependency for common board operations.
Status: approved

## 2026-05-05 — Move to Done option in delete confirm dialog
Rationale: When clicking the delete X on a task, a third button between Cancel and Delete lets the user move the task to Done instead of deleting it. Uses the existing column-move path so the task participates in sync and auto-purge normally.
Status: approved

## 2026-05-05 — Stale task tint based on createdAt, 7 business days threshold
Rationale: Cards whose createdAt is 7+ weekdays old get a faint amber background tint so long-lived tasks are visually distinguishable. Uses createdAt (not updatedAt) so editing a task does not reset the indicator. Threshold counts Mon–Fri only.
Status: approved

## 2026-05-06 — Stale tint strength increased from 7% to 18% amber color-mix
Rationale: The original 7% amber tint was too subtle to be useful in practice. Bumped to 18% to make stale cards clearly distinguishable without being visually noisy.
Status: approved

## 2026-05-06 — Apply stale tint to Desk365 ticket cards at 5 business days
Rationale: Tickets that have not been updated in 5+ business days should be visually flagged the same way tasks are, using the same amber tint and the shared businessDaysSince utility. Threshold is 5 days (not 7) since tickets tend to move faster than kanban tasks.
Status: approved

## 2026-05-06 — Suppress renderAllColumns when a task card is expanded
Rationale: Remote-triggered loadTasks calls were re-rendering the board mid-edit, collapsing the expanded card and discarding in-flight text. loadTasks now mirrors the same expanded-card guard that persistTasks already had: skip re-render when a card is open, and patch current input values back into the task model so nothing is lost.
Status: approved

## 2026-05-06 — Adaptive reconcile interval: 60s start, +10s per quiet cycle, 5 min max
Rationale: A fixed 60-second reconcile sweep is wasteful in GCS mode (primary sync path) and folder mode (file watcher handles live changes). The interval now starts at 60s and grows by 10s each quiet cycle up to 5 minutes. A real file-watcher event resets it to 60s immediately, keeping worst-case lag at 5 minutes for GCS while reducing polling noise during quiet periods.
Status: approved

## 2026-05-06 — Optional GCS sync backend as alternative to folder-based sync
Rationale: iCloud Drive folder sync has reliability issues (slow propagation, .icloud placeholder files, Windows requires iCloud app). An optional Google Cloud Storage path using a service account key provides direct HTTP-based sync that works identically on both platforms with no cloud drive app required. Folder sync remains the fallback. GCS credentials are stored in local-settings.json (machine-local, not synced). The existing revisioned JSON document model is preserved; GCS replaces only the file I/O layer.
Status: approved

## 2026-05-06 — GCS migration utility copies existing files to bucket on first GCS setup
Rationale: A one-time migrate command uploads current tasks, notes, config, and hidden-ticket files from local/sync-folder storage to the configured GCS bucket, allowing a smooth transition without manual file management. Existing GCS data is overwritten by the migration; this is safe because the migration is owner-initiated.
Status: approved

## 2026-05-06 — Skip .icloud placeholder files in shared-data watcher
Rationale: iCloud Drive creates zero-byte .icloud placeholder files (e.g. tasks.json.icloud) when the real file has not yet downloaded locally. The file watcher was triggering on these paths and attempting to read them as valid JSON. Paths ending in .icloud are now filtered out before any read attempt.
Status: approved

## 2026-09-21 — Ticket sort toggle lives on the tickets status line, not the bottom bar
Rationale: The tickets panel needed a quick switch between newest-first and alphabetical order. The bottom tickets bar (Refresh / Show hidden / Reconnect / +) is already full at the app's 380px default width, so a segmented Newest / A–Z control sits at the right of the existing status line instead, costing no new vertical space. The order is a view preference only — it re-renders the cached list and never re-fetches from Desk365 — and is stored in machine-local `local-settings.json` alongside the other layout preferences.
Status: approved

## 2026-09-21 — Chronological ticket order falls back to ticket number for the whole list
Rationale: Desk365 `CreatedAt` values reach the renderer in whichever shape the tenant's API returned, so they are not guaranteed to parse. Rather than mixing a date key and a ticket-number key inside one comparator — which can be non-transitive and let the sort produce an arbitrary order — the renderer checks once whether every ticket in the list has a parseable date and sorts the whole list by date or by ticket number accordingly. Ticket numbers increase over time, so they remain a faithful chronological proxy.
Status: approved

## 2026-09-21 — Every per-machine preference must be a declared, normalized LocalSettings field
Rationale: The color theme was saved through `saveLocalSettingsPatch` like every other per-machine preference, but `LocalSettings` had no matching `color_theme` field. Serde dropped the unknown key on the way in, and `save_local_settings` wrote the file back without it, so the preference silently reset on every launch while the UI and the docs both claimed it was saved. A renderer-side preference is therefore only considered persisted once it has a field on `LocalSettings` and a case in `normalize_local_settings`. Preferences with a fixed set of valid values are stored as `Option<String>` and normalized to a known value rather than relying on `#[serde(default = "...")]` alone, because the struct derives `Default` and `read_or_default` uses that derived default when `local-settings.json` does not exist yet — a serde field default would not cover that path.
Status: approved

## 2026-09-21 — Notes schema v4 adds Short-Term and relabels General as Long-Term without renaming its field
Rationale: The Notes tab now carries three stacked sections — For next meeting, Short-Term, Long-Term. Short-Term is a genuinely new field (`shortTermNotes`), so the document schema moves to v4. Long-Term is only a relabelling of the old "General" section and deliberately keeps its original `generalNotes` storage key: renaming it would have required moving text that an older build sharing the same synced `notes.json` still expects under the old key, and that build would then show the section empty and save the emptiness back. Migration is therefore purely additive in both directions for existing content — v3 documents load with Short-Term empty, and v2's single `content` blob continues to land in Long-Term.
Status: approved

## 2026-09-21 — A new notes section is not readable by older builds sharing the same synced file
Rationale: Because `NotesDocument` does not use `deny_unknown_fields`, a pre-v4 build that opens a v4 `notes.json` silently drops `shortTermNotes` and writes the document back without it, losing whatever was typed there. This is inherent to adding a field to a shared, multi-machine document rather than a defect in the v4 change, and it is the same hazard the v2-to-v3 split carried. Every machine syncing the same tasks and notes should be updated to the build that introduced Short-Term before that section is relied on.
Status: approved

## 2026-09-21 — LocalSettings implements Default by hand instead of deriving it
Rationale: `read_or_default` returns `LocalSettings::default()` when `local-settings.json` is absent, but serde's `#[serde(default = "...")]` attributes only run when a document is actually parsed. A derived `Default` therefore produced a different set of preferences than an empty settings file would — `show_standing_column` came out `false` on a fresh install despite `default_true`, hiding the Standing column on every new machine. `Default` is now written out by hand to mirror the serde attributes field for field, and `derived_default_matches_an_empty_settings_document` asserts the two paths stay equal so a future field cannot reintroduce the split. This is the same root cause as the dropped `colorTheme` preference: per-machine settings must agree across every path that can produce them.
Status: approved

