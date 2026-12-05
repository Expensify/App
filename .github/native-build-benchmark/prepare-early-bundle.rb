# Keep the original bundle command and move its work to a target independent of the app's native dependencies.
require 'xcodeproj'

project = Xcodeproj::Project.open(ARGV.fetch(0))
app = project.targets.find { |target| target.name == 'Expensify' }
raise 'Missing Expensify target' unless app

package_phase = app.shell_script_build_phases.find { |phase| phase.name.start_with?('Bundle React Native code') }
raise 'Missing React Native bundle phase' unless package_phase

bundle_target = project.new_aggregate_target('Benchmark React Native Bundle', [], :ios, '16.4')
bundle_target.add_build_configuration('AdHoc', :release)
phase = bundle_target.new_shell_script_build_phase('Prepare React Native bundle')
phase.shell_path = '/bin/bash'
phase.always_out_of_date = '1'
phase.output_paths = ['$(NATIVE_BENCH_BUNDLE_DIR)/payload/main.jsbundle']
phase.shell_script = <<~BASH
    set -euo pipefail
    # Mobile's .xcode.env resolves the source map path relative to the working directory.
    cd "$PROJECT_DIR"
    mkdir "$NATIVE_BENCH_BUNDLE_DIR"
    mkdir "$NATIVE_BENCH_BUNDLE_DIR/payload"
    export CONFIGURATION_BUILD_DIR="$NATIVE_BENCH_BUNDLE_DIR"
    export UNLOCALIZED_RESOURCES_FOLDER_PATH=payload
    export PODS_ROOT="$PROJECT_DIR/Pods"
    export USE_HERMES=true
    exec /bin/bash "$PROJECT_DIR/../tools/react-native-xcode.sh"
BASH

app.add_dependency(bundle_target)
package_phase.shell_path = '/bin/bash'
package_phase.input_paths = phase.output_paths.dup
package_phase.shell_script = <<~BASH
    set -euo pipefail
    DEST="$CONFIGURATION_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
    if [[ ! -s "$NATIVE_BENCH_BUNDLE_DIR/payload/main.jsbundle" ]]; then
        echo "Missing or empty Hermes bundle at $NATIVE_BENCH_BUNDLE_DIR/payload/main.jsbundle" >&2
        exit 1
    fi
    ditto "$NATIVE_BENCH_BUNDLE_DIR/payload" "$DEST"
BASH

project.save
