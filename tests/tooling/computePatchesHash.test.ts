import {afterEach, describe, expect, test} from 'bun:test';

import {createHash} from 'node:crypto';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const SCRIPT = path.resolve(import.meta.dir, '../../scripts/artifacts-utils/compute-patches-hash.sh');
const PLUGIN_SOURCE = 'node_modules/@react-native/gradle-plugin/react-native-gradle-plugin/src/main/kotlin/com/facebook/react';
const BUNDLE_TASK = `${PLUGIN_SOURCE}/tasks/BundleHermesCTask.kt`;
const PATCH_PACKAGE = '@react-native+gradle-plugin+0.88.1+';
const NATIVE_PATCH_NAME = 'react-native+0.88.1+001+native.patch';
const NATIVE_PATCH = 'native artifact input\n';
const directories: string[] = [];

function digest(data: string) {
    return createHash('sha256').update(data).digest('hex');
}

function edit(file: string) {
    return `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n-before\n+after\n`;
}

function relocateBundleTask(operation: 'copy' | 'rename') {
    const nativeFile = 'node_modules/react-native/ReactCommon/native.cpp';
    return `diff --git a/${nativeFile} b/${BUNDLE_TASK}\nsimilarity index 100%\n${operation} from ${nativeFile}\n${operation} to ${BUNDLE_TASK}\n`;
}

function computePatchHash(roots: string[], cwd: string) {
    const result = Bun.spawnSync(['bash', SCRIPT, ...roots], {cwd});
    expect(result.stderr.toString()).toBe('');
    expect(result.exitCode).toBe(0);
    return result.stdout.toString().trim();
}

function createPatchDirectory() {
    const directory = mkdtempSync(path.join(tmpdir(), 'rn-patch-hash-'));
    directories.push(directory);
    return directory;
}

afterEach(() => {
    for (const directory of directories.splice(0)) {
        rmSync(directory, {recursive: true, force: true});
    }
});

describe('native React Native artifact patch hash', () => {
    test('keeps both standalone and hybrid digests when only the app bundle task is patched', () => {
        // Given an existing native patch in each patch root that the publishers hash
        const app = createPatchDirectory();
        const mobile = createPatchDirectory();
        const mobilePatchName = 'react-native+0.88.1+002+mobile.patch';
        const mobilePatch = 'hybrid native artifact input\n';
        writeFileSync(path.join(app, NATIVE_PATCH_NAME), NATIVE_PATCH);
        writeFileSync(path.join(mobile, mobilePatchName), mobilePatch);
        const appInput = `${NATIVE_PATCH_NAME} ${digest(NATIVE_PATCH)}\n`;
        const mobileInput = `${mobilePatchName} ${digest(mobilePatch)}\n`;

        // When a patch changes only the Android application bundle task
        writeFileSync(path.join(app, `${PATCH_PACKAGE}001+bundle-worker.patch`), edit(BUNDLE_TASK));

        // Then both digests are identical for callers in Git subdirectories and outside Git
        for (const cwd of [path.resolve(import.meta.dir, '../..'), path.dirname(SCRIPT), app]) {
            expect(computePatchHash([app], cwd)).toBe(digest(appInput));
            expect(computePatchHash([app, mobile], cwd)).toBe(digest(appInput + mobileInput));
        }
    });

    test.each([
        ['other plugin code', edit(`${PLUGIN_SOURCE}/ReactPlugin.kt`)],
        ['a mixed patch', edit(BUNDLE_TASK) + edit(`${PLUGIN_SOURCE}/ReactPlugin.kt`)],
        ['an invalid patch', `diff --git a/${BUNDLE_TASK} b/${BUNDLE_TASK}\nnot a valid patch\n`],
        ['a file mode change', `diff --git a/${BUNDLE_TASK} b/${BUNDLE_TASK}\nold mode 100644\nnew mode 100755\n`],
        ['a rename into the allowed path', relocateBundleTask('rename')],
        ['a copy into the allowed path', relocateBundleTask('copy')],
        ['a deletion', `diff --git a/${BUNDLE_TASK} b/${BUNDLE_TASK}\ndeleted file mode 100644\n--- a/${BUNDLE_TASK}\n+++ /dev/null\n@@ -1 +0,0 @@\n-before\n`],
        ['a similar path', edit(`${BUNDLE_TASK}.backup`)],
    ])('still hashes %s', (_name, patch) => {
        // Given a candidate named like an app bundle patch
        const app = createPatchDirectory();
        const name = `${PATCH_PACKAGE}001+bundle-worker.patch`;
        writeFileSync(path.join(app, name), patch);

        // When the digest examines the actual patch instead of trusting its filename
        const hash = computePatchHash([app], app);

        // Then unrecognized changes still participate in artifact matching
        expect(hash).toBe(digest(`${name} ${digest(patch)}\n`));
    });
});
