import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import appSetup from '@src/setup';
import platformSetup from '@src/setup/platformSetup';

import Onyx from 'react-native-onyx';
import StorageMock from 'react-native-onyx/dist/storage';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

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

    it('resets the modal visibility flags left in storage by another tab or an interrupted session', async () => {
        // Given a stored modal state with an open popover, which a new tab reads although it has no modal of its own
        await waitForBatchedUpdates();
        await StorageMock.setItem(ONYXKEYS.MODAL, {
            isVisible: true,
            isModalComponentVisible: true,
            willAlertModalBecomeVisible: true,
            type: CONST.MODAL.MODAL_TYPE.POPOVER,
        });

        // When the app starts
        appSetup();
        await waitForBatchedUpdates();

        // Then no modal is reported as visible, because a flag that stays set would stop background tabs from freezing
        expect(await getOnyxValue(ONYXKEYS.MODAL)).toEqual(
            expect.objectContaining({
                isVisible: false,
                isModalComponentVisible: false,
                willAlertModalBecomeVisible: false,
            }),
        );
    });
});
