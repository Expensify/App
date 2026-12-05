"""Check that the early bundle and its assets reach the app without being overwritten."""

import filecmp
import json
import re
import sys
from pathlib import Path

staged, products, javascript, map_file = (Path(value) for value in sys.argv[1:])
apps = list(products.glob("*.app"))
if len(apps) != 1:
    raise SystemExit(f"Expected one packaged app in {products}, found {len(apps)}")
app = apps[0]
files = [path for path in staged.rglob("*") if path.is_file()]
if not files or staged / "main.jsbundle" not in files:
    raise SystemExit("The staged Hermes bundle is missing")
for source in files:
    relative = source.relative_to(staged)
    destination = app / relative
    if not destination.is_file() or not filecmp.cmp(source, destination, shallow=False):
        raise SystemExit(f"Packaged file differs from the staged file: {relative}")
print(f"Identical staged and packaged bundle files: {len(files)}")

match = re.search(rb"sentry-dbid-([0-9a-f-]{36})", javascript.read_bytes())
if not match:
    raise SystemExit("The JavaScript bundle is missing its Sentry Debug ID")
debug_id = match.group(1)
source_map = json.loads(map_file.read_bytes())
if (source_map.get("debugId") != debug_id.decode() or source_map.get("debug_id") != debug_id.decode()
        or debug_id not in (app / "main.jsbundle").read_bytes()):
    raise SystemExit("The JavaScript, Hermes bytecode, and source map Debug IDs do not match")
print("Sentry Debug ID matches in JavaScript, Hermes bytecode and the final source map")
