#!/bin/sh
# build.sh [--shape] : rebuild every kit into out/, six at a time. Fails if any kit has a PROBLEM.
here=$(cd "$(dirname "$0")" && pwd)
export here KIT="$here/../../.claude/skills/sculta-sprite-kit/scripts/kit.py" FLAG="$1"
ls "$here"/kits/*.json | grep -v style.json | xargs -n 1 -P 6 sh -c 'python3 "$KIT" "$0" --out "$here/out" $FLAG || exit 1'
