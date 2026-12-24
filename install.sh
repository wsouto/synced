#!/usr/bin/env bash
(
  set -euo pipefail
  version=${1:?Usage: bash install.sh VERSION}
  if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    printf 'Expected a version in MAJOR.MINOR.PATCH form, got %s\n' "$version" >&2
    exit 1
  fi
  base="$HOME/.local/share"
  dest="$base/synced-tabs"
  marker="$dest/.synced-tabs-install"

  mkdir -p "$base"
  stage=$(mktemp -d "$base/.synced-tabs.XXXXXXXX")
  trap 'rm -rf -- "$stage"' EXIT
  curl -fsSL --proto '=https' --proto-redir '=https' \
    "https://github.com/wsouto/synced/archive/refs/tags/v${version}.tar.gz" \
    -o "$stage/source.tar.gz"
  mkdir "$stage/new"
  bsdtar -xf "$stage/source.tar.gz" -C "$stage/new" --strip-components 2 "synced-${version}/src/"

  link=$(find "$stage/new" -type l -print -quit)
  if [[ -n "$link" ]]; then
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

  if [[ ! -e "$dest" && ! -L "$dest" ]]; then
    /usr/bin/mv -T --no-clobber "$stage/new" "$dest"
    if [[ -d "$stage/new" ]]; then
      printf 'Refusing to replace existing path: %s\n' "$dest" >&2
      exit 1
    fi
  elif [[ -d "$dest" && ! -L "$dest" && -f "$marker" && ! -L "$marker" ]]; then
    /usr/bin/mv -T --exchange --no-copy "$stage/new" "$dest"
  else
    printf 'Refusing to replace unmanaged path: %s\n' "$dest" >&2
    exit 1
  fi
  printf 'Installed Synced Tabs %s in %s\n' "$version" "$dest"
  printf 'Open brave://extensions and load this folder unpacked, or click Reload if already installed.\n'
)
