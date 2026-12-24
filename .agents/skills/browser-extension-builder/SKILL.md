---
name: browser-extension-builder
description: Use when changing, debugging, or reviewing Synced Tabs for Brave Origin, including the popup, synced sessions, restores, toolbar badge, manifest permissions, and unpacked extension packaging.
---

# Synced Tabs extension

Start at `src/manifest.json` and trace the affected path. All paths below are relative to the repository root. Keep runtime assets inside `src/` and permissions limited to the behavior being implemented.

## Session data and privacy

- Keep session normalization and counting in `src/sessions.js`, shared by the popup and service worker. Count the same tabs the popup can restore: include standalone tabs and window tabs with a `sessionId`, even when a window has no ID.
- Treat device names, titles, and URLs as untrusted, private data. Render them as text. Keep tabs usable without metadata, and use only Brave's `/_favicon/` service for icons. Never fetch a synced `favIconUrl` directly.

## Popup and worker boundaries

- **Refresh:** In `src/popup.js`, allow devices to arrive after the first read. Keep polling bounded, preserve focus and inline errors when the list is unchanged, and retain the last usable list on a read failure. Offer a retry when no list is available.
- **Badge:** Send the displayed count to `src/background.js` rather than reading sessions again. Badge errors must not hide tabs. Keep the worker's startup, install, and alarm refreshes independent of the popup.
- **Restore:** Restore by session ID, not by opening the displayed URL. For **Open all**, restore each window once, falling back to its individual tabs only when the window ID is missing. Run bulk restores in the worker because the first restore can close the popup. Attempt all targets and report failures even after the popup closes.

## Verify the affected paths

- Run the relevant [README tests](../../../README.md#tests). Use both Node scripts for shared session logic or popup–worker messages. For popup behavior, also open `test/popup.html` as a local file in Brave Origin: its favicon check expects `file:`. This harness simulates devices, not a live sync chain.
- For manifest, worker registration, or real browser UI changes, load `src/` unpacked in an isolated profile. Check the affected surface and extension errors. An empty profile can verify the empty state, not cross-device sync.
- For packaged file changes, check `install.sh` against the required assets. For installer changes, generate the version-pinned asset with `bash .github/prepare-release.sh vX.Y.Z OUTPUT_DIR` using a matching manifest and dated changelog section. Test fresh install and update with a temporary `HOME` against an available release archive. The generated installer downloads the tag, not the working tree.
