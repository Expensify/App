"""Report bundle scheduling and check staged files against the unsigned app."""

import csv
import filecmp
import re
import sys
from pathlib import Path

PROJECT = 'NewExpensify'
BUNDLE_TARGET = 'React Native Bundle'
COMPILE_KINDS = {'CompileC', 'SwiftCompile'}

variant, logPath, tasksPath, derivedData, configuration = sys.argv[1:]
buildDir = Path(derivedData) / 'Build'
apps = list((buildDir / 'Products' / configuration).glob('*.app'))
if len(apps) != 1:
    raise SystemExit(f'Expected one packaged app, found {len(apps)}')
app = apps[0]
bundle = app / 'main.jsbundle'
if not bundle.is_file() or bundle.stat().st_size == 0:
    raise SystemExit('The packaged Hermes bundle is missing or empty')

with Path(tasksPath).open(newline='') as taskFile:
    tasks = list(csv.DictReader(taskFile))

if variant == 'candidate':
    # Read only the dependency lines immediately following a target's graph entry.
    targetLine = r"^    Target '{}' in project '{}'"
    dependencyLines = r'(?: {8}[^\n]*\n)*'
    log = Path(logPath).read_text(errors='replace')
    stage = re.search(targetLine.format(BUNDLE_TARGET, PROJECT) + r' \(no dependencies\)$', log, re.MULTILINE)
    appTarget = re.search(
        targetLine.format(PROJECT, PROJECT) + rf'\n({dependencyLines})',
        log,
        re.MULTILINE,
    )
    if not stage:
        raise SystemExit('The bundle target is missing or has dependencies')
    if not appTarget or f"dependency on target '{BUNDLE_TARGET}'" not in appTarget[1]:
        raise SystemExit('The app does not depend on the bundle target')
    print(f'Xcode target graph: {BUNDLE_TARGET} has no dependencies; {PROJECT} depends on it')

    projectTempDir = buildDir / 'Intermediates.noindex' / f'{PROJECT}.build'
    staged = projectTempDir / f'{configuration}-react-native-bundle' / 'payload'
    files = [path for path in staged.rglob('*') if path.is_file()]
    if staged / 'main.jsbundle' not in files or len(files) < 2:
        raise SystemExit('The staged Hermes bundle and its assets were not found')
    for source in files:
        relativePath = source.relative_to(staged)
        if not filecmp.cmp(source, app / relativePath, shallow=False):
            raise SystemExit(f'Packaged file differs from the staged file: {relativePath}')
    print(f'Packaged bundle and {len(files) - 1} staged assets match byte for byte')

bundleTasks = [
    task for task in tasks
    if task['kind'] == 'PhaseScriptExecution'
    and task['target'] == (BUNDLE_TARGET if variant == 'candidate' else PROJECT)
    and (variant == 'candidate' or 'Bundle React Native code and images' in task['title'])
]
if len(bundleTasks) != 1:
    raise SystemExit(f'Expected one bundle phase in the Xcode activity log, found {len(bundleTasks)}')
bundleTask = bundleTasks[0]
start = float(bundleTask['start_seconds'])
end = start + float(bundleTask['duration_seconds'])
print(f'Bundle phase: {start:.3f}s to {end:.3f}s after Xcode build activity started ({end - start:.3f}s)')

overlaps = []
for task in tasks:
    if task['kind'] not in COMPILE_KINDS:
        continue
    taskStart = float(task['start_seconds'])
    taskEnd = taskStart + float(task['duration_seconds'])
    if taskStart < end and taskEnd > start:
        overlaps.append((max(start, taskStart), min(end, taskEnd), task['target']))

# Merge simultaneous compiler tasks so the duration is wall time rather than CPU time.
finish = start
overlapSeconds = 0
for overlapStart, overlapEnd, _ in sorted(overlaps):
    overlapSeconds += max(0, overlapEnd - max(finish, overlapStart))
    finish = max(finish, overlapEnd)
print(f'Native compile overlap: {overlapSeconds:.3f}s across {len(overlaps)} tasks')
print(f"Overlapping native targets: {', '.join(sorted({target for _, _, target in overlaps}))}")
if variant == 'candidate' and overlapSeconds == 0:
    raise SystemExit('No native compilation overlapped the candidate bundle phase')
