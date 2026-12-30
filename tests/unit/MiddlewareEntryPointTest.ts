import registerMiddlewares from '@libs/Middleware/register';

import appSetup from '@src/setup';

jest.mock('@expensify/react-native-hybrid-app', () => ({isHybridApp: () => false}));

jest.mock('@libs/Middleware/register', () => jest.fn());

jest.mock('@libs/registerReportActionsPagination', () => jest.fn());
jest.mock('@libs/IntlPolyfill', () => jest.fn());
jest.mock('@userActions/Device', () => ({setDeviceID: jest.fn()}));
jest.mock('@userActions/OnyxDerived', () => jest.fn());
jest.mock('@src/setup/addUtilsToWindow', () => jest.fn());
jest.mock('@src/setup/platformSetup', () => jest.fn());
jest.mock('@src/setup/telemetry', () => jest.fn());

describe('src/setup attaches the API middlewares', () => {
    it('registers middlewares once when the composition root runs', () => {
        // Given the composition root has not run yet
        expect(jest.mocked(registerMiddlewares)).not.toHaveBeenCalled();

        // When app setup runs
        appSetup();

        // Then setup delegates to the middleware registration tested by MiddlewareRegistrationTest
        expect(jest.mocked(registerMiddlewares)).toHaveBeenCalledTimes(1);
    });
});
