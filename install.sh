#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
target_root="${1:-${CODEX_SKILLS_HOME:-$HOME/.agents/skills}}"
target_dir="$target_root/type-interface-organizer"

mkdir -p "$target_root"
rm -rf "$target_dir"
cp -R "$repo_root/skills/type-interface-organizer" "$target_dir"

echo "Installed type-interface-organizer to $target_dir"
echo "Start a new Codex session to make the skill visible."

