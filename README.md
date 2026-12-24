# Synced

Brave browser extension to facilitate the access to synced devices open tabs.

## Install (Brave Origin on Linux)

Install the latest stable release without cloning the repository:

```bash
curl -fsSL https://github.com/wsouto/synced/releases/latest/download/install.sh | bash
```

This runs the [release installer](https://github.com/wsouto/synced/releases/latest/download/install.sh).
It requires Bash, `curl`, `bsdtar`, and GNU `/usr/bin/mv` with `--exchange` support.

1. Open `brave://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `~/.local/share/synced-tabs`, the folder printed by the command.
3. Open **Synced Tabs** to verify it works. If you previously loaded it from a clone, disable or remove that old entry, then pin the new entry from the extensions menu.

Keep the installed folder in place. It is independent of the checkout and is
replaced completely on each update; don't keep personal files there.

**Updates:** Run the same command, then click **Reload** on the existing Synced Tabs entry in `brave://extensions`.

For development only, load the checkout's `src/` directory instead.

## Tests

```bash
node test/popup.test.js
node test/background.test.js
```

Open `test/popup.html` in Brave Origin. The title should read `PASS: popup checks`. The page uses simulated devices and restore failures, not your sync chain.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [changelog](CHANGELOG.md).

## Releasing

1. Set the new version in `src/manifest.json` and move the release notes from `Unreleased` in `CHANGELOG.md` to a dated heading, for example `## [0.1.1] - YYYY-MM-DD`. Update the comparison links.
2. Commit those changes on `main`, then push `main` and a matching tag such as `v0.1.1`.

The release workflow runs the tests, takes the notes from that changelog section, and publishes the draft only after attaching the installer pinned to the tag. Pushing `main` alone does not publish anything.
