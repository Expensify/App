import {
    fireAndForgetReportFraudulentTransaction,
    isTransactionStillPendingFraudReview,
    reportFraudulentTransaction,
    confirmRecognizedTransaction,
} from '@libs/actions/MultifactorAuthentication';
import {makeRequestWithSideEffects} from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import MARQETA_VALUES from '@libs/MultifactorAuthentication/shared/MarqetaValues';
import VALUES from '@libs/MultifactorAuthentication/shared/VALUES';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../../utils/createMock';

jest.mock('@libs/API');

const mockMakeRequestWithSideEffects = jest.mocked(makeRequestWithSideEffects);

const TRANSACTION_ID = '9990001';
const SIGNED_CHALLENGE = {
    rawId: 'rawId',
    type: 'public-key',
    response: {authenticatorData: 'authenticatorData', clientDataJSON: 'clientDataJSON', signature: 'signature'},
};

function getRequestParams() {
    return mockMakeRequestWithSideEffects.mock.calls.at(0)?.[1];
}

const CARD_ID = 777;
const CARDHOLDER_ACCOUNT_ID = 12345;

function buildCard(state: Card['state']): Card {
    return createMock<Card>({cardID: CARD_ID, accountID: CARDHOLDER_ACCOUNT_ID, fundID: '555', state, nameValuePairs: {}});
}

function getCardUpdate(dataKey: 'optimisticData' | 'failureData'): unknown {
    const update = mockMakeRequestWithSideEffects.mock.calls.at(0)?.[2]?.[dataKey]?.find((u) => u.key === ONYXKEYS.CARD_LIST);
    if (!update || !('value' in update) || typeof update.value !== 'object' || update.value === null) {
        return undefined;
    }
    return Object.entries(update.value)
        .find(([cardID]) => cardID === String(CARD_ID))
        ?.at(1);
}

function getCardStates(updates: Parameters<typeof Onyx.update>[0] | undefined): unknown[] {
    return (updates ?? [])
        .filter((update) => update.key === ONYXKEYS.CARD_LIST)
        .map((update) => {
            if (!('value' in update) || typeof update.value !== 'object' || update.value === null) {
                return undefined;
            }
            const card = Object.entries(update.value)
                .find(([cardID]) => cardID === String(CARD_ID))
                ?.at(1);
            return typeof card === 'object' && card !== null && 'state' in card ? card.state : undefined;
        });
}

function getLocallyProcessedTimestamp(): unknown {
    const update = mockMakeRequestWithSideEffects.mock.calls.at(0)?.[2]?.optimisticData?.find((u) => u.key === ONYXKEYS.LOCALLY_PROCESSED_FRAUD_TRANSACTION_REVIEWS);
    if (!update || !('value' in update) || typeof update.value !== 'object' || update.value === null || !(TRANSACTION_ID in update.value)) {
        return undefined;
    }
    return Object.entries(update.value)
        .find(([transactionID]) => transactionID === TRANSACTION_ID)
        ?.at(1);
}

describe('fraud review actions', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('confirmRecognizedTransaction', () => {
        it('sends the signed challenge and marks the review as answered on this device', async () => {
            // Given the backend accepts the feedback
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200});

            // When the cardholder confirms the transaction after authenticating
            const result = await confirmRecognizedTransaction({
                transactionID: TRANSACTION_ID,
                signedChallenge: SIGNED_CHALLENGE,
                authenticationMethod: MARQETA_VALUES.AUTHENTICATION_METHOD.BIOMETRIC_FACE,
            });

            // Then the request carries the recognized answer with the stringified challenge, so the backend can verify it
            expect(mockMakeRequestWithSideEffects.mock.calls.at(0)?.[0]).toBe(SIDE_EFFECT_REQUEST_COMMANDS.RECORD_FRAUD_FEEDBACK);
            expect(getRequestParams()).toEqual({
                transactionID: TRANSACTION_ID,
                transactionRecognized: true,
                signedChallenge: JSON.stringify(SIGNED_CHALLENGE),
                authenticationMethod: MARQETA_VALUES.AUTHENTICATION_METHOD.BIOMETRIC_FACE,
            });

            // Then the review is stored with a timestamp, so it can be shown again later if the answer never reached the server
            expect(typeof getLocallyProcessedTimestamp()).toBe('string');

            // Then a successful answer is not treated as a failure
            expect(result.httpStatusCode).toBe(200);
            expect(result.reason).toBeUndefined();
        });

        it('freezes an open card locally and restores it if the server rejects the report', async () => {
            // Given the backend accepts the feedback and the card is open
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200});

            // When the cardholder reports the transaction made with that card
            await reportFraudulentTransaction({transactionID: TRANSACTION_ID, card: buildCard(CONST.EXPENSIFY_CARD.STATE.OPEN)});

            // Then the card shows as frozen by the cardholder right away, matching what the server's freeze job writes
            expect(getCardUpdate('optimisticData')).toMatchObject({state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED, nameValuePairs: {frozen: {byAccountID: CARDHOLDER_ACCOUNT_ID}}});

            // Then a rejected report, after which the server queues no freeze, puts the card back as it was
            expect(getCardUpdate('failureData')).toEqual({state: CONST.EXPENSIFY_CARD.STATE.OPEN, nameValuePairs: {frozen: null}});
        });

        it('swaps the local termination for a freeze when the server only froze the card', async () => {
            // Given the flag said this report terminates the open card, but the server only freezes it
            const updateSpy = jest.spyOn(Onyx, 'update').mockResolvedValue();
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200, cardTerminated: false});

            // When the cardholder reports the transaction made with that card
            await reportFraudulentTransaction({transactionID: TRANSACTION_ID, card: buildCard(CONST.EXPENSIFY_CARD.STATE.OPEN), shouldTerminateCard: true});

            // Then the card goes back to open and is frozen instead, so the frozen screen matches the card page
            const cardStates = getCardStates(updateSpy.mock.calls.at(0)?.[0]);
            expect(cardStates).toEqual([CONST.EXPENSIFY_CARD.STATE.OPEN, CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED]);
        });

        it('swaps the local freeze for a termination when the server terminated the card', async () => {
            // Given the flag was missing, but the server terminates the card
            const updateSpy = jest.spyOn(Onyx, 'update').mockResolvedValue();
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200, cardTerminated: true});

            // When the cardholder reports the transaction made with that card
            await reportFraudulentTransaction({transactionID: TRANSACTION_ID, card: buildCard(CONST.EXPENSIFY_CARD.STATE.OPEN)});

            // Then the freeze is undone and the card is terminated locally, so the wallet drops it after the terminated screen
            const cardStates = getCardStates(updateSpy.mock.calls.at(0)?.[0]);
            expect(cardStates).toEqual([CONST.EXPENSIFY_CARD.STATE.OPEN, CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED]);
        });

        it('leaves the local card state alone when the server did what the flag said', async () => {
            // Given the flag and the server agree that the card gets terminated
            const updateSpy = jest.spyOn(Onyx, 'update').mockResolvedValue();
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200, cardTerminated: true});

            // When the cardholder reports the transaction made with that card
            await reportFraudulentTransaction({transactionID: TRANSACTION_ID, card: buildCard(CONST.EXPENSIFY_CARD.STATE.OPEN), shouldTerminateCard: true});

            // Then nothing is swapped, the optimistic termination already matches
            expect(updateSpy).not.toHaveBeenCalled();
        });

        it('does not freeze a card that is not open', async () => {
            // Given the card was already suspended, which the server's freeze job skips
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200});

            // When the cardholder reports the transaction made with that card
            await reportFraudulentTransaction({transactionID: TRANSACTION_ID, card: buildCard(CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED)});

            // Then the card is left alone so it doesn't look frozen when it won't be
            expect(getCardUpdate('optimisticData')).toBeUndefined();
            expect(getCardUpdate('failureData')).toBeUndefined();
        });

        it('terminates the card locally instead of freezing it and restores it if the server rejects the report', async () => {
            // Given the backend accepts the feedback and this report terminates the already frozen card
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200});

            // When the cardholder reports the transaction made with that card
            await reportFraudulentTransaction({transactionID: TRANSACTION_ID, card: buildCard(CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED), shouldTerminateCard: true});

            // Then the card drops out of the active cards right away, so the wallet doesn't list it after the terminated screen
            expect(getCardUpdate('optimisticData')).toEqual({state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED});

            // Then a rejected report puts the card back in its previous state
            expect(getCardUpdate('failureData')).toEqual({state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED});
        });

        it('maps an already reviewed response to the already reviewed outcome', async () => {
            // Given the transaction was already reviewed on another device
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 400, message: 'Transaction already reviewed'});

            // When the cardholder confirms the transaction
            const result = await confirmRecognizedTransaction({
                transactionID: TRANSACTION_ID,
                signedChallenge: SIGNED_CHALLENGE,
                authenticationMethod: MARQETA_VALUES.AUTHENTICATION_METHOD.BIOMETRIC_FACE,
            });

            // Then the screen can show the dedicated "already reviewed" outcome instead of a generic error
            expect(result.reason).toBe(VALUES.REASON.CLIENT_ERRORS.ALREADY_REVIEWED);
        });
    });

    describe('reportFraudulentTransaction', () => {
        it('reports the transaction as fraud without MFA and returns the fraud reported outcome', async () => {
            // Given the backend accepts the feedback
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200});

            // When the cardholder says they don't recognize the transaction
            const result = await reportFraudulentTransaction({transactionID: TRANSACTION_ID});

            // Then only the transaction and the answer are sent, since reporting fraud must not require authentication
            expect(getRequestParams()).toEqual({transactionID: TRANSACTION_ID, transactionRecognized: false});
            expect(typeof getLocallyProcessedTimestamp()).toBe('string');

            // Then success maps to a completed flow outcome, which the screen uses to show the frozen card result
            expect(result.reason).toBe(VALUES.REASON.FLOW_OUTCOMES.FRAUD_REPORTED);
        });

        it('reports whether the card was terminated instead of frozen', async () => {
            // Given the server terminates the card, because the cardholder already reported fraud on it recently
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200, cardTerminated: true});

            // When the cardholder reports another transaction as fraud
            const result = await reportFraudulentTransaction({transactionID: TRANSACTION_ID});

            // Then the screen can show the terminated card result instead of the frozen one
            expect(result.isCardTerminated).toBe(true);
        });

        it('treats a response without the terminated flag as a frozen card', async () => {
            // Given the server freezes the card and does not mention termination
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 200});

            // When the cardholder reports the transaction as fraud
            const result = await reportFraudulentTransaction({transactionID: TRANSACTION_ID});

            // Then the screen shows the frozen card result
            expect(result.isCardTerminated).toBe(false);
        });

        it('treats a failed request as a frozen card', async () => {
            // Given the request fails before the server answers
            mockMakeRequestWithSideEffects.mockRejectedValue(new Error('Network error'));

            // When the cardholder reports the transaction as fraud
            const result = await reportFraudulentTransaction({transactionID: TRANSACTION_ID});

            // Then nothing claims the card was terminated, since the server never said so
            expect(result.isCardTerminated).toBe(false);
        });

        it('maps an already reviewed response to the already reviewed outcome', async () => {
            // Given the transaction was already reviewed on another device
            mockMakeRequestWithSideEffects.mockResolvedValue({jsonCode: 400, message: 'Transaction already reviewed'});

            // When the cardholder reports the transaction as fraud
            const result = await reportFraudulentTransaction({transactionID: TRANSACTION_ID});

            // Then the screen can show the dedicated "already reviewed" outcome
            expect(result.reason).toBe(VALUES.REASON.CLIENT_ERRORS.ALREADY_REVIEWED);
        });
    });

    describe('fireAndForgetReportFraudulentTransaction', () => {
        it('reports the transaction as fraud and marks the review as answered', () => {
            // Given the request would never resolve, as when the cardholder leaves the screen right away
            mockMakeRequestWithSideEffects.mockReturnValue(new Promise(() => {}));

            // When the cardholder backs out of the review
            fireAndForgetReportFraudulentTransaction({transactionID: TRANSACTION_ID});

            // Then the not recognized answer is still sent and the device won't prompt for this review again right away
            expect(getRequestParams()).toEqual({transactionID: TRANSACTION_ID, transactionRecognized: false});
            expect(typeof getLocallyProcessedTimestamp()).toBe('string');
        });

        it('handles a failed request instead of leaving it unhandled', async () => {
            // Given the request fails, e.g. because of a network error after the cardholder left the screen
            mockMakeRequestWithSideEffects.mockRejectedValue(new Error('Network request failed'));
            const logSpy = jest.spyOn(Log, 'hmmm');

            // When the cardholder backs out of the review
            fireAndForgetReportFraudulentTransaction({transactionID: TRANSACTION_ID});
            await new Promise((resolve) => {
                setTimeout(resolve, 0);
            });

            // Then the failure is caught and logged, since nobody waits for this request to report it
            expect(logSpy).toHaveBeenCalledWith('[MFA] Failed to report fraudulent transaction', expect.anything());
        });
    });

    describe('isTransactionStillPendingFraudReview', () => {
        it('is true only when the server still lists the transaction', async () => {
            // Given the server lists a different transaction as pending
            mockMakeRequestWithSideEffects.mockResolvedValue({
                jsonCode: 200,
                transactionsPendingFraudReview: {other: {transactionID: 'other', created: '2026-10-22 10:00:00', lastFourPAN: '1234', cardID: 1}},
            });

            // When we check whether our transaction still needs a review
            const isPending = await isTransactionStillPendingFraudReview(TRANSACTION_ID);

            // Then it is not pending, so the review screen isn't forced on the user
            expect(mockMakeRequestWithSideEffects.mock.calls.at(0)?.[0]).toBe(SIDE_EFFECT_REQUEST_COMMANDS.GET_TRANSACTIONS_PENDING_FRAUD_REVIEW);
            expect(isPending).toBe(false);
        });
    });
});
