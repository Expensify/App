"""Extract task timing without including build environment or command output."""

import collections
import csv
import json
import re
import sys
from pathlib import Path

output = Path(sys.argv[1])
activity = json.load(sys.stdin)
start_time = activity["startTime"]
target_pattern = re.compile(r"\(in target '([^']+)' from project '([^']+)'\)")
totals = collections.Counter()
counts = collections.Counter()

with (output / "tasks.csv").open("w", newline="") as task_file:
    writer = csv.writer(task_file)
    writer.writerow(["start_seconds", "duration_seconds", "kind", "target", "project", "title"])
    for step in activity["subsections"]:
        title = step["title"]
        command = step.get("commandInvocationDetails", {}).get("commandDetails", "").split("\n", 1)[0]
        kind = command.split(maxsplit=1)[0] if command else title.split(maxsplit=1)[0]
        match = target_pattern.search(command)
        target, project = match.groups() if match else ("", "")
        duration = step["duration"]
        start = step.get("startTime", start_time) - start_time
        writer.writerow([round(start, 6), round(duration, 6), kind, target, project, title[:200]])
        totals[kind, target] += duration
        counts[kind, target] += 1

(output / "activity-summary.json").write_text(json.dumps({
    "duration_seconds": activity["duration"],
    "result": activity.get("result"),
    "cumulative_task_time": [
        {"kind": kind, "target": target, "duration_seconds": round(duration, 6), "tasks": counts[kind, target]}
        for (kind, target), duration in totals.most_common()
    ],
}, indent=2))
