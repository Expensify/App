import {setDisableDismissOnEscape, setModalVisibility, willAlertModalBecomeVisible} from '@userActions/Modal';

import ONYXKEYS from '@src/ONYXKEYS';
import setup from '@src/setup';

import Onyx from 'react-native-onyx';
import storage from 'react-native-onyx/dist/storage';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// The real app setup is used so the test covers the actual Onyx init config. Everything it starts besides Onyx is stubbed out.
jest.mock('@src/setup/platformSetup', () => jest.fn());
jest.mock('@src/setup/telemetry', () => jest.fn());
jest.mock('@src/setup/addUtilsToWindow', () => jest.fn());
jest.mock('@libs/Middleware/register', () => jest.fn());
jest.mock('@libs/Network', () => ({startMainQueue: jest.fn()}));
jest.mock('@libs/ReceiptStorage', () => ({
    __esModule: true,
    default: {sweepLeftovers: jest.fn()},
}));
jest.mock('@libs/registerReportActionsPagination', () => jest.fn());
jest.mock('@libs/CloudflareAccess/finishSignInFromURL', () => jest.fn());
jest.mock('@userActions/OnyxDerived', () => jest.fn());
jest.mock('@userActions/Device', () => ({setDeviceID: jest.fn()}));
jest.mock('@userActions/HomeTodoReview', () => ({
    restoreHomeTodoReview: jest.fn(),
}));
jest.mock('@libs/cleanupPreMountedDraftReports', () => jest.fn());
jest.mock('@userActions/TransactionThreadNavigation', () => ({
    resetActiveTransactionIDsAfterReload: jest.fn(),
}));

const CONTROL_KEY = ONYXKEYS.NVP_TRY_FOCUS_MODE;
const CYCLES = 5;
const singleKeyWrites = [jest.mocked(storage.setItem), jest.mocked(storage.mergeItem)];
const multiKeyWrites = [jest.mocked(storage.multiSet), jest.mocked(storage.multiMerge)];

function clearStorageWrites() {
    for (const write of [...singleKeyWrites, ...multiKeyWrites]) {
        write.mockClear();
    }
}

function countStorageWrites(): Record<string, number> {
    const counts: Record<string, number> = {};
    const addWrite = (key: string) => {
        counts[key] = (counts[key] ?? 0) + 1;
    };
    for (const write of singleKeyWrites) {
        for (const [key] of write.mock.calls) {
            addWrite(key);
        }
    }
    for (const write of multiKeyWrites) {
        for (const [pairs] of write.mock.calls) {
            for (const [key] of pairs) {
                addWrite(key);
            }
        }
    }
    return counts;
}

beforeAll(() => {
    setup();
});

// Each test starts with no modal open, so it does not depend on the state an earlier test left behind
beforeEach(async () => {
    Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {isVisible: false, willAlertModalBecomeVisible: false});
    await waitForBatchedUpdates();
});

describe('Modal state storage', () => {
    it('does not write modal state to storage when RHPs and popovers open and close', async () => {
        // Given Onyx initialized by the real app setup and an empty storage write log
        await waitForBatchedUpdates();
        clearStorageWrites();

        // When RHPs and popovers open and close a few times, next to a write to a persisted key
        for (let i = 0; i < CYCLES; i++) {
            // RHP cycle, as the modal screen listeners in AuthScreens run it
            willAlertModalBecomeVisible(true, false);
            setModalVisibility(true, 'right_docked');
            await waitForBatchedUpdates();
            setModalVisibility(false);
            willAlertModalBecomeVisible(false, false);
            // Popover cycle, as BaseModal runs it
            willAlertModalBecomeVisible(true, true);
            setDisableDismissOnEscape(true);
            setModalVisibility(true, 'popover');
            await waitForBatchedUpdates();
            setModalVisibility(false);
            willAlertModalBecomeVisible(false, true);
            setDisableDismissOnEscape(false);
            Onyx.set(CONTROL_KEY, i % 2 === 0);
            await waitForBatchedUpdates();
        }

        // Then the modal key never reaches storage, because each storage write is replayed in every other open browser tab,
        // while the persisted control key still does, which proves the write log works
        const counts = countStorageWrites();
        expect(counts[CONTROL_KEY] ?? 0).toBeGreaterThan(0);
        expect(counts[ONYXKEYS.RAM_ONLY_MODAL] ?? 0).toBe(0);
    });

    it('does not leave a pending alert modal in storage after the tab unloads', async () => {
        // Given an alert modal about to show in this tab
        willAlertModalBecomeVisible(true, true);
        await waitForBatchedUpdates();

        // When the tab unloads, where ActiveClientManager only clears isVisible
        setModalVisibility(false);
        await waitForBatchedUpdates();

        // Then storage, which other tabs read, says no alert modal is pending
        const storedModal = await storage.getItem(ONYXKEYS.RAM_ONLY_MODAL);
        expect(storedModal?.willAlertModalBecomeVisible ?? false).toBe(false);
    });

    it('still delivers modal state to subscribers in the same tab', async () => {
        // Given a subscriber in this tab, since components here still rely on the modal state
        let modalState: {isVisible?: boolean} | undefined;
        const connection = Onyx.connectWithoutView({
            key: ONYXKEYS.RAM_ONLY_MODAL,
            callback: (value) => {
                modalState = value;
            },
        });

        // When a popover opens
        setModalVisibility(true, 'popover');
        await waitForBatchedUpdates();

        // Then the subscriber sees it as visible
        expect(modalState?.isVisible).toBe(true);
        connection.unsubscribe();
    });
});
