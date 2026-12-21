import type * as ApiUtilsModule from '@libs/ApiUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockConfig = {
    IS_USING_LOCAL_WEB: false,
    IS_USING_WEB_PROXY: false,
    EXPENSIFY: {
        DEFAULT_API_ROOT: 'https://www.expensify.com/',
        SAML_URL: 'https://www.expensify.com/authentication/saml',
        DEFAULT_SECURE_API_ROOT: 'https://secure.expensify.com/',
        STAGING_API_ROOT: 'https://staging.expensify.com/',
        STAGING_SECURE_API_ROOT: 'https://staging-secure.expensify.com/',
        QA_API_ROOT: 'https://qa.exops.io/',
        QA_SECURE_API_ROOT: 'https://qa-secure.exops.io/',
        EXPENSIFY_URL: 'https://www.expensify.com/',
        SECURE_EXPENSIFY_URL: 'https://secure.expensify.com/',
    },
};

jest.mock('@src/libs/Environment/getEnvironment', () => ({
    __esModule: true,
    // The literal value matches CONST.ENVIRONMENT.ADHOC. Hardcoded so the factory doesn't depend
    // on any `mock*`-prefixed module-scope binding (which would require a let-and-mutate dance).
    default: () => Promise.resolve('adhoc'),
}));

jest.mock('@src/CONFIG', () => ({__esModule: true, default: mockConfig}));

Onyx.init({keys: ONYXKEYS});

// Lazy-require so the @src/CONFIG mock factory sees an initialized mockConfig. Otherwise the
// hoisted import order would resolve CONFIG.default while mockConfig was still in the TDZ.
const ApiUtils = require<typeof ApiUtilsModule>('@libs/ApiUtils');

type CommandRequest = Parameters<typeof ApiUtils.getCommandURL>[0];

async function setActiveServer(value: ValueOf<typeof CONST.SERVER> | null) {
    await Onyx.set(ONYXKEYS.ACTIVE_SERVER, value);
    await waitForBatchedUpdates();
}

beforeAll(async () => {
    // Drain the initial getEnvironment().then(...) so ApiUtils subscribes to ACTIVE_SERVER.
    await waitForBatchedUpdates();
});

beforeEach(async () => {
    mockConfig.IS_USING_WEB_PROXY = false;
    mockConfig.IS_USING_LOCAL_WEB = false;
    mockConfig.EXPENSIFY.QA_API_ROOT = 'https://qa.exops.io/';
    // Clear so every test starts from the same Onyx state — otherwise same-value writes are deduped
    await Onyx.clear();
    await waitForBatchedUpdates();
});

describe('ApiUtils', () => {
    describe('getApiRoot — URL resolution (env=ADHOC)', () => {
        describe('staging toggle', () => {
            it('toggle on → STAGING_API_ROOT', async () => {
                await setActiveServer(CONST.SERVER.STAGING);
                expect(ApiUtils.getApiRoot()).toBe('https://staging.expensify.com/');
            });

            it('toggle off → DEFAULT_API_ROOT', async () => {
                await setActiveServer(CONST.SERVER.PRODUCTION);
                expect(ApiUtils.getApiRoot()).toBe('https://www.expensify.com/');
            });

            it('toggle cleared → defaults to staging (adhoc default)', async () => {
                await setActiveServer(null);
                expect(ApiUtils.getApiRoot()).toBe('https://staging.expensify.com/');
            });
        });

        describe('web proxy', () => {
            it('proxy on + toggle on → proxyConfig.STAGING', async () => {
                mockConfig.IS_USING_WEB_PROXY = true;
                await setActiveServer(CONST.SERVER.STAGING);
                expect(ApiUtils.getApiRoot()).toBe('/staging/');
            });

            it('shouldSkipWebProxy + proxy on + toggle on → STAGING_API_ROOT (proxy bypassed)', async () => {
                mockConfig.IS_USING_WEB_PROXY = true;
                await setActiveServer(CONST.SERVER.STAGING);
                expect(ApiUtils.getApiRoot({shouldSkipWebProxy: true})).toBe('https://staging.expensify.com/');
            });

            it('shouldSkipWebProxy on non-staging path → EXPENSIFY_URL', async () => {
                await setActiveServer(CONST.SERVER.PRODUCTION);
                expect(ApiUtils.getApiRoot({shouldSkipWebProxy: true})).toBe('https://www.expensify.com/');
            });
        });

        describe('secure variants', () => {
            it('toggle off + secure → DEFAULT_SECURE_API_ROOT', async () => {
                await setActiveServer(CONST.SERVER.PRODUCTION);
                expect(ApiUtils.getApiRoot({shouldUseSecure: true})).toBe('https://secure.expensify.com/');
            });

            it('toggle on + secure → STAGING_SECURE_API_ROOT', async () => {
                await setActiveServer(CONST.SERVER.STAGING);
                expect(ApiUtils.getApiRoot({shouldUseSecure: true})).toBe('https://staging-secure.expensify.com/');
            });

            it('toggle on + secure + proxy → proxyConfig.STAGING_SECURE', async () => {
                mockConfig.IS_USING_WEB_PROXY = true;
                await setActiveServer(CONST.SERVER.STAGING);
                expect(ApiUtils.getApiRoot({shouldUseSecure: true})).toBe('/staging-secure/');
            });

            it('shouldSkipWebProxy + secure (non-staging) → SECURE_EXPENSIFY_URL', async () => {
                await setActiveServer(CONST.SERVER.PRODUCTION);
                expect(ApiUtils.getApiRoot({shouldUseSecure: true, shouldSkipWebProxy: true})).toBe('https://secure.expensify.com/');
            });
        });

        describe('forceProduction', () => {
            it('forceProduction + toggle on → DEFAULT_API_ROOT', async () => {
                await setActiveServer(CONST.SERVER.STAGING);
                expect(ApiUtils.getApiRoot(undefined, true)).toBe('https://www.expensify.com/');
            });

            it('forceProduction + toggle on + secure → DEFAULT_SECURE_API_ROOT', async () => {
                await setActiveServer(CONST.SERVER.STAGING);
                expect(ApiUtils.getApiRoot({shouldUseSecure: true}, true)).toBe('https://secure.expensify.com/');
            });
        });

        describe('env clamping (via IS_USING_LOCAL_WEB)', () => {
            it('IS_USING_LOCAL_WEB + toggle on → DEFAULT_API_ROOT (toggle force-disabled on local web)', async () => {
                mockConfig.IS_USING_LOCAL_WEB = true;
                await setActiveServer(CONST.SERVER.STAGING);
                expect(ApiUtils.getApiRoot()).toBe('https://www.expensify.com/');
            });
        });
    });

    describe('getCommandURL', () => {
        it('redeems a SAML code on its issuing host', async () => {
            // Given a staging app configured to use production SAML
            await setActiveServer(CONST.SERVER.STAGING);

            // When routing the code exchange
            const url = ApiUtils.getCommandURL({command: 'SignInWithSAMLCode'});

            // Then it goes to the production SAML host instead of the active app server
            expect(url).toBe('https://www.expensify.com/api/SignInWithSAMLCode?');
        });

        it('staging Ping → {root}api/Ping?', async () => {
            await setActiveServer(CONST.SERVER.STAGING);
            expect(ApiUtils.getCommandURL({command: 'Ping'} as CommandRequest)).toBe('https://staging.expensify.com/api/Ping?');
        });

        it('production Ping → {root}api/Ping?', async () => {
            await setActiveServer(CONST.SERVER.PRODUCTION);
            expect(ApiUtils.getCommandURL({command: 'Ping'} as CommandRequest)).toBe('https://www.expensify.com/api/Ping?');
        });

        it('omits extra ? when command already contains one', async () => {
            await setActiveServer(CONST.SERVER.PRODUCTION);
            expect(ApiUtils.getCommandURL({command: 'Ping?accountID=42'} as CommandRequest)).toBe('https://www.expensify.com/api/Ping?accountID=42');
        });

        it('routes through proxy when IS_USING_WEB_PROXY + toggle on', async () => {
            mockConfig.IS_USING_WEB_PROXY = true;
            await setActiveServer(CONST.SERVER.STAGING);
            expect(ApiUtils.getCommandURL({command: 'Ping'} as CommandRequest)).toBe('/staging/api/Ping?');
        });
    });

    describe('QA server routing', () => {
        it('is inactive by default', async () => {
            await setActiveServer(null);

            expect(ApiUtils.isQAServerActive()).toBe(false);
            expect(ApiUtils.getApiRoot()).toBe('https://staging.expensify.com/');
        });

        it('routes both roots to QA when activeServer is qa', async () => {
            await setActiveServer(CONST.SERVER.QA);

            expect(ApiUtils.isQAServerActive()).toBe(true);
            expect(ApiUtils.getApiRoot()).toBe('https://qa.exops.io/');
            expect(ApiUtils.getApiRoot({shouldUseSecure: true})).toBe('https://qa-secure.exops.io/');
        });

        it('never routes to QA when forceProduction is set', async () => {
            await setActiveServer(CONST.SERVER.QA);

            expect(ApiUtils.getApiRoot(undefined, true)).toBe('https://www.expensify.com/');
        });

        it('bypasses the web proxy for QA \u2014 Cloudflare matches CORS and the bearer against the real origin', async () => {
            mockConfig.IS_USING_WEB_PROXY = true;
            await setActiveServer(CONST.SERVER.QA);

            expect(ApiUtils.getApiRoot({shouldSkipWebProxy: false})).toBe('https://qa.exops.io/');
        });

        it('drops a stored qa once QA_EXPENSIFY_URL is cleared, rather than routing to an empty root', async () => {
            mockConfig.EXPENSIFY.QA_API_ROOT = '';
            await setActiveServer(CONST.SERVER.QA);

            expect(ApiUtils.isQAServerActive()).toBe(false);
            expect(ApiUtils.getApiRoot()).toBe('https://staging.expensify.com/');
        });

        it('stays on QA for an internal dev build \u2014 the one case IS_USING_LOCAL_WEB does not win', async () => {
            mockConfig.IS_USING_LOCAL_WEB = true;
            await setActiveServer(CONST.SERVER.QA);

            expect(ApiUtils.isQAServerActive()).toBe(true);
            expect(ApiUtils.getApiRoot()).toBe('https://qa.exops.io/');
        });
    });

    describe('doServersShareDatabase', () => {
        it.each([
            [CONST.SERVER.PRODUCTION, CONST.SERVER.STAGING, true],
            [CONST.SERVER.PRODUCTION, CONST.SERVER.QA, false],
            [CONST.SERVER.QA, CONST.SERVER.STAGING, false],
            [CONST.SERVER.QA, CONST.SERVER.QA, true],
        ])('%s and %s share a database: %s', (serverA, serverB, expected) => {
            // Given two servers, where QA is the only one with its own database
            // When checking whether a session carries over between them
            const shareDatabase = ApiUtils.doServersShareDatabase(serverA, serverB);

            // Then only production and staging, or the same server twice, share one
            expect(shareDatabase).toBe(expected);
        });
    });
});
