/** A deploy gets the shared routes from Expensify Classic's repository, and falls back to the list its environment already serves. */
import {afterEach, beforeEach, describe, expect, test} from 'bun:test';

import {spawnSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SCRIPT_PATH = path.resolve(__dirname, '../../.github/scripts/getSharedRoutes.sh');
const ROUTE_SEGMENTS = '{"routeFirstSegments":["inbox","r","search"],"topLevelRoutes":["inbox","search"]}';
const GENERATED_ROUTES = '{"shared":["inbox","search"],"classicPages":[],"classicPrefixes":[]}';
const SERVED_ROUTES = '{"shared":["inbox"],"classicPages":[],"classicPrefixes":[]}';

// cspell:ignore esac mktemp
// Stands in for the GitHub CLI: records its arguments, starts a run, reports how it ended, and downloads its artifact, as the environment says
const FAKE_GH = `#!/bin/bash
printf '%s\\n' "$@" >> "$FAKE_CALLS"
case "$1 $2" in
  "api --method") echo "$FAKE_RUN_ID"; [[ "$FAKE_DISPATCH" != "fails" ]] ;;
  "run view") [[ "$FAKE_DISPATCH" == "view" ]] && exit 1; echo "$FAKE_CONCLUSION" ;;
  "run download") [[ "$FAKE_DISPATCH" == "download" ]] && exit 1; printf '%s' "$FAKE_ARTIFACT" > "\${@: -1}/sharedRoutes.json" ;;
esac
`;

// Stands in for curl: records its arguments, and writes the served list to the file after --output or fails like a missing file does
const FAKE_CURL = `#!/bin/bash
printf '%s\\n' "$@" >> "$FAKE_CALLS"
[[ -z "$FAKE_SERVED" ]] && exit 22
while [[ "$1" != "--output" ]]; do shift; done
printf '%s' "$FAKE_SERVED" > "$2"
`;

describe('getSharedRoutes.sh', () => {
    let directory: string;
    let outputFile: string;
    let callsFile: string;

    function runScript(environment: Record<string, string>) {
        const result = spawnSync('bash', [SCRIPT_PATH, outputFile, path.join(directory, 'routeSegments.json')], {
            encoding: 'utf8',
            env: {
                ...process.env,
                PATH: `${directory}${path.delimiter}${process.env.PATH}`,
                CLASSIC_REF: 'staging',
                SERVED_URL: 'https://example.com',
                SECONDS_BETWEEN_ATTEMPTS: '0',
                MAX_ATTEMPTS: '2',
                FAKE_DISPATCH: 'works',
                FAKE_RUN_ID: '123',
                FAKE_CALLS: callsFile,
                FAKE_CONCLUSION: 'success',
                FAKE_ARTIFACT: GENERATED_ROUTES,
                FAKE_SERVED: SERVED_ROUTES,
                ...environment,
            },
        });
        return {
            ...result,
            sharedRoutes: fs.existsSync(outputFile) ? fs.readFileSync(outputFile, 'utf8') : undefined,
            calls: fs.existsSync(callsFile) ? fs.readFileSync(callsFile, 'utf8').split('\n') : [],
        };
    }

    beforeEach(() => {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-routes-script-'));
        outputFile = path.join(directory, 'output.json');
        callsFile = path.join(directory, 'calls');
        fs.writeFileSync(path.join(directory, 'routeSegments.json'), ROUTE_SEGMENTS);
        fs.writeFileSync(path.join(directory, 'gh'), FAKE_GH, {mode: 0o755});
        fs.writeFileSync(path.join(directory, 'curl'), FAKE_CURL, {mode: 0o755});
    });

    afterEach(() => {
        fs.rmSync(directory, {recursive: true, force: true});
    });

    test('skips dispatch when the build has no route segments file', () => {
        // Given a build whose route segments file is missing
        fs.unlinkSync(path.join(directory, 'routeSegments.json'));

        // When the deploy requests shared routes
        const result = runScript({});

        // Then it asks nothing of Classic's repository and uses the list of the previous deploy
        expect(result.calls).not.toContain('api');
        expect(result.sharedRoutes).toBe(SERVED_ROUTES);
        expect(result.stdout).toContain('::warning::');
    });

    test('stops before dispatch when there is no temporary directory', () => {
        // Given a runner that cannot create a temporary directory
        fs.writeFileSync(path.join(directory, 'mktemp'), '#!/bin/bash\nexit 1\n', {mode: 0o755});

        // When a deploy gets the shared routes
        const result = runScript({FAKE_DISPATCH: 'fails', FAKE_SERVED: ''});

        // Then the build gets a warning and uses its development copy
        expect(result.status).toBe(1);
        expect(result.calls).toEqual([]);
        expect(result.sharedRoutes).toBeUndefined();
        expect(result.stdout).toContain('::warning::');
    });

    test('writes the list Classic generated', () => {
        // Given a run in Classic's repository that succeeds
        // When a deploy gets the shared routes
        const result = runScript({});

        // Then the build gets the generated list, without a warning
        expect(result.status).toBe(0);
        expect(result.sharedRoutes).toBe(GENERATED_ROUTES);
        expect(result.stdout).not.toContain('::warning::');
    });

    test("asks Classic's repository on the environment's branch, with the build's route segments", () => {
        // Given a deploy to staging
        // When it gets the shared routes
        const result = runScript({});

        // Then it starts the workflow on Classic's staging branch and passes the route segments
        expect(result.calls).toContain('repos/Expensify/Web-Expensify/actions/workflows/generate-shared-routes.yml/dispatches');
        expect(result.calls).toContain('ref=staging');
        expect(result.calls).toContain(`inputs[routeSegments]=${ROUTE_SEGMENTS}`);
    });

    test.each([
        ['the run can not be started', {FAKE_DISPATCH: 'fails'}],
        ['the run status is unavailable', {FAKE_DISPATCH: 'view'}],
        ['the download fails', {FAKE_DISPATCH: 'download'}],
        ['the started run has no ID', {FAKE_RUN_ID: ''}],
        ['the run fails', {FAKE_CONCLUSION: 'failure'}],
        ['the attempt limit is invalid', {MAX_ATTEMPTS: 'invalid'}],
        ['the polling interval is invalid', {SECONDS_BETWEEN_ATTEMPTS: 'invalid'}],
        ['the run does not finish in time', {FAKE_CONCLUSION: ''}],
        ['the artifact contains two JSON values', {FAKE_ARTIFACT: `{} ${GENERATED_ROUTES}`}],
        ['the artifact starts with a byte order mark', {FAKE_ARTIFACT: `\uFEFF${GENERATED_ROUTES}`}],
        ['the generated routes are a list', {FAKE_ARTIFACT: '["inbox"]'}],
        ['the generated routes lack one of the lists', {FAKE_ARTIFACT: '{"shared":["inbox"],"classicPages":[]}'}],
        ['the generated lists are empty', {FAKE_ARTIFACT: '{"shared":[],"classicPages":[],"classicPrefixes":[]}'}],
        ['a generated list has a value that is not a path segment', {FAKE_ARTIFACT: '{"shared":["inbox",".*"],"classicPages":[],"classicPrefixes":[]}'}],
    ])('writes the list the environment serves when %s', (_description, environment) => {
        // Given a deploy that gets no usable list from Classic's repository
        // When it gets the shared routes
        const result = runScript(environment);

        // Then the build gets the list of the previous deploy, and the run says so
        expect(result.status).toBe(0);
        expect(result.sharedRoutes).toBe(SERVED_ROUTES);
        expect(result.stderr).not.toBe('');
        expect(result.calls).toContain('https://example.com/sharedRoutes.json');
        expect(result.stdout).toContain('::warning::');
    });

    test.each([
        ['serves two JSON values', `${SERVED_ROUTES} ${SERVED_ROUTES}`],
        ['serves no list', ''],
        ['serves a page instead of a list', '<!DOCTYPE html>'],
    ])('writes no file when Classic generates no list and the environment %s', (_description, served) => {
        // Given a deploy with no usable list from either source
        // When it gets the shared routes
        const result = runScript({FAKE_DISPATCH: 'fails', FAKE_SERVED: served});

        // Then it fails without a file, so the build uses its development copy
        expect(result.status).toBe(1);
        expect(result.sharedRoutes).toBeUndefined();
        expect(result.stdout).toContain('::warning::');
    });
});
