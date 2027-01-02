import {makeRequestWithSideEffects} from '@libs/API';
import {getIsOffline, refresh, subscribe} from '@libs/NetworkState';

import {denyTransaction, fireAndForgetDenyTransaction} from '@userActions/MultifactorAuthentication';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';
import getOnyxValue from 'tests/utils/getOnyxValue';
import waitForBatchedUpdates from 'tests/utils/waitForBatchedUpdates';

jest.mock('@libs/API');
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/NetworkState'),
    getIsOffline: jest.fn(() => false),
    refresh: jest.fn(),
    subscribe: jest.fn(() => () => {}),
}));

const REASON = CONST.MULTIFACTOR_AUTHENTICATION.REASON;
const RETRY_DELAY_MS = CONST.MULTIFACTOR_AUTHENTICATION.RETRY_DELAY_MS;
const TRANSACTION_ID = 'txn-deny';
// A failed request resolves with an empty response instead of rejecting.
const LOST = undefined;
const DENIED = {jsonCode: 200, message: undefined};
// A request the platform keeps open, e.g. under full packet loss.
const HANGING = new Promise<undefined>(() => {});

const makeRequestMock = jest.mocked(makeRequestWithSideEffects);

/** Whether this device still remembers deciding on the transaction. */
async function isLocalDecisionKept() {
    const reviews = await getOnyxValue(ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS);
    return reviews?.[TRANSACTION_ID] !== undefined;
}

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(async () => {
    jest.clearAllMocks();
    jest.mocked(getIsOffline).mockReturnValue(false);

    // The API is mocked, so the deny's optimistic data never lands; this stands for the decision made on this device
    await Onyx.clear();
    await Onyx.set(ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS, {[TRANSACTION_ID]: CONST.MULTIFACTOR_AUTHENTICATION.LOCALLY_PROCESSED_TRANSACTION_ACTION.DENY});
});

describe('denyTransaction', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('sends the deny once when it gets an answer', async () => {
        // Given the deny gets its answer
        makeRequestMock.mockResolvedValueOnce(DENIED);

        // When the user denies
        const result = await denyTransaction({transactionID: TRANSACTION_ID});

        // Then the deny goes out once and the flow sees the answer
        expect(makeRequestMock).toHaveBeenCalledTimes(1);
        expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
    });

    it('does not re-send a deny the server answered with an error', async () => {
        // Given the server answers the deny with an error
        makeRequestMock.mockResolvedValueOnce({jsonCode: CONST.HTTP_STATUS.INTERNAL_SERVER_ERROR, message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED});

        // When the user denies
        const result = await denyTransaction({transactionID: TRANSACTION_ID});

        // Then the deny goes out once, since the server did get it, and the flow sees the error
        expect(makeRequestMock).toHaveBeenCalledTimes(1);
        expect(result.reason).toBe(REASON.SERVER_ERRORS.UNRECOGNIZED);
    });

    it('re-sends a deny whose answer was lost and returns the second answer', async () => {
        // Given the first deny's answer is lost and the second one arrives
        makeRequestMock.mockResolvedValueOnce(LOST).mockResolvedValueOnce(DENIED);

        // When the user denies and the pause before the re-send passes
        const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
        await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS);

        // Then the deny goes out twice and the flow sees the answer, keeping the local decision
        const result = await resultPromise;
        expect(makeRequestMock).toHaveBeenCalledTimes(2);
        expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
        expect(await isLocalDecisionKept()).toBe(true);
    });

    it('waits for the network before re-sending', async () => {
        // Given the device is offline when the deny's answer is lost
        let notifyNetworkChange: (() => void) | undefined;
        jest.mocked(subscribe).mockImplementationOnce((callback) => {
            notifyNetworkChange = callback;
            return () => {};
        });
        jest.mocked(getIsOffline).mockReturnValue(true);
        makeRequestMock.mockResolvedValueOnce(LOST).mockResolvedValueOnce(DENIED);

        // When the user denies and the pause before the re-send passes
        const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
        await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS);

        // Then nothing is re-sent while offline
        expect(makeRequestMock).toHaveBeenCalledTimes(1);

        // When the device is back online
        jest.mocked(getIsOffline).mockReturnValue(false);
        notifyNetworkChange?.();

        // Then the deny goes out again
        const result = await resultPromise;
        expect(makeRequestMock).toHaveBeenCalledTimes(2);
        expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
    });

    it('holds the re-send when the device turns out to be offline only after the answer is lost', async () => {
        // Given the answer is lost while the device still reads as online, as right after a dropped connection
        let notifyNetworkChange: (() => void) | undefined;
        jest.mocked(subscribe).mockImplementationOnce((callback) => {
            notifyNetworkChange = callback;
            return () => {};
        });
        makeRequestMock.mockResolvedValueOnce(LOST).mockResolvedValueOnce(DENIED);

        // When the user denies and almost the whole pause passes
        const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
        await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS - 1);

        // Then the network state is re-fetched and nothing is re-sent before the pause passes
        expect(refresh).toHaveBeenCalledTimes(1);
        expect(makeRequestMock).toHaveBeenCalledTimes(1);

        // When the device is reported offline before the pause ends
        jest.mocked(getIsOffline).mockReturnValue(true);
        await jest.advanceTimersByTimeAsync(1);

        // Then the re-send is held instead of being spent on the dead connection
        expect(makeRequestMock).toHaveBeenCalledTimes(1);

        // When the device is back online
        jest.mocked(getIsOffline).mockReturnValue(false);
        notifyNetworkChange?.();

        // Then the deny goes out again
        const result = await resultPromise;
        expect(makeRequestMock).toHaveBeenCalledTimes(2);
        expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
    });

    describe('past the re-send window', () => {
        it('gives up on the re-send once the re-send window passes', async () => {
            // Given the device is offline when the deny's answer is lost
            const unsubscribe = jest.fn();
            let notifyNetworkChange: (() => void) | undefined;
            jest.mocked(subscribe).mockImplementationOnce((callback) => {
                notifyNetworkChange = callback;
                return unsubscribe;
            });
            jest.mocked(getIsOffline).mockReturnValue(true);
            makeRequestMock.mockResolvedValueOnce(LOST);

            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});

            // When the re-send window passes without the network
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_RESEND_WINDOW_MS);

            // Then the flow sees a lost answer, and the Review can come back while the transaction is still pending
            const result = await resultPromise;
            expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
            expect(await isLocalDecisionKept()).toBe(false);
            expect(unsubscribe).toHaveBeenCalledTimes(1);

            // And a later reconnect sends nothing
            jest.mocked(getIsOffline).mockReturnValue(false);
            notifyNetworkChange?.();
            await jest.advanceTimersByTimeAsync(0);
            expect(makeRequestMock).toHaveBeenCalledTimes(1);
        });

        it('still re-sends when the network is back just before the re-send window ends', async () => {
            // Given the device is offline when the deny's answer is lost
            let notifyNetworkChange: (() => void) | undefined;
            jest.mocked(subscribe).mockImplementationOnce((callback) => {
                notifyNetworkChange = callback;
                return () => {};
            });
            jest.mocked(getIsOffline).mockReturnValue(true);
            makeRequestMock.mockResolvedValueOnce(LOST).mockResolvedValueOnce(DENIED);

            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_RESEND_WINDOW_MS - 1);

            // When the device is back online
            jest.mocked(getIsOffline).mockReturnValue(false);
            notifyNetworkChange?.();

            // Then the deny goes out again
            const result = await resultPromise;
            expect(makeRequestMock).toHaveBeenCalledTimes(2);
            expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
        });

        it('does not re-send when the network is the first to report back after the re-send window', async () => {
            // Given the device is offline when the deny's answer is lost
            let notifyNetworkChange: (() => void) | undefined;
            jest.mocked(subscribe).mockImplementationOnce((callback) => {
                notifyNetworkChange = callback;
                return () => {};
            });
            jest.mocked(getIsOffline).mockReturnValue(true);
            makeRequestMock.mockResolvedValueOnce(LOST);

            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS);

            // When the app was suspended past the re-send window, so its timer hasn't run, and the device is back online
            jest.setSystemTime(Date.now() + CONST.MULTIFACTOR_AUTHENTICATION.DENY_RESEND_WINDOW_MS);
            jest.mocked(getIsOffline).mockReturnValue(false);
            notifyNetworkChange?.();

            // Then nothing is re-sent
            const result = await resultPromise;
            expect(makeRequestMock).toHaveBeenCalledTimes(1);
            expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
            expect(await isLocalDecisionKept()).toBe(false);
        });

        it('gives up on the re-send when the network is back in time but the re-sent deny hangs, before the flow stops waiting', async () => {
            // Given the device is offline when the deny's answer is lost, and the re-sent deny will hang
            let notifyNetworkChange: (() => void) | undefined;
            jest.mocked(subscribe).mockImplementationOnce((callback) => {
                notifyNetworkChange = callback;
                return () => {};
            });
            jest.mocked(getIsOffline).mockReturnValue(true);
            makeRequestMock.mockResolvedValueOnce(LOST).mockReturnValueOnce(HANGING);
            const startedAt = Date.now();

            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_RESEND_WINDOW_MS - 1);

            // When the device is back online at the last moment and the re-sent deny gets no answer
            jest.mocked(getIsOffline).mockReturnValue(false);
            notifyNetworkChange?.();
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_REQUEST_TIMEOUT_MS);

            // Then the deny settles as lost while the cancelling flow still waits for it, so the flow never times out with the local decision kept
            const result = await resultPromise;
            expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
            expect(Date.now() - startedAt).toBeLessThan(CONST.MULTIFACTOR_AUTHENTICATION.CANCEL_TIMEOUT_MS);
            expect(await isLocalDecisionKept()).toBe(false);
        });
    });

    it('does not pause past the re-send window', async () => {
        // Given the deny hangs and the app is suspended past the re-send window just before the request timeout
        makeRequestMock.mockReturnValueOnce(HANGING);
        const settled = jest.fn();
        denyTransaction({transactionID: TRANSACTION_ID}).then(settled);
        await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_REQUEST_TIMEOUT_MS - 1);
        jest.setSystemTime(Date.now() + CONST.MULTIFACTOR_AUTHENTICATION.DENY_RESEND_WINDOW_MS);

        // When the request times out and less than the pause passes
        await jest.advanceTimersByTimeAsync(1);
        await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS - 1);

        // Then the deny has already settled as lost, without a re-send
        expect(settled).toHaveBeenCalledWith(expect.objectContaining({reason: REASON.LOCAL_ERRORS.NO_RESPONSE}));
        expect(makeRequestMock).toHaveBeenCalledTimes(1);
        expect(await isLocalDecisionKept()).toBe(false);
    });

    describe('when the request hangs', () => {
        it('keeps waiting for the answer until the request timeout', async () => {
            // Given the deny gets no answer yet
            makeRequestMock.mockReturnValueOnce(HANGING);
            const settled = jest.fn();
            denyTransaction({transactionID: TRANSACTION_ID}).then(settled);

            // When almost the whole request timeout passes
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_REQUEST_TIMEOUT_MS - 1);

            // Then the deny is still waiting and nothing was re-sent
            expect(settled).not.toHaveBeenCalled();
            expect(makeRequestMock).toHaveBeenCalledTimes(1);
        });

        it('re-sends a deny that hangs once its request times out', async () => {
            // Given the first deny hangs and the second one is answered
            makeRequestMock.mockReturnValueOnce(HANGING).mockResolvedValueOnce(DENIED);

            // When the request timeout and the pause before the re-send pass
            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_REQUEST_TIMEOUT_MS + RETRY_DELAY_MS);

            // Then the deny goes out again instead of waiting for the platform to give up on the first one
            const result = await resultPromise;
            expect(makeRequestMock).toHaveBeenCalledTimes(2);
            expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
            expect(await isLocalDecisionKept()).toBe(true);
        });

        it('gives up and forgets the local decision when the re-sent deny hangs too', async () => {
            // Given both denies hang
            makeRequestMock.mockReturnValueOnce(HANGING).mockReturnValueOnce(HANGING);

            // When both request timeouts and the pause between them pass
            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_REQUEST_TIMEOUT_MS * 2 + RETRY_DELAY_MS);

            // Then the flow sees a lost answer, and the Review can come back while the transaction is still pending
            const result = await resultPromise;
            expect(makeRequestMock).toHaveBeenCalledTimes(2);
            expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
            expect(await isLocalDecisionKept()).toBe(false);
        });

        it('forgets the local decision of a deny sent without waiting once its request times out', async () => {
            // Given a cleanup deny hangs
            makeRequestMock.mockReturnValueOnce(HANGING);

            // When the request timeout passes
            fireAndForgetDenyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.DENY_REQUEST_TIMEOUT_MS);

            // Then the Review can come back while the transaction is still pending
            expect(makeRequestMock).toHaveBeenCalledTimes(1);
            expect(await isLocalDecisionKept()).toBe(false);
        });
    });

    it('forgets the local decision when the re-sent deny is lost too', async () => {
        // Given both denies lose their answer
        makeRequestMock.mockResolvedValueOnce(LOST).mockResolvedValueOnce(LOST);

        // When the user denies and the pause before the re-send passes
        const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
        await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS);

        // Then the flow sees a lost answer, and the Review can come back while the transaction is still pending
        const result = await resultPromise;
        expect(makeRequestMock).toHaveBeenCalledTimes(2);
        expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
        expect(await isLocalDecisionKept()).toBe(false);
    });
});

describe('fireAndForgetDenyTransaction', () => {
    it('forgets the local decision when the deny is lost', async () => {
        // Given the deny's answer is lost
        makeRequestMock.mockResolvedValueOnce(LOST);

        // When the deny is sent without waiting for it
        fireAndForgetDenyTransaction({transactionID: TRANSACTION_ID});
        await waitForBatchedUpdates();

        // Then it goes out once, and the Review can come back while the transaction is still pending
        expect(makeRequestMock).toHaveBeenCalledTimes(1);
        expect(await isLocalDecisionKept()).toBe(false);
    });

    it.each([
        {description: 'the deny is answered', settle: () => makeRequestMock.mockResolvedValueOnce(DENIED)},
        {description: 'the deny fails with an unexpected error', settle: () => makeRequestMock.mockRejectedValueOnce(new Error('Unexpected'))},
    ])('keeps the local decision when $description', async ({settle}) => {
        // Given the deny settles without losing its answer
        settle();

        // When the deny is sent without waiting for it
        fireAndForgetDenyTransaction({transactionID: TRANSACTION_ID});
        await waitForBatchedUpdates();

        // Then this device keeps its decision, so the Review stays hidden
        expect(await isLocalDecisionKept()).toBe(true);
    });
});
