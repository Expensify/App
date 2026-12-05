"""Emit only timing, memory and cache measurements from an isolated replay."""

from collections import Counter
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
    log = path.read_text(errors='replace')
    for key, field in fields.items():
        match = re.search(fr'^\s*{field}:\s+([\d.]+)$', log, re.MULTILINE)
        if match:
            values[key] = float(match.group(1))
    return values


def get_loader_cpu_samples(path):
    # Only aggregate known loader stacks. Do not publish arbitrary paths or profile contents.
    loaders = ('cjs-inline-requires-loader.mjs', 'fullstory-annotation-loader.mjs', 'worklets-loader.mjs', 'oxc-react-compiler-loader.mjs')
    profile = json.loads(path.read_text())
    nodes = {node['id']: node for node in profile['nodes']}
    parents = {child: node['id'] for node in nodes.values() for child in node.get('children', [])}
    samples = Counter({'other': 0})
    for sample, duration in zip(profile.get('samples', []), profile.get('timeDeltas', [])):
        function = sample
        while function in nodes:
            url = nodes[function]['callFrame']['url']
            loader = next((loader for loader in loaders if url.endswith('/' + loader)), None)
            if loader:
                samples[loader] += duration
                break
            function = parents.get(function)
        else:
            samples['other'] += duration
    return {key: round(value / 1_000_000, 3) for key, value in samples.items()}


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
        'cpu_profile_seconds': [get_loader_cpu_samples(profile) for profile in sorted(root.glob('*.cpuprofile'))],
    }


if __name__ == '__main__':
    print(json.dumps(summarize_run(Path(sys.argv[1]), sys.argv[2])))
