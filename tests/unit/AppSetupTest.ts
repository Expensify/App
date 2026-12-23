import ONYXKEYS from '@src/ONYXKEYS';
import appSetup from '@src/setup';
import platformSetup from '@src/setup/platformSetup';

import Onyx from 'react-native-onyx';

const mockRegisterReportActionsPagination = jest.fn(() => Promise.resolve());

jest.mock('@libs/registerReportActionsPagination', () => ({
    __esModule: true,
    default: () => mockRegisterReportActionsPagination(),
}));
jest.mock('@libs/IntlPolyfill', () => jest.fn());
jest.mock('@userActions/Device', () => ({setDeviceID: jest.fn()}));
jest.mock('@userActions/OnyxDerived', () => jest.fn());
jest.mock('@src/setup/addUtilsToWindow', () => jest.fn());
jest.mock('@src/setup/platformSetup', () => jest.fn());
jest.mock('@src/setup/telemetry', () => jest.fn());

describe('app setup', () => {
    it('initializes Onyx before registering pagination synchronously', () => {
        // Given pagination reads from Onyx during setup.
        const onyxInitSpy = jest.spyOn(Onyx, 'init');

        // When app setup initializes Onyx before registering pagination.
        const setupResult = appSetup();

        // Then pagination can use the initialized store immediately.
        expect(setupResult).toBeUndefined();
        expect(platformSetup).toHaveBeenCalledTimes(1);
        const [onyxInitOrder] = onyxInitSpy.mock.invocationCallOrder;
        const [paginationRegistrationOrder] = mockRegisterReportActionsPagination.mock.invocationCallOrder;
        const [platformSetupOrder] = jest.mocked(platformSetup).mock.invocationCallOrder;
        expect(onyxInitOrder).toBeLessThan(paginationRegistrationOrder);
        expect(paginationRegistrationOrder).toBeLessThan(platformSetupOrder);
    });

    it('keeps the report attributes deferral flag out of the sync between tabs', () => {
        // Given every tab defers its own report attributes compute until its splash screen is hidden.
        const onyxInitSpy = jest.spyOn(Onyx, 'init');

        // When app setup initializes Onyx.
        appSetup();

        // Then the flag stays in its own tab, so a tab that is still starting does not empty the chat list of the others.
        const ramOnlyKeysExcludedFromSync = onyxInitSpy.mock.lastCall?.at(0)?.ramOnlyKeysExcludedFromSync;
        expect(ramOnlyKeysExcludedFromSync).toContain(ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED);
    });
});
