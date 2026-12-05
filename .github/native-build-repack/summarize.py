"""Emit only timing, memory and cache measurements from an isolated replay."""

import json
from pathlib import Path
import re
import sys


def read_json_lines(path):
    return [json.loads(line) for line in path.read_text().splitlines()] if path.is_file() else []


def read_cache_size(path):
    return json.loads(path.read_text()) if path.is_file() else {}


def read_resource_usage(path):
    fields = {
        'user_s': 'User time \\(seconds\\)',
        'system_s': 'System time \\(seconds\\)',
        'peak_rss_kib': 'Maximum resident set size \\(kbytes\\)',
    }
    values = {}
    for key, field in fields.items():
        match = re.search(fr'^\s*{field}:\s+([\d.]+)$', path.read_text(errors='replace'), re.MULTILINE)
        if match:
            values[key] = float(match.group(1))
    return values


def summarize_run(root, run_name):
    stages = read_json_lines(root / 'stages.jsonl')
    marks = {entry['event']: entry['ms'] for entry in read_json_lines(root / 'rock-marks.jsonl')}
    return {
        'run': run_name,
        'stages': [
            {
                'name': stage['stage'],
                'wall_s': round(stage['elapsed_s'], 3),
                'exit_code': stage['exit_code'],
                **read_resource_usage(root / f'{stage["stage"]}.log'),
            }
            for stage in stages
        ],
        'marks_ms': {key: round(value, 3) for key, value in marks.items()},
        'cache_before': read_cache_size(root / 'cache-before.json'),
        'cache_after': read_cache_size(root / 'cache-after.json'),
    }


if __name__ == '__main__':
    print(json.dumps(summarize_run(Path(sys.argv[1]), sys.argv[2])))
