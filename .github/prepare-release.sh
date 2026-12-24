#!/usr/bin/env bash
set -euo pipefail

tag=${1:?Usage: bash .github/prepare-release.sh TAG OUTPUT_DIR}
output=${2:?Usage: bash .github/prepare-release.sh TAG OUTPUT_DIR}
if [[ ! "$tag" =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]; then
  printf 'Expected a stable release tag (vMAJOR.MINOR.PATCH), got %s\n' "$tag" >&2
  exit 1
fi
version=${tag#v}
manifest_version=$(node -p 'require("./src/manifest.json").version')
if [[ "$version" != "$manifest_version" ]]; then
  printf 'Tag %s does not match manifest version %s\n' "$tag" "$manifest_version" >&2
  exit 1
fi

notes=$(awk -v heading="## [$version] - " '
  /^## / { active = index($0, heading) == 1 }
  active && !/^## / && !/^\[[^]]+\]:/ {
    if (NF || body) body = body $0 "\n"
  }
  END { printf "%s", body }
' CHANGELOG.md)
if [[ -z "$notes" ]]; then
  printf 'No release notes for %s in CHANGELOG.md\n' "$tag" >&2
  exit 1
fi

mkdir -p "$output"
printf '%s\n' "$notes" > "$output/notes.md"
{
  IFS= read -r shebang
  printf '%s\nset -- %s\n' "$shebang" "$version"
  cat
} < install.sh > "$output/install.sh"
bash -n "$output/install.sh"
