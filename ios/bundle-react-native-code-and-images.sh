#!/bin/bash
# cspell:ignore UNLOCALIZED

STAGING_DIR="${PROJECT_TEMP_DIR:?}/${CONFIGURATION}${EFFECTIVE_PLATFORM_NAME}-react-native-bundle"
PAYLOAD="$STAGING_DIR/payload"

# .xcode.env resolves the source map relative to the iOS project.
cd "$PROJECT_DIR" || exit

if [[ "${1:-}" == stage ]]; then
  rm -rf "$STAGING_DIR" || exit
  if [[ "$CONFIGURATION" != Release* ]]; then
    exit 0
  fi

  # Custom shell overrides may depend on the app target's build settings.
  # CocoaPods writes a single NODE_BINARY assignment that is safe in either target.
  LOCAL_ENV="$PODS_ROOT/../.xcode.env.local"
  GENERATED_NODE_PATH='^export NODE_BINARY=/[a-zA-Z0-9_./+-]+$'
  if [[ -f "$LOCAL_ENV" && ! $(cat "$LOCAL_ENV") =~ $GENERATED_NODE_PATH ]]; then
    exit 0
  fi
elif [[ -f "$STAGING_DIR/bundle-name" ]]; then
  set -e
  IFS= read -r BUNDLE_FILE < "$STAGING_DIR/bundle-name"
  DEST="$CONFIGURATION_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
  # React Native removes this generated catalog even when there are no catalog assets.
  rm -rf "$DEST/RNAssets.bundle"
  cp "$STAGING_DIR/$BUNDLE_FILE" "$CONFIGURATION_BUILD_DIR/"
  ditto "$PAYLOAD" "$DEST"
  exit 0
fi

if [[ -f "$PODS_ROOT/../.xcode.env" ]]; then
  source "$PODS_ROOT/../.xcode.env"
fi
if [[ -f "$PODS_ROOT/../.xcode.env.local" ]]; then
  source "$PODS_ROOT/../.xcode.env.local"
fi

set -e

# A source-built compiler is only guaranteed to be ready in the app's bundle phase.
if [[ "${1:-}" == stage &&
      ( -n "$SKIP_BUNDLING" || "$USE_HERMES" == false ||
        "$HERMES_CLI_PATH" != */node_modules/hermes-compiler/* || ! -x "$HERMES_CLI_PATH" ) ]]; then
  exit 0
fi

# The project root by default is one level up from the ios directory
export PROJECT_ROOT="$PROJECT_DIR/.."

if [[ "$CONFIGURATION" = *Debug* ]]; then
  export SKIP_BUNDLING=1
fi
if [[ -z "$ENTRY_FILE" ]]; then
  # Set the entry JS file using the bundler's entry resolution.
  ENTRY_FILE="$("$NODE_BINARY" -e "require('expo/scripts/resolveAppEntry')" "$PROJECT_ROOT" ios relative | tail -n 1)"
  export ENTRY_FILE
fi

if [[ -z "$CLI_PATH" ]]; then
  export CONFIG_CMD="dummy-workaround-value"
  CLI_PATH="$("$NODE_BINARY" --print "require('path').dirname(require.resolve('rock/package.json')) + '/dist/src/bin.js'")"
  export CLI_PATH
fi
if [[ -z "$BUNDLE_COMMAND" ]]; then
  # CLI command for bundling
  export BUNDLE_COMMAND="bundle"
fi

REACT_NATIVE_SCRIPT="$("$NODE_BINARY" --print "require('path').dirname(require.resolve('react-native/package.json')) + '/scripts/react-native-xcode.sh'")"

if [[ "${1:-}" == stage ]]; then
  mkdir -p "$PAYLOAD"
  PRODUCT_SETTINGS_PATH="$PROJECT_DIR/NewExpensify/Info.plist" \
    CONFIGURATION_BUILD_DIR="$STAGING_DIR" UNLOCALIZED_RESOURCES_FOLDER_PATH=payload \
    /bin/bash "$REACT_NATIVE_SCRIPT"
  BUNDLES=("$STAGING_DIR"/*.jsbundle)
  BUNDLE_FILE="${BUNDLES[0]##*/}"
  if [[ ! -s "$PAYLOAD/$BUNDLE_FILE" ]]; then
    echo "Missing React Native bundle in $PAYLOAD" >&2
    exit 1
  fi
  printf '%s\n' "$BUNDLE_FILE" > "$STAGING_DIR/bundle-name"
else
  exec /bin/bash "$REACT_NATIVE_SCRIPT"
fi
