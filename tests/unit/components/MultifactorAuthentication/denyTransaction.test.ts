import {makeRequestWithSideEffects} from '@libs/API';
import {getIsOffline, subscribe} from '@libs/NetworkState';

import {denyTransaction, fireAndForgetDenyTransaction} from '@userActions/MultifactorAuthentication';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';
import waitForBatchedUpdates from 'tests/utils/waitForBatchedUpdates';

jest.mock('@libs/API');
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/NetworkState'),
    getIsOffline: jest.fn(() => false),
    subscribe: jest.fn(() => () => {}),
}));

const REASON = CONST.MULTIFACTOR_AUTHENTICATION.REASON;
const TRANSACTION_ID = 'txn-deny';
// A failed request resolves with an empty response instead of rejecting.
const LOST = undefined;
const DENIED = {jsonCode: 200, message: undefined};

const makeRequestMock = jest.mocked(makeRequestWithSideEffects);
const mergeSpy = jest.spyOn(Onyx, 'merge');

/** Whether the local "decided on this device" flag for the transaction was dropped. */
function wasLocalDecisionForgotten() {
    return mergeSpy.mock.calls.some(([key, value]) => key === ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS && JSON.stringify(value) === JSON.stringify({[TRANSACTION_ID]: null}));
}

describe('denyTransaction', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(getIsOffline).mockReturnValue(false);
    });

    it('sends the deny once when it gets an answer', async () => {
        makeRequestMock.mockResolvedValueOnce(DENIED);

        const result = await denyTransaction({transactionID: TRANSACTION_ID});

        expect(makeRequestMock).toHaveBeenCalledTimes(1);
        expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
    });

    it('does not re-send a deny the server answered with an error', async () => {
        makeRequestMock.mockResolvedValueOnce({jsonCode: CONST.HTTP_STATUS.INTERNAL_SERVER_ERROR, message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED});

        const result = await denyTransaction({transactionID: TRANSACTION_ID});

        expect(makeRequestMock).toHaveBeenCalledTimes(1);
        expect(result.reason).toBe(REASON.SERVER_ERRORS.UNRECOGNIZED);
    });

    it('re-sends a deny whose answer was lost and returns the second answer', async () => {
        // Given the first deny's answer is lost and the second one arrives
        makeRequestMock.mockResolvedValueOnce(LOST).mockResolvedValueOnce(DENIED);

        // When the user denies
        const result = await denyTransaction({transactionID: TRANSACTION_ID});

        // Then the deny goes out twice and the flow sees the answer, keeping the local decision
        expect(makeRequestMock).toHaveBeenCalledTimes(2);
        expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
        expect(wasLocalDecisionForgotten()).toBe(false);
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

        const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
        await waitForBatchedUpdates();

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

    describe('past the request timeout', () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it('gives up on the re-send once the request timeout passes', async () => {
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

            // When the request timeout passes without the network
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.REQUEST_TIMEOUT_MS);

            // Then the flow sees a lost answer, and the Review can come back while the transaction is still pending
            const result = await resultPromise;
            expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
            expect(wasLocalDecisionForgotten()).toBe(true);
            expect(unsubscribe).toHaveBeenCalledTimes(1);

            // And a later reconnect sends nothing
            jest.mocked(getIsOffline).mockReturnValue(false);
            notifyNetworkChange?.();
            await jest.advanceTimersByTimeAsync(0);
            expect(makeRequestMock).toHaveBeenCalledTimes(1);
        });

        it('still re-sends when the network is back just before the request timeout', async () => {
            // Given the device is offline when the deny's answer is lost
            let notifyNetworkChange: (() => void) | undefined;
            jest.mocked(subscribe).mockImplementationOnce((callback) => {
                notifyNetworkChange = callback;
                return () => {};
            });
            jest.mocked(getIsOffline).mockReturnValue(true);
            makeRequestMock.mockResolvedValueOnce(LOST).mockResolvedValueOnce(DENIED);

            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.REQUEST_TIMEOUT_MS - 1);

            // When the device is back online
            jest.mocked(getIsOffline).mockReturnValue(false);
            notifyNetworkChange?.();

            // Then the deny goes out again
            const result = await resultPromise;
            expect(makeRequestMock).toHaveBeenCalledTimes(2);
            expect(result.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED);
        });

        it('does not re-send when the network is the first to report back after the request timeout', async () => {
            // Given the device is offline when the deny's answer is lost
            let notifyNetworkChange: (() => void) | undefined;
            jest.mocked(subscribe).mockImplementationOnce((callback) => {
                notifyNetworkChange = callback;
                return () => {};
            });
            jest.mocked(getIsOffline).mockReturnValue(true);
            makeRequestMock.mockResolvedValueOnce(LOST);

            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(0);

            // When the app was suspended past the request timeout, so its timer hasn't run, and the device is back online
            jest.setSystemTime(Date.now() + CONST.MULTIFACTOR_AUTHENTICATION.REQUEST_TIMEOUT_MS);
            jest.mocked(getIsOffline).mockReturnValue(false);
            notifyNetworkChange?.();

            // Then nothing is re-sent
            const result = await resultPromise;
            expect(makeRequestMock).toHaveBeenCalledTimes(1);
            expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
            expect(wasLocalDecisionForgotten()).toBe(true);
        });

        it('does not re-send a deny whose answer was lost only after the request timeout', async () => {
            // Given the deny hangs online past the request timeout before its answer is lost
            let loseAnswer: (response: undefined) => void = () => {};
            makeRequestMock.mockReturnValueOnce(
                new Promise((resolve) => {
                    loseAnswer = resolve;
                }),
            );

            const resultPromise = denyTransaction({transactionID: TRANSACTION_ID});
            await jest.advanceTimersByTimeAsync(CONST.MULTIFACTOR_AUTHENTICATION.REQUEST_TIMEOUT_MS);
            loseAnswer(LOST);

            // Then nothing is re-sent, even though the device is online
            const result = await resultPromise;
            expect(makeRequestMock).toHaveBeenCalledTimes(1);
            expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
            expect(wasLocalDecisionForgotten()).toBe(true);
        });
    });

    it('forgets the local decision when the re-sent deny is lost too', async () => {
        // Given both denies lose their answer
        makeRequestMock.mockResolvedValueOnce(LOST).mockResolvedValueOnce(LOST);

        // When the user denies
        const result = await denyTransaction({transactionID: TRANSACTION_ID});

        // Then the flow sees a lost answer, and the Review can come back while the transaction is still pending
        expect(makeRequestMock).toHaveBeenCalledTimes(2);
        expect(result.reason).toBe(REASON.LOCAL_ERRORS.NO_RESPONSE);
        expect(wasLocalDecisionForgotten()).toBe(true);
    });
});

describe('fireAndForgetDenyTransaction', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('forgets the local decision when the deny is lost', async () => {
        makeRequestMock.mockResolvedValueOnce(LOST);

        fireAndForgetDenyTransaction({transactionID: TRANSACTION_ID});
        await waitForBatchedUpdates();

        expect(makeRequestMock).toHaveBeenCalledTimes(1);
        expect(wasLocalDecisionForgotten()).toBe(true);
    });

    it.each([
        {description: 'the deny is answered', settle: () => makeRequestMock.mockResolvedValueOnce(DENIED)},
        {description: 'the deny fails with an unexpected error', settle: () => makeRequestMock.mockRejectedValueOnce(new Error('Unexpected'))},
    ])('keeps the local decision when $description', async ({settle}) => {
        settle();

        fireAndForgetDenyTransaction({transactionID: TRANSACTION_ID});
        await waitForBatchedUpdates();

        expect(wasLocalDecisionForgotten()).toBe(false);
    });
});
