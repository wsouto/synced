# Synced

Brave browser extension to facilitate the access to synced devices open tabs.

## Install (Brave Origin on Linux)

No clone or browser store required. Paste this block into Bash on Omarchy/Linux.
It requires `curl`, `bsdtar`, and GNU `/usr/bin/mv` with `--exchange` support.

```bash
(
  set -euo pipefail
  version=0.1.0
  base="$HOME/.local/share"
  dest="$base/synced-tabs"
  marker="$dest/.synced-tabs-install"

  if [[ -L "$dest" ]] || { [[ -e "$dest" ]] &&
    [[ ! -d "$dest" || ! -f "$marker" || -L "$marker" ]]; }; then
    printf 'Refusing to replace unmanaged path: %s\n' "$dest" >&2
    exit 1
  fi

  mkdir -p "$base"
  stage=$(mktemp -d "$base/.synced-tabs.XXXXXXXX")
  trap 'rm -rf -- "$stage"' EXIT
  curl -fsSL --proto '=https' --proto-redir '=https' \
    "https://github.com/wsouto/synced/archive/refs/tags/v${version}.tar.gz" \
    -o "$stage/source.tar.gz"
  mkdir "$stage/new"
  bsdtar -xf "$stage/source.tar.gz" -C "$stage/new" --strip-components 2 "synced-${version}/src/"

  if [[ -n "$(find "$stage/new" -type l -print -quit)" ]]; then
    printf 'Release archive contains a symbolic link.\n' >&2
    exit 1
  fi
  for file in manifest.json background.js sessions.js popup.{html,js,css} icons/icon{16,48,128}.png; do
    if [[ ! -f "$stage/new/$file" || ! -s "$stage/new/$file" ]]; then
      printf 'Missing or empty release file: %s\n' "$file" >&2
      exit 1
    fi
  done
  printf '%s\n' "$version" > "$stage/new/.synced-tabs-install"

  if [[ -d "$dest" && ! -L "$dest" && -f "$marker" && ! -L "$marker" ]]; then
    /usr/bin/mv -T --exchange --no-copy "$stage/new" "$dest"
  else
    /usr/bin/mv -T --no-clobber "$stage/new" "$dest"
    if [[ -d "$stage/new" ]]; then
      printf 'Refusing to replace existing path: %s\n' "$dest" >&2
      exit 1
    fi
  fi
  printf 'Installed Synced Tabs in %s\n' "$dest"
)
```

1. Open `brave://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `~/.local/share/synced-tabs`, the folder printed by the command.
3. Open **Synced Tabs** to verify it works. If you previously loaded it from a clone, disable or remove that old entry, then pin the new entry from the extensions menu.

Keep the installed folder in place. It is independent of the checkout and is
replaced completely on each update; don't keep personal files there.

To update, run the install block from the [latest release](https://github.com/wsouto/synced/releases/latest),
then click **Reload** on the existing Synced Tabs entry in `brave://extensions`.

For development only, load the checkout's `src/` directory instead.

## Tests

```bash
node test/popup.test.js
node test/background.test.js
```

Open `test/popup.html` in Brave Origin. The title should read `PASS: popup checks`. The page uses simulated devices and restore failures, not your sync chain.
