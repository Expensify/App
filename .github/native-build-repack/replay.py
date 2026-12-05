#!/usr/bin/env python3
"""Replay the Hybrid release JS pipeline from a dedicated App worktree."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import time


APP_REV = '561f0949e976c784788be55aaf2e0a6866778a88'
MOBILE_REV = '70b216aee343aefdbcd5396b39cf3342d3fc4e29'
HARNESS = Path(__file__).resolve().parent
UUID = re.compile(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}')
FIXED_ID = '0ded1c47-5664-4b77-95c8-c4414252690b'


def checked_output(command, cwd=None):
    return subprocess.check_output(command, cwd=cwd, text=True).strip()


def file_hash(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2) + '\n')


def read_json(path):
    return json.loads(path.read_bytes())


def resolve_command(name):
    command = shutil.which(name)
    if not command:
        raise ValueError(f'Executable not found: {name}')
    return Path(command).resolve()


def git(root, *args):
    return checked_output(['git', '-C', root, *args])


def validated_app(path):
    app = path.resolve(strict=True)
    is_ci_checkout = os.environ.get('GITHUB_ACTIONS') == 'true' and app == Path(os.environ['GITHUB_WORKSPACE']).resolve() / 'native-build-repack-source'
    if not app.name.startswith('native-build-repack') or not ((app / '.git').is_file() or is_ci_checkout):
        raise ValueError('Use a dedicated native-build-repack checkout')
    if git(app, 'rev-parse', 'HEAD') != APP_REV:
        raise ValueError(f'App must be checked out at {APP_REV}')
    mobile = app / 'Mobile-Expensify'
    if not (mobile / '.git').exists() or git(mobile, 'rev-parse', 'HEAD') != MOBILE_REV:
        raise ValueError(f'Initialize Mobile-Expensify at {MOBILE_REV}')
    if git(app, 'diff', 'HEAD', '--', 'package-lock.json'):
        raise ValueError('package-lock.json differs from the pinned lockfile')
    for relative in ('node_modules', 'node_modules/.cache', 'node_modules/.cache/rspack',
                     'build', 'build/generated', 'build/generated/ios', 'build/generated/android',
                     'build/outputs', 'build/outputs/ios', 'build/outputs/android', '.native-build-repack-replay'):
        if (app / relative).is_symlink():
            raise ValueError(f'Refusing a shared or redirected output path: {app / relative}')
    if not (app / '.env').is_file():
        raise ValueError('Provide the same App .env as the native baseline')
    return app, mobile


def digest_entries(root):
    files = {}
    if root.exists():
        for path in sorted(root.rglob('*')):
            if path.is_file():
                files[path.relative_to(root).as_posix()] = (path.stat().st_size, file_hash(path))
    return files


def cache_size(root):
    sizes = [entry.stat().st_size for entry in root.rglob('*') if entry.is_file()]
    return {'files': len(sizes), 'bytes': sum(sizes)}


def debug_id(sourcemap, path):
    camel = sourcemap.get('debugId')
    snake = sourcemap.get('debug_id')
    if not isinstance(camel, str) or not UUID.fullmatch(camel) or camel != snake:
        raise ValueError(f'Missing or mismatched debugId/debug_id in {path}')
    return camel


def check_banner(bundle, current_id):
    if f'sentry-dbid-{current_id}'.encode() not in bundle:
        raise ValueError('The packager map Debug ID does not match the JS banner')


def pin_debug_id(js_path, packager_path, evidence, js, sourcemap, original_id):
    # Freeze only the two UUID strings in the Sentry banner. Keep original Rock output as evidence.
    original = original_id.encode()
    if js.count(original) != 2:
        raise ValueError('Unexpected Debug ID usage in JS; refusing to rewrite it')
    raw_map = packager_path.read_bytes()
    if raw_map.count(original) != 2:
        raise ValueError('Unexpected Debug ID usage in packager map; refusing to rewrite it')
    (evidence / 'original-rock-bundle').write_bytes(js)
    (evidence / 'original-rock-map.json').write_bytes(raw_map)
    js_path.write_bytes(js.replace(original, FIXED_ID.encode()))
    packager_path.write_bytes(raw_map.replace(original, FIXED_ID.encode()))
    sourcemap['debugId'] = sourcemap['debug_id'] = FIXED_ID


def run_stage(name, argv, app, evidence, env):
    argv = [str(arg) for arg in argv]
    timer = ['/usr/bin/time', '-l' if sys.platform == 'darwin' else '-v']
    start = time.monotonic_ns()
    with (evidence / f'{name}.log').open('wb') as log:
        result = subprocess.run([*timer, *argv], cwd=app, env=env, stdout=log, stderr=subprocess.STDOUT)
    record = {'stage': name, 'argv': argv, 'elapsed_s': (time.monotonic_ns() - start) / 1e9,
              'exit_code': result.returncode}
    with (evidence / 'stages.jsonl').open('a') as stream:
        stream.write(json.dumps(record) + '\n')
    print(f'{name}: {record["elapsed_s"]:.2f}s (exit {result.returncode})', flush=True)
    result.check_returncode()


def replay(args):
    app, mobile = validated_app(args.app)
    node = resolve_command(args.node)
    hermesc = resolve_command(args.hermesc)
    rock = app / 'node_modules/rock/dist/src/bin.js'
    react_native = app / 'node_modules/react-native'
    sentry = app / 'node_modules/@sentry/react-native/scripts/copy-debugid.js'
    compose = react_native / 'scripts/compose-source-maps.js'
    for path in (rock, compose, sentry):
        if not path.is_file():
            raise ValueError(f'Install pinned dependencies in the scratch worktree: missing {path}')

    evidence = HARNESS / 'runs' / args.name
    work = app / '.native-build-repack-replay'
    stable = work / args.platform
    lock = work / 'active'
    work.mkdir(exist_ok=True)
    lock.mkdir()
    created_output = False
    try:
        if stable.exists():
            raise ValueError(f'Inspect or move the previous scratch output first: {stable}')
        evidence.mkdir(parents=True)
        stable.mkdir()
        created_output = True
        run_pipeline(args, app, mobile, node, hermesc, rock, react_native, sentry, compose, evidence, stable)
    finally:
        try:
            if created_output:
                shutil.move(stable, evidence / 'output')
        finally:
            lock.rmdir()


def run_pipeline(args, app, mobile, node, hermesc, rock, react_native, sentry, compose, evidence, stable):
    is_ios = args.platform == 'ios'
    name = 'main.jsbundle' if is_ios else 'index.android.bundle'
    js_path = stable / 'js' / name
    hbc_path = stable / 'packaged' / (name if is_ios else f'{name}.hbc')
    packager_map = stable / 'maps' / f'{name}.packager.map'
    final_map = stable / 'maps' / f'{name}.map'
    assets = hbc_path.parent if is_ios else stable / 'res'
    for path in {js_path.parent, hbc_path.parent, packager_map.parent, assets}:
        path.mkdir()

    env = dict(os.environ, IS_HYBRID_APP='true')
    output_overrides = {'REPACK_BUNDLE_FILENAME', 'REPACK_SOURCEMAP_FILENAME', 'REPACK_ASSETS_DEST'} & env.keys()
    if output_overrides:
        raise ValueError(f'Unset inherited Re.Pack output overrides: {", ".join(sorted(output_overrides))}')
    for key in ('REPACK_BENCH_MARKS', 'REPACK_BENCH_TRACE_FILE', 'REPACK_BENCH_TRACE_FILTER', 'REPACK_BENCH_TRACE_LAYER',
                'REPACK_BENCH_MEMORY_CACHE', 'REPACK_BENCH_APP_CJS_PLACEMENT', 'REPACK_BENCH_MODULE_DIGEST', 'REPACK_BENCH_NAMED_MODULE_IDS'):
        env.pop(key, None)
    env_fingerprint = {
        key: hashlib.sha256(value.encode()).hexdigest()
        for key, value in env.items()
        if key.startswith('EXPO_PUBLIC_') or key in (
            'NODE_ENV', 'BABEL_ENV', 'IS_HYBRID_APP', 'NODE_OPTIONS', 'RSDOCTOR', 'REPACK_EXPERIMENTAL_CACHE',
            'REPACK_WORKER', 'DEBUG_BABEL_TRACE', 'CAPTURE_METRICS', 'DEBUG_BABEL_CONFIG')
    }
    metadata = {
        'app_rev': APP_REV, 'mobile_rev': MOBILE_REV, 'platform': args.platform, 'entry': args.entry,
        'machine': platform.platform(), 'app_root': str(app), 'lock_sha256': file_hash(app / 'package-lock.json'),
        'dotenv_sha256': file_hash(app / '.env'), 'environment_hashes': env_fingerprint,
        'node': str(node), 'node_version': checked_output([node, '--version']), 'node_sha256': file_hash(node),
        'hermesc': str(hermesc), 'hermesc_version': checked_output([hermesc, '-version']),
        'hermesc_sha256': file_hash(hermesc),
        'react_native': read_json(react_native / 'package.json')['version'],
        'repack': read_json(app / 'node_modules/@callstack/repack/package.json')['version'],
        'rspack': read_json(app / 'node_modules/@rspack/core/package.json')['version'],
        'app_status': git(app, 'status', '--short', '--untracked-files=no'),
        'mobile_status': git(mobile, 'status', '--short', '--untracked-files=no'),
        'reset_cache': not args.reuse_cache, 'instrument': args.instrument, 'fixed_debug_id': args.fixed_debug_id,
        'trace_layer': args.trace_layer if args.instrument == 'trace' else None,
        'trace_filter': args.trace_filter if args.instrument == 'trace' else None,
        'memory_cache': args.memory_cache, 'app_cjs_placement': args.app_cjs_placement,
        'named_module_ids': args.named_module_ids,
        'worker_settings': {key: env.get(key) for key in
                            ('RAYON_NUM_THREADS', 'TOKIO_WORKER_THREADS', 'RSPACK_LOADER_WORKER_THREADS')},
    }
    write_json(evidence / 'run.json', metadata)
    cache = app / 'node_modules/.cache/rspack'
    write_json(evidence / 'cache-before.json', cache_size(cache))
    rock_env = env.copy()
    rock_cmd = [node]
    if args.memory_cache:
        rock_env['REPACK_BENCH_MEMORY_CACHE'] = '1'
    if args.app_cjs_placement:
        rock_env['REPACK_BENCH_APP_CJS_PLACEMENT'] = args.app_cjs_placement
    if args.module_digest:
        rock_env['REPACK_BENCH_MODULE_DIGEST'] = str(evidence / 'module-digest.json')
    if args.named_module_ids:
        rock_env['REPACK_BENCH_NAMED_MODULE_IDS'] = '1'
    if args.profile_cpu:
        rock_cmd += ['--cpu-prof', f'--cpu-prof-dir={evidence}']
    if args.instrument != 'off':
        rock_env['REPACK_BENCH_MARKS'] = str(evidence / 'rock-marks.jsonl')
        rock_cmd += ['--require', HARNESS / 'marks.cjs']
    trace_file = evidence / ('rspack.pftrace' if args.trace_layer == 'perfetto' else 'rspack.log')
    if args.instrument == 'trace':
        rock_env['REPACK_BENCH_TRACE_FILE'] = str(trace_file)
        rock_env['REPACK_BENCH_TRACE_FILTER'] = args.trace_filter
        rock_env['REPACK_BENCH_TRACE_LAYER'] = args.trace_layer
    rock_cmd += [rock, 'bundle', '--entry-file', args.entry, '--platform', args.platform, '--dev', 'false',
                 '--minify', 'false', '--bundle-output', js_path, '--assets-dest', assets,
                 '--sourcemap-output', packager_map]
    if not args.reuse_cache:
        rock_cmd.append('--reset-cache')
    if not is_ios:
        rock_cmd.append('--verbose')
    if args.instrument != 'off':
        rock_cmd += ['--config', HARNESS / 'instrumented.rspack.config.mjs']
    run_stage('rock', rock_cmd, app, evidence, rock_env)
    write_json(evidence / 'cache-after.json', cache_size(cache))
    if args.instrument != 'off':
        events = {json.loads(line)['event'] for line in (evidence / 'rock-marks.jsonl').read_text().splitlines()}
        expected = {'node.preload', 'repack.config.end', 'rspack.hook.beforeCompile',
                    'repack.sentry-stamp-map.end', 'repack.copy-output.end', 'rspack.close.end'}
        if expected - events:
            raise ValueError(f'Missing Rock timing marks: {", ".join(sorted(expected - events))}')
    if args.instrument == 'trace' and not trace_file.stat().st_size:
        raise ValueError('Rspack trace is empty')
    if args.rock_only:
        return

    js = js_path.read_bytes()
    packager = read_json(packager_map)
    original_id = debug_id(packager, packager_map)
    check_banner(js, original_id)
    if args.fixed_debug_id:
        pin_debug_id(js_path, packager_map, evidence, js, packager, original_id)
    expected_id = FIXED_ID if args.fixed_debug_id else original_id
    del js, packager

    hermes_cmd = [hermesc, '-emit-binary', '-max-diagnostic-width=80']
    if is_ios:
        hermes_cmd += ['-O', '-output-source-map', '-out', hbc_path, js_path]
    else:
        hermes_cmd += ['-out', hbc_path, js_path, '-O', '-output-source-map']
        hermes_cmd.insert(1, '-w')
    run_stage('hermes', hermes_cmd, app, evidence, env)
    compiler_map = Path(f'{hbc_path}.map')
    run_stage('compose', [node, compose, packager_map, compiler_map, '-o', final_map], app, evidence, env)
    # iOS always does this when maps are requested. Android normally does it in its upload task.
    run_stage('copy-debugid', [node, sentry, packager_map, final_map], app, evidence, env)
    final = read_json(final_map)
    if debug_id(final, final_map) != expected_id:
        raise ValueError('Composed map Debug ID differs from the packager map')
    hbc = hbc_path.read_bytes()
    if not hbc.startswith(bytes.fromhex('c61fbc03c103191f')) or expected_id.encode() not in hbc:
        raise ValueError('Expected Hermes bytecode containing the Sentry Debug ID')

    # Simulate the end of each native bundling phase; keep compiler maps as evidence.
    compiler_map.rename(stable / 'maps' / f'{name}.compiler.map')
    if not is_ios:
        hbc_path = hbc_path.rename(hbc_path.with_name(name))
    packaged = digest_entries(hbc_path.parent)
    resources = {} if is_ios else digest_entries(assets)
    write_json(evidence / 'artifacts.json', {
        'original_debug_id': original_id, 'debug_id': expected_id,
        'packaged': packaged, 'android_resources': resources,
        'emitted_paths': sorted(path.relative_to(app / 'build/generated' / args.platform).as_posix()
                                for path in (app / 'build/generated' / args.platform).rglob('*') if path.is_file()),
        'js_sha256': file_hash(js_path), 'hbc_sha256': file_hash(hbc_path),
        'packager_map_sha256': file_hash(packager_map), 'composed_map_sha256': file_hash(final_map),
        'compiler_map_sha256': file_hash(stable / 'maps' / f'{name}.compiler.map'),
    })


def compare(args):
    before, after = [HARNESS / 'runs' / name for name in (args.baseline, args.candidate)]
    baseline, candidate = [read_json(path / 'run.json') for path in (before, after)]
    for key in ('app_rev', 'mobile_rev', 'platform', 'entry', 'app_root', 'lock_sha256', 'dotenv_sha256',
                'node_sha256', 'hermesc_sha256', 'environment_hashes', 'reset_cache', 'named_module_ids'):
        if baseline[key] != candidate[key]:
            raise ValueError(f'Inputs differ: {key}')
    if not (baseline['fixed_debug_id'] and candidate['fixed_debug_id']):
        raise ValueError('Exact parity requires a --fixed-debug-id replay on both sides')
    baseline, candidate = [read_json(path / 'artifacts.json') for path in (before, after)]
    differing = [key for key in baseline if key != 'original_debug_id' and baseline[key] != candidate[key]]
    if differing:
        raise ValueError(f'Artifact parity failed: {", ".join(differing)}')
    print('Exact parity: JS, Hermes bytecode, maps, and packaged assets; matching Sentry Debug ID')


def run_name(value):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', value):
        raise argparse.ArgumentTypeError('Use a short run name beginning with a letter or number')
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True)
    run = commands.add_parser('run')
    run.add_argument('--app', type=Path, required=True)
    run.add_argument('--platform', choices=['ios', 'android'], required=True)
    run.add_argument('--name', type=run_name, required=True)
    run.add_argument('--node', required=True)
    run.add_argument('--hermesc', required=True)
    run.add_argument('--entry', default='index.js')
    run.add_argument('--instrument', choices=['off', 'marks', 'trace'], default='marks')
    run.add_argument('--trace-filter', default='OVERVIEW')
    run.add_argument('--trace-layer', choices=['logger', 'perfetto'], default='logger')
    run.add_argument('--reuse-cache', action='store_true')
    run.add_argument('--fixed-debug-id', action='store_true')
    run.add_argument('--rock-only', action='store_true')
    experiment = run.add_mutually_exclusive_group()
    experiment.add_argument('--memory-cache', action='store_true')
    experiment.add_argument('--app-cjs-placement', choices=['main', 'worker'])
    run.add_argument('--profile-cpu', action='store_true')
    run.add_argument('--module-digest', action='store_true')
    run.add_argument('--named-module-ids', action='store_true')
    run.set_defaults(action=replay)
    parity = commands.add_parser('compare')
    parity.add_argument('baseline', type=run_name)
    parity.add_argument('candidate', type=run_name)
    parity.set_defaults(action=compare)
    args = parser.parse_args()
    if getattr(args, 'memory_cache', False) and (args.instrument == 'off' or args.reuse_cache):
        parser.error('--memory-cache requires the instrumented config and a cold replay')
    if getattr(args, 'app_cjs_placement', None) and (args.instrument == 'off' or args.reuse_cache):
        parser.error('--app-cjs-placement requires the instrumented config and a cold replay')
    if getattr(args, 'module_digest', False) and args.instrument == 'off':
        parser.error('--module-digest requires the instrumented config')
    if getattr(args, 'named_module_ids', False) and args.instrument == 'off':
        parser.error('--named-module-ids requires the instrumented config')
    try:
        args.action(args)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
