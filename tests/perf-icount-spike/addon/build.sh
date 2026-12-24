#!/bin/sh
# Builds build/icount.node with the headers of the node that runs this script. No network, no node-gyp needed.
set -e
cd "$(dirname "$0")"
NODE_INCLUDE="$(node -p "require('path').resolve(process.execPath, '../../include/node')")"
mkdir -p build
case "$(uname -s)" in
  Darwin) cc -O2 -Wall -Wextra -bundle -undefined dynamic_lookup -I"$NODE_INCLUDE" -o build/icount.node icount.c ;;
  Linux) cc -O2 -Wall -Wextra -shared -fPIC -I"$NODE_INCLUDE" -o build/icount.node icount.c ;;
  *) echo "unsupported OS: use 'npx node-gyp rebuild' with binding.gyp" >&2; exit 1 ;;
esac
echo "built $(pwd)/build/icount.node"
