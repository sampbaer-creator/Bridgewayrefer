#!/usr/bin/env bash
# Read-only registry inventory. Results are review candidates, not a deletion allow-list.
set -euo pipefail
: "${ACR_NAME:?Set ACR_NAME to the registry to inspect}"
KEEP_DAYS="${KEEP_DAYS:-30}"
KEEP_RECENT="${KEEP_RECENT:-10}"
[[ "$KEEP_DAYS" =~ ^[1-9][0-9]*$ && "$KEEP_RECENT" =~ ^[1-9][0-9]*$ ]] || { echo "Retention values must be positive integers." >&2; exit 2; }
for repo in bridgeway-api bridgeway-web; do
  az acr repository show-tags --name "$ACR_NAME" --repository "$repo" --detail --orderby time_desc --output json |
    python3 -c '
import json, sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
repo, days, keep = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
tags = json.load(sys.stdin)
groups = defaultdict(list)
for t in tags:
    if not t.get("digest") or not t.get("name"):
        raise SystemExit("Incomplete tag metadata; refusing to classify.")
    stamp = t.get("lastUpdateTime") or t.get("createdTime")
    if not stamp:
        raise SystemExit("Missing timestamp; refusing to classify.")
    when = datetime.fromisoformat(stamp.replace("Z", "+00:00"))
    if when.tzinfo is None:
        raise SystemExit("Missing timezone; refusing to classify.")
    groups[t["digest"]].append((when, t["name"]))
ranked = sorted(groups.items(), key=lambda kv: max(t[0] for t in kv[1]), reverse=True)
cutoff = datetime.now(timezone.utc) - timedelta(days=days)
print(f"{repo}: {len(tags)} tags, {len(groups)} unique tagged digests")
for idx, (digest, aliases) in enumerate(ranked):
    latest = max(t[0] for t in aliases)
    if idx >= keep and latest < cutoff:
        print(f"REVIEW ONLY {repo}@{digest} (last tag update {latest.date()}, aliases: {len(aliases)})")
print("No deletions made. All revisions, jobs, external consumers and rollback pins require independent verification.")
' "$repo" "$KEEP_DAYS" "$KEEP_RECENT"
done
