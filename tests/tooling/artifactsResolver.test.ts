import type {Mock} from 'bun:test';
import {afterEach, beforeEach, describe, expect, it, jest, mock} from 'bun:test';

import type GithubUtils from '@github/libs/GithubUtils';

import type {getCredentials} from '@scripts/artifacts-utils/lib/githubCLI';

import * as childProcess from 'child_process';
import {fs as memfsFs, vol} from 'memfs';

const mockExecFileSync = jest.fn<(command: string, args: string[]) => string>();
const mockGetCredentials = jest.fn<typeof getCredentials>();
const mockPaginate = jest.fn<() => Promise<Array<{name: string}>>>();
const mockInitGithubClient = jest.fn<typeof GithubUtils.initOctokitWithToken>();

// Bun has no equivalent of `jest.mock(path)`'s automock, so each of these replaces the module explicitly. They must
// run before `artifactsResolver` is imported below: mock.module patches the shared module registry entry, and
// existing import bindings are live, but only if the patch happens before those bindings are first read.
// `bun test --isolate` keeps the replacements from reaching the other files in tests/tooling.
await mock.module('child_process', () => ({...childProcess, execFileSync: mockExecFileSync}));
await mock.module('fs', () => ({...memfsFs, default: memfsFs}));
const realGithubCLI = await import('@scripts/artifacts-utils/lib/githubCLI');
await mock.module('@scripts/artifacts-utils/lib/githubCLI', () => ({...realGithubCLI, getCredentials: mockGetCredentials}));
await mock.module('@github/libs/GithubUtils', () => ({
    default: {
        initOctokitWithToken: mockInitGithubClient,
        paginate: mockPaginate,
        octokit: {packages: {getAllPackageVersionsForPackageOwnedByOrg: jest.fn()}},
    },
}));

// Must be imported after the mock.module() calls above so it picks up the mocks.
const {default: resolveArtifacts, ARTIFACT_IDS} = await import('@scripts/artifacts-utils/lib/artifactsResolver');

const NEW_DOT_ROOT = '/repo';
const LOCAL_HASH = 'abc123hash';
const HERMES_VERSION = '260318099.0.4';
const OTHER_HERMES_VERSION = '260318099.0.2';
const TOKEN = 'tok';
const USERNAME = 'me';

/** A minimal fetch Response stub — only the members the resolver reads. */
function fakeFetchResponse(body: string | null) {
    return {ok: body !== null, status: body === null ? 404 : 200, text: () => Promise.resolve(body)};
}

/** HEAD looks up archives separately so only POM requests consume the queue. */
function mockFetchBodies(bodies: Array<string | null>, missingArchiveSuffix?: string) {
    let call = 0;
    global.fetch = Object.assign(
        jest.fn().mockImplementation((url: string, options: RequestInit) => {
            if (options.method === 'HEAD') {
                return Promise.resolve(fakeFetchResponse(missingArchiveSuffix && url.endsWith(missingArchiveSuffix) ? null : ''));
            }
            const body = bodies.at(call++);
            return Promise.resolve(fakeFetchResponse(body === undefined ? '' : body));
        }),
        {preconnect: () => {}},
    );
}

/** The `<properties>` block of a published POM. Omit `hermesVersion` to mimic a POM that never recorded one. */
function pomBody(patchesHash: string, hermesVersion?: string) {
    const hermesProperty = hermesVersion === undefined ? '' : `<hermesVersion>${hermesVersion}</hermesVersion>`;
    return `<properties><patchesHash>${patchesHash}</patchesHash>${hermesProperty}</properties>`;
}

/** Makes the package-versions API return the given version names. */
function mockVersions(names: string[]) {
    mockPaginate.mockResolvedValue(names.map((name) => ({name})));
}

/** Mocks package.json and the output of the local scripts: the patches hash and the Hermes version (with a trailing newline, like `echo`). */
function mockLocalRepo(hermesVersionOutput = `${HERMES_VERSION}\n`) {
    mockExecFileSync.mockImplementation((command: string, args: string[]) => {
        const script = command === 'bash' ? args.at(0) : undefined;
        if (script?.endsWith('compute-patches-hash.sh')) {
            return LOCAL_HASH;
        }
        if (script?.endsWith('get-hermes-version.sh')) {
            return hermesVersionOutput;
        }
        return '';
    });
    vol.fromJSON({
        [`${NEW_DOT_ROOT}/package.json`]: '{"dependencies":{"react-native":"0.85.3"}}',
    });
}

/** Everything the resolver warned about, as one plain-text log. Logger writes warnings to stderr through console.error. */
function loggedLines(spy: Mock<typeof console.error>): string {
    return spy.mock.calls.map((call) => call.map(String).join(' ')).join('\n');
}

describe('artifactsResolver', () => {
    const ORIGINAL_CI = typeof process.env.CI === 'string' ? process.env.CI : undefined;

    beforeEach(() => {
        jest.clearAllMocks();
        vol.reset();
        // Force the local (gh CLI) credential path deterministically, regardless of the runner.
        delete process.env.CI;
        mockGetCredentials.mockReturnValue({githubToken: TOKEN, githubUsername: USERNAME});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        if (ORIGINAL_CI === undefined) {
            delete process.env.CI;
        } else {
            process.env.CI = ORIGINAL_CI;
        }
    });

    describe('ARTIFACT_IDS', () => {
        it('uses the correct Maven artifactId per platform', () => {
            expect(ARTIFACT_IDS.android).toBe('react-android');
            expect(ARTIFACT_IDS.ios).toBe('react-native-artifacts');
        });
    });

    describe('resolveArtifacts', () => {
        it('falls back to source build when the gh CLI cannot provide credentials', async () => {
            mockGetCredentials.mockImplementation(() => {
                throw new Error('No GitHub CLI found. For setup instructions, refer to: https://example.com');
            });

            const result = await resolveArtifacts({platform: 'ios', packageName: 'react-hybrid', newDotRoot: NEW_DOT_ROOT, isHybrid: true});

            expect(result).toStrictEqual({buildFromSource: true, version: null, packageName: 'react-hybrid', artifactId: 'react-native-artifacts'});
            expect(mockInitGithubClient).not.toHaveBeenCalled();
        });

        it('resolves a matching version and does not build from source', async () => {
            mockLocalRepo();
            mockVersions(['0.85.3-nomatch', '0.85.3-match']);
            mockFetchBodies([pomBody('differentHash', HERMES_VERSION), pomBody(LOCAL_HASH, HERMES_VERSION)]);

            const result = await resolveArtifacts({platform: 'ios', packageName: 'react-hybrid', newDotRoot: NEW_DOT_ROOT, isHybrid: true});

            expect(mockInitGithubClient).toHaveBeenCalledWith(TOKEN);
            expect(result.buildFromSource).toBe(false);
            expect(result.version).toBe('0.85.3-match');
            if (!result.buildFromSource) {
                expect(result.githubToken).toBe(TOKEN);
                // iOS carries no username — its result type doesn't even include the field.
                expect('githubUsername' in result).toBe(false);
                expect(result.artifactUrlPrefix).toBe(
                    'https://maven.pkg.github.com/Expensify/App/com/expensify/react-hybrid/react-native-artifacts/0.85.3-match/react-native-artifacts-0.85.3-match',
                );
            }
        });

        it('returns the username alongside the token for a matching Android artifact', async () => {
            mockLocalRepo();
            mockVersions(['0.85.3-match']);
            mockFetchBodies([pomBody(LOCAL_HASH, HERMES_VERSION)]);

            const result = await resolveArtifacts({platform: 'android', packageName: 'react-standalone', newDotRoot: NEW_DOT_ROOT, isHybrid: false});

            expect(result.buildFromSource).toBe(false);
            if (!result.buildFromSource) {
                expect(result.githubToken).toBe(TOKEN);
                expect(result.githubUsername).toBe(USERNAME);
                expect(result.artifactUrlPrefix).toBe('https://maven.pkg.github.com/Expensify/App/com/expensify/react-standalone/react-android/0.85.3-match/react-android-0.85.3-match');
            }
        });

        it('skips an iOS package version whose POM was never uploaded', async () => {
            // Given the registry lists an empty newer version ahead of a complete compatible one.
            mockLocalRepo();
            mockVersions(['0.85.3-2', '0.85.3-1']);
            mockFetchBodies([null, pomBody(LOCAL_HASH, HERMES_VERSION)]);

            // When resolving the prebuilt artifacts.
            const result = await resolveArtifacts({platform: 'ios', packageName: 'react-hybrid', newDotRoot: NEW_DOT_ROOT, isHybrid: true});

            // Then the missing POM does not force a source build.
            expect(result.version).toBe('0.85.3-1');
        });

        it('skips an iOS package with a matching POM but a missing release archive', async () => {
            // Given both POMs match but only the older version has both XCFramework archives.
            mockLocalRepo();
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
            mockVersions(['0.85.3-2', '0.85.3-1']);
            mockFetchBodies([pomBody(LOCAL_HASH, HERMES_VERSION), pomBody(LOCAL_HASH, HERMES_VERSION)], '-0.85.3-2-reactnative-core-release.tar.gz');

            // When resolving the prebuilt artifacts.
            const result = await resolveArtifacts({platform: 'ios', packageName: 'react-standalone', newDotRoot: NEW_DOT_ROOT, isHybrid: false});

            // Then the installer receives a version with both archives.
            expect(result.version).toBe('0.85.3-1');
            expect(loggedLines(consoleError)).toContain('Maven is missing the following iOS archives: reactnative-core-release.');
        });

        it('falls back to source build when no candidate matches the local patches hash', async () => {
            mockLocalRepo();
            mockVersions(['0.85.3-other']);
            mockFetchBodies([pomBody('nomatch', HERMES_VERSION)]);

            const result = await resolveArtifacts({platform: 'android', packageName: 'react-standalone', newDotRoot: NEW_DOT_ROOT, isHybrid: false});

            expect(result.buildFromSource).toBe(true);
            expect(result.version).toBeNull();
        });

        it('skips a candidate built from the same patches but against a different Hermes, and says why', async () => {
            // Given two artifacts built from the local patches, the newer one against another Hermes than this build links.
            // A publish-side Hermes change leaves `patchesHash` untouched, so only the Hermes version can tell them apart.
            mockLocalRepo();
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
            mockVersions(['0.85.3-otherHermes', '0.85.3-match']);
            mockFetchBodies([pomBody(LOCAL_HASH, OTHER_HERMES_VERSION), pomBody(LOCAL_HASH, HERMES_VERSION)]);

            // When resolving.
            const result = await resolveArtifacts({platform: 'ios', packageName: 'react-standalone', newDotRoot: NEW_DOT_ROOT, isHybrid: false});

            // Then the artifact compiled against this build's Hermes wins, and the skipped one is named with both versions
            // so the reason is visible in the build log instead of hiding behind a generic "no match".
            expect(result.version).toBe('0.85.3-match');
            expect(loggedLines(consoleError)).toContain(
                `Skipping react-standalone:0.85.3-otherHermes: built against Hermes ${OTHER_HERMES_VERSION}, but this build links Hermes ${HERMES_VERSION}.`,
            );
        });

        it('treats an artifact without a recorded Hermes version as a mismatch', async () => {
            // Given an artifact built from the local patches whose POM carries no Hermes version, so the Hermes it was
            // compiled against is unknown.
            mockLocalRepo();
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
            mockVersions(['0.85.3-untagged']);
            mockFetchBodies([pomBody(LOCAL_HASH)]);

            // When resolving.
            const result = await resolveArtifacts({platform: 'android', packageName: 'react-standalone', newDotRoot: NEW_DOT_ROOT, isHybrid: false});

            // Then it is not trusted, because an unknown Hermes is exactly the mismatch the tag exists to catch, and it is
            // logged like any other mismatch rather than through a special case.
            expect(result.buildFromSource).toBe(true);
            expect(loggedLines(consoleError)).toContain(`Skipping react-standalone:0.85.3-untagged: built against Hermes unknown, but this build links Hermes ${HERMES_VERSION}.`);
        });

        it('reads the local Hermes version with the same script the publish workflows record it with', async () => {
            // Given an artifact built from the local patches against the Hermes that get-hermes-version.sh prints.
            mockLocalRepo();
            mockVersions(['0.85.3-match']);
            mockFetchBodies([pomBody(LOCAL_HASH, HERMES_VERSION)]);

            // When resolving.
            const result = await resolveArtifacts({platform: 'ios', packageName: 'react-standalone', newDotRoot: NEW_DOT_ROOT, isHybrid: false});

            // Then the artifact matches, because both sides read the version through one script and so cannot drift apart,
            // and the script gets the root to read react-native's version.properties from.
            expect(result.version).toBe('0.85.3-match');
            expect(mockExecFileSync).toHaveBeenCalledWith('bash', [`${NEW_DOT_ROOT}/scripts/artifacts-utils/get-hermes-version.sh`, NEW_DOT_ROOT], expect.anything());
        });

        it('falls back to source build when the local Hermes version cannot be read', async () => {
            // Given a matching artifact, but a get-hermes-version.sh that prints nothing
            mockLocalRepo('');
            mockVersions(['0.85.3-match']);
            mockFetchBodies([pomBody(LOCAL_HASH, HERMES_VERSION)]);

            // When resolving.
            const result = await resolveArtifacts({platform: 'ios', packageName: 'react-standalone', newDotRoot: NEW_DOT_ROOT, isHybrid: false});

            // Then it builds from source instead of comparing against an empty version.
            expect(result.buildFromSource).toBe(true);
        });

        it('falls back to source build when the packages API fails', async () => {
            mockLocalRepo();
            mockPaginate.mockRejectedValue(new Error('403 Forbidden'));

            const result = await resolveArtifacts({platform: 'ios', packageName: 'react-hybrid', newDotRoot: NEW_DOT_ROOT, isHybrid: true});

            expect(result.buildFromSource).toBe(true);
        });

        it('reads credentials from the environment in CI, without touching the gh CLI', async () => {
            process.env.CI = 'true';
            process.env.GITHUB_TOKEN = 'ciToken';
            process.env.GITHUB_ACTOR = 'ciActor';
            mockLocalRepo();
            mockVersions(['0.85.3-match']);
            mockFetchBodies([pomBody(LOCAL_HASH, HERMES_VERSION)]);

            const result = await resolveArtifacts({platform: 'android', packageName: 'react-standalone', newDotRoot: NEW_DOT_ROOT, isHybrid: false});

            expect(mockGetCredentials).not.toHaveBeenCalled();
            if (!result.buildFromSource) {
                expect(result.githubToken).toBe('ciToken');
                expect(result.githubUsername).toBe('ciActor');
            }
            delete process.env.GITHUB_TOKEN;
            delete process.env.GITHUB_ACTOR;
        });
    });
});
