import {act, renderHook} from '@testing-library/react-native';

import {isTransactionStillPending3DSReview, isTransactionStillPendingFraudReview} from '@libs/actions/MultifactorAuthentication';
import Navigation from '@libs/Navigation/Navigation';
import useNavigateToForcedTransactionReview from '@libs/Navigation/useNavigateToForcedTransactionReview';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

type MockBiometrics = {deviceVerificationType: string | undefined; doesDeviceSupportAuthenticationMethod: () => Promise<boolean>};

jest.mock('@components/MultifactorAuthentication/biometrics/operations', () => {
    const mockState: MockBiometrics = {
        deviceVerificationType: undefined,
        doesDeviceSupportAuthenticationMethod: () => Promise.resolve(false),
    };
    return {
        __esModule: true,
        mockState,
        get deviceVerificationType() {
            return mockState.deviceVerificationType;
        },
        deviceCheckFailureReason: 'Local: No authentication methods enrolled',
        doesDeviceSupportAuthenticationMethod: () => mockState.doesDeviceSupportAuthenticationMethod(),
    };
});
const mockBiometrics = jest.requireMock<{mockState: MockBiometrics}>('@components/MultifactorAuthentication/biometrics/operations').mockState;

jest.mock('@hooks/useNetwork', () => {
    const mockState = {isOffline: false};
    return {__esModule: true, mockState, default: () => ({isOffline: mockState.isOffline})};
});
const mockNetwork = jest.requireMock<{mockState: {isOffline: boolean}}>('@hooks/useNetwork').mockState;

jest.mock('@hooks/useRootNavigationState', () => (selector: (state: undefined) => unknown) => selector(undefined));

jest.mock('@libs/actions/MultifactorAuthentication', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/MultifactorAuthentication'),
    isTransactionStillPending3DSReview: jest.fn(() => Promise.resolve(true)),
    isTransactionStillPendingFraudReview: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn(), isNavigationReady: () => Promise.resolve()},
    isMFAFlowScreen: () => false,
}));

const THREE_DS_TRANSACTION_ID = '1';
const FRAUD_TRANSACTION_ID = '2';
const THREE_DS_REVIEW = {
    transactionID: THREE_DS_TRANSACTION_ID,
    created: '2026-11-09 10:00:00',
    expires: '2099-01-01 00:00:00',
    lastFourPAN: '1234',
    amount: 4000,
    currency: 'USD',
    merchant: 'Coffee shop',
};
const FRAUD_REVIEW = {transactionID: FRAUD_TRANSACTION_ID, created: '2026-11-09 10:00:00', lastFourPAN: '1234', amount: 4000, currency: 'USD', merchant: 'Amazon', cardID: 1};

describe('useNavigateToForcedTransactionReview', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        jest.clearAllMocks();
        mockNetwork.isOffline = false;
        mockBiometrics.deviceVerificationType = undefined;
        mockBiometrics.doesDeviceSupportAuthenticationMethod = () => Promise.resolve(false);
        await Onyx.clear();
    });

    it('opens the fraud review when the pending 3DS review cannot be completed on this device', async () => {
        // Given a pending 3DS review this device has no allowed authentication method for, and a pending fraud review
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW, {
            [THREE_DS_TRANSACTION_ID]: THREE_DS_REVIEW,
        });
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {
            [FRAUD_TRANSACTION_ID]: FRAUD_REVIEW,
        });

        // When the forced review handler runs
        renderHook(() => useNavigateToForcedTransactionReview());
        await waitForBatchedUpdates();

        // Then the user lands on the fraud review, since the 3DS one could not be finished here anyway
        expect(isTransactionStillPending3DSReview).not.toHaveBeenCalled();
        expect(isTransactionStillPendingFraudReview).toHaveBeenCalledWith(FRAUD_TRANSACTION_ID);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MULTIFACTOR_AUTHENTICATION_REVIEW_TRANSACTION.getRoute(FRAUD_TRANSACTION_ID));
    });

    it('does not open any review when the fraud review was already answered on another device', async () => {
        // Given a pending fraud review that the server reports as already reviewed
        jest.mocked(isTransactionStillPendingFraudReview).mockResolvedValueOnce(false);
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {
            [FRAUD_TRANSACTION_ID]: FRAUD_REVIEW,
        });

        // When the forced review handler runs
        renderHook(() => useNavigateToForcedTransactionReview());
        await waitForBatchedUpdates();

        // Then the user stays where they are instead of seeing a review they can no longer answer
        expect(isTransactionStillPendingFraudReview).toHaveBeenCalledWith(FRAUD_TRANSACTION_ID);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('opens the 3DS review first when this device can complete it', async () => {
        // Given a device with an allowed authentication method, and both a pending 3DS and a pending fraud review
        mockBiometrics.deviceVerificationType = CONST.MULTIFACTOR_AUTHENTICATION.TYPE.BIOMETRICS_HSM;
        mockBiometrics.doesDeviceSupportAuthenticationMethod = () => Promise.resolve(true);
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW, {[THREE_DS_TRANSACTION_ID]: THREE_DS_REVIEW});
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[FRAUD_TRANSACTION_ID]: FRAUD_REVIEW});

        // When the forced review handler runs
        renderHook(() => useNavigateToForcedTransactionReview());
        await waitForBatchedUpdates();

        // Then the 3DS review wins, since it expires and the fraud review can wait
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MULTIFACTOR_AUTHENTICATION_AUTHORIZE_TRANSACTION.getRoute(THREE_DS_TRANSACTION_ID));
        expect(isTransactionStillPendingFraudReview).not.toHaveBeenCalled();
    });

    it('waits until the device is back online to open a pending review', async () => {
        // Given a pending 3DS review this device can complete, while the device is offline
        mockBiometrics.deviceVerificationType = CONST.MULTIFACTOR_AUTHENTICATION.TYPE.BIOMETRICS_HSM;
        mockBiometrics.doesDeviceSupportAuthenticationMethod = () => Promise.resolve(true);
        mockNetwork.isOffline = true;
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW, {[THREE_DS_TRANSACTION_ID]: THREE_DS_REVIEW});
        const {rerender} = renderHook(() => useNavigateToForcedTransactionReview());
        await waitForBatchedUpdates();

        // Then nothing is checked or opened, because the pending check needs the network
        expect(isTransactionStillPending3DSReview).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();

        // When the device comes back online
        mockNetwork.isOffline = false;
        rerender({});
        await waitForBatchedUpdates();

        // Then the review opens, so a review left offline without a decision comes back
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MULTIFACTOR_AUTHENTICATION_AUTHORIZE_TRANSACTION.getRoute(THREE_DS_TRANSACTION_ID));
    });

    describe('for a 3DS transaction this device already decided on', () => {
        beforeEach(async () => {
            mockBiometrics.deviceVerificationType = CONST.MULTIFACTOR_AUTHENTICATION.TYPE.BIOMETRICS_HSM;
            mockBiometrics.doesDeviceSupportAuthenticationMethod = () => Promise.resolve(true);
            await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW, {[THREE_DS_TRANSACTION_ID]: THREE_DS_REVIEW});
            await Onyx.set(ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS, {
                [THREE_DS_TRANSACTION_ID]: CONST.MULTIFACTOR_AUTHENTICATION.LOCALLY_PROCESSED_TRANSACTION_ACTION.APPROVE,
            });
        });

        it('opens the review again once the decision is forgotten and the server still has it pending', async () => {
            // Given the review stays closed while the device remembers its decision
            renderHook(() => useNavigateToForcedTransactionReview());
            await waitForBatchedUpdates();
            expect(isTransactionStillPending3DSReview).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();

            // When the decision's answer was lost, so the device forgets it
            await Onyx.merge(ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS, {[THREE_DS_TRANSACTION_ID]: null});
            await waitForBatchedUpdates();

            // Then the server is asked, and the review opens because the transaction is still pending
            expect(isTransactionStillPending3DSReview).toHaveBeenCalledWith(THREE_DS_TRANSACTION_ID);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MULTIFACTOR_AUTHENTICATION_AUTHORIZE_TRANSACTION.getRoute(THREE_DS_TRANSACTION_ID));
        });

        it('keeps the review closed when the server no longer has the transaction pending', async () => {
            // Given the lost decision did reach the server
            jest.mocked(isTransactionStillPending3DSReview).mockResolvedValueOnce(false);
            renderHook(() => useNavigateToForcedTransactionReview());
            await waitForBatchedUpdates();

            // When the device forgets its decision
            await Onyx.merge(ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS, {[THREE_DS_TRANSACTION_ID]: null});
            await waitForBatchedUpdates();

            // Then the server is asked, and no review opens
            expect(isTransactionStillPending3DSReview).toHaveBeenCalledWith(THREE_DS_TRANSACTION_ID);
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });
    });

    it('opens the fraud review when the 3DS review was already answered on another device', async () => {
        // Given a device that can complete 3DS, but the server reports the 3DS review as already reviewed
        mockBiometrics.deviceVerificationType = CONST.MULTIFACTOR_AUTHENTICATION.TYPE.BIOMETRICS_HSM;
        mockBiometrics.doesDeviceSupportAuthenticationMethod = () => Promise.resolve(true);
        jest.mocked(isTransactionStillPending3DSReview).mockResolvedValueOnce(false);
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW, {[THREE_DS_TRANSACTION_ID]: THREE_DS_REVIEW});
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[FRAUD_TRANSACTION_ID]: FRAUD_REVIEW});

        // When the forced review handler runs
        renderHook(() => useNavigateToForcedTransactionReview());
        await waitForBatchedUpdates();

        // Then the fraud review is shown, so a stale 3DS entry does not block it
        expect(isTransactionStillPending3DSReview).toHaveBeenCalledWith(THREE_DS_TRANSACTION_ID);
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MULTIFACTOR_AUTHENTICATION_REVIEW_TRANSACTION.getRoute(FRAUD_TRANSACTION_ID));
    });

    it('shows a fraud review answered on this device again once its window passes while the handler stays mounted', async () => {
        // Given a fraud review answered here 30 minutes short of the resurface window, with only the clock and intervals faked
        jest.useFakeTimers({now: new Date('2026-11-30T12:00:00Z'), doNotFake: ['setImmediate', 'setTimeout', 'clearTimeout', 'nextTick', 'queueMicrotask']});
        const answeredAt = new Date(Date.now() - (3 * 24 * 60 - 30) * 60 * 1000).toISOString();
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[FRAUD_TRANSACTION_ID]: FRAUD_REVIEW});
        await Onyx.merge(ONYXKEYS.LOCALLY_PROCESSED_FRAUD_TRANSACTION_REVIEWS, {[FRAUD_TRANSACTION_ID]: answeredAt});
        renderHook(() => useNavigateToForcedTransactionReview());
        await waitForBatchedUpdates();
        expect(Navigation.navigate).not.toHaveBeenCalled();

        // When an hour passes without a remount, as in a tab left open for days
        act(() => {
            jest.advanceTimersByTime(60 * 60 * 1000);
        });
        await waitForBatchedUpdates();

        // Then the review is shown again, since the answer never reached the server
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MULTIFACTOR_AUTHENTICATION_REVIEW_TRANSACTION.getRoute(FRAUD_TRANSACTION_ID));
        jest.useRealTimers();
    });
});
