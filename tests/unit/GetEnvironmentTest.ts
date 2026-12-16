import type * as GetEnvironmentWebModule from '@libs/Environment/getEnvironment/index';

import CONST from '@src/CONST';

const mockConfig: {ENVIRONMENT?: string} = {ENVIRONMENT: CONST.ENVIRONMENT.DEV};

jest.mock('react-native-config', () => ({
    __esModule: true,
    default: mockConfig,
}));

const {default: getEnvironment, getCachedEnvironment} = jest.requireActual<typeof GetEnvironmentWebModule>('@libs/Environment/getEnvironment/index.ts');

describe('getEnvironment (web)', () => {
    beforeEach(() => {
        mockConfig.ENVIRONMENT = CONST.ENVIRONMENT.DEV;
    });

    it.each(Object.values(CONST.ENVIRONMENT))('returns the configured environment when it is a known value (%s)', async (configuredEnvironment) => {
        // Given a known build environment in react-native-config
        mockConfig.ENVIRONMENT = configuredEnvironment;

        // When both synchronous and async environment helpers are called
        const cachedEnvironment = getCachedEnvironment();
        const environment = await getEnvironment();

        // Then both return the exact configured environment
        expect(cachedEnvironment).toBe(configuredEnvironment);
        expect(environment).toBe(configuredEnvironment);
    });

    it.each([undefined, '', 'unknown-env'])('falls back to development when the configured environment is missing or unrecognized (%s)', async (configuredEnvironment) => {
        // Given a missing, empty, or unknown environment value in react-native-config
        mockConfig.ENVIRONMENT = configuredEnvironment;

        // When both synchronous and async environment helpers are called
        const cachedEnvironment = getCachedEnvironment();
        const environment = await getEnvironment();

        // Then both fall back to development instead of returning an invalid environment string
        expect(cachedEnvironment).toBe(CONST.ENVIRONMENT.DEV);
        expect(environment).toBe(CONST.ENVIRONMENT.DEV);
    });
});
