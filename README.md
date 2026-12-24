# Synced

Brave browser extension to facilitate the access to synced devices open tabs.

## Install (Brave Origin, unpacked)

1. Open `brave://extensions` and enable **Developer mode** (top right).
2. Click **Load unpacked** and select this repository's `src/` directory.
3. Pin "Synced Tabs" from the puzzle-piece extensions menu.

## Tests

```bash
node test/popup.test.js
node test/background.test.js
```

Open `test/popup.html` in Brave Origin. The title should read `PASS: popup checks`. The page uses simulated devices and restore failures, not your sync chain.
