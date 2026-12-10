import GitUtils from '@github/libs/GitUtils';
import * as versionUpdater from '@github/libs/versionUpdater';

import * as core from '@actions/core';
import {readFileSync} from 'fs';

function run() {
    const semverLevel = core.getInput('SEMVER_LEVEL', {required: true});
    if (!semverLevel || !versionUpdater.isValidSemverLevel(semverLevel)) {
        core.setFailed(`'Error: Invalid input for 'SEMVER_LEVEL': ${semverLevel}`);
        return '';
    }

    const packageJson: unknown = JSON.parse(readFileSync('./package.json', 'utf8'));
    if (typeof packageJson !== 'object' || packageJson === null || !('version' in packageJson) || typeof packageJson.version !== 'string' || !packageJson.version) {
        core.setFailed('Error: Could not read package.json');
        return '';
    }

    const previousVersion = GitUtils.getPreviousExistingTag(packageJson.version, semverLevel);
    core.setOutput('PREVIOUS_VERSION', previousVersion);
    return previousVersion;
}

if (import.meta.main) {
    run();
}

export default run;
