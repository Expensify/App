import {CAROUSEL_SOURCE, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import appSetup from '@src/setup';
import platformSetup from '@src/setup/platformSetup';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';
import StorageMock from 'react-native-onyx/dist/storage';

import createRandomTransaction from '../utils/collections/transaction';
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

    it('keeps the list behind the expense arrows when Expensify starts in another tab', async () => {
        // Given an expense opened from a list of two, which is what shows the Previous and Next arrows in this tab.
        const keepInstancesSyncSpy = jest.spyOn(StorageMock, 'keepInstancesSync');
        appSetup();
        await waitForBatchedUpdates();
        const transaction = createRandomTransaction(1);
        const transactionIDs = [transaction.transactionID, 'sibling'];
        const descriptors = {[transaction.transactionID]: {reportID: 'report1', transaction}};
        await setActiveTransactionIDs(transactionIDs, {source: CAROUSEL_SOURCE.homeRecentlyAdded, snapshotHash: 123, descriptors});

        // When another tab clears its own list on startup. Persisted and RAM-only values reach this tab in different ways, so the clear is sent through both.
        const [onStoredValuesChanged, onRamOnlyMessage] = keepInstancesSyncSpy.mock.lastCall ?? [];
        const clearedValues: Array<[OnyxKey, undefined]> = [
            [ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS, undefined],
            [ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH, undefined],
            [ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS, undefined],
        ];
        expect(onStoredValuesChanged).toBeDefined();
        expect(onRamOnlyMessage).toBeDefined();
        onStoredValuesChanged?.(clearedValues);
        onRamOnlyMessage?.({type: 'set', pairs: clearedValues});
        await waitForBatchedUpdates();

        // Then this tab keeps its list, because each tab steps through the expenses it opened itself.
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS)).toEqual(transactionIDs);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH)).toBe(123);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS)).toEqual(descriptors);
    });

    it('ignores stored modal visibility flags on startup', async () => {
        // Given stale stored modal state, which must not be restored into the tab-local modal state
        await waitForBatchedUpdates();
        await StorageMock.setItem(ONYXKEYS.RAM_ONLY_MODAL, {
            isVisible: true,
            isModalComponentVisible: true,
            willAlertModalBecomeVisible: true,
            type: CONST.MODAL.MODAL_TYPE.POPOVER,
        });

        // When the app starts
        appSetup();
        await waitForBatchedUpdates();

        // Then no modal is reported as visible, because a flag that stays set would stop background tabs from freezing
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL)).toEqual(
            expect.objectContaining({
                isVisible: false,
                isModalComponentVisible: false,
                willAlertModalBecomeVisible: false,
            }),
        );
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
