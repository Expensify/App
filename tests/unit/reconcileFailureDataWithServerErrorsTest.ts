import {WRITE_COMMANDS} from '@libs/API/types';
import {translate} from '@libs/Localize';
import reconcileFailureDataWithServerErrors from '@libs/reconcileFailureDataWithServerErrors';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

describe('reconcileFailureDataWithServerErrors', () => {
    const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}101` as const;
    const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}202` as const;
    const actionID = '303';
    const cardID = 404;
    const clientErrorKey = '1';
    const serverErrorKey = '2';
    const serverReason = 'New expenses cannot be added to this report.';
    const previousPossibleFraud = {fraudAlertReportID: 202};

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    function createFraudAlertFailureData(): Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.CARD_LIST>> {
        return [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        originalMessage: {resolution: null},
                        pendingAction: null,
                        errors: {[clientErrorKey]: 'Unexpected error clearing this alert.'},
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.CARD_LIST,
                value: {
                    [cardID]: {
                        nameValuePairs: {
                            possibleFraud: previousPossibleFraud,
                        },
                    },
                },
            },
        ];
    }

    it('returns failureData unchanged when response onyxData has no transaction or report action errors', () => {
        // Given failureData for an expense and response onyxData without transaction or action errors.
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[clientErrorKey]: 'Unexpected error creating this expense.'},
                    pendingFields: {amount: null},
                },
            },
        ];

        // When reconciling failureData against an empty response onyxData list.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.REQUEST_MONEY, failureData, []);

        // Then the original failureData reference is preserved.
        expect(result).toBe(failureData);
    });

    it('returns failureData unchanged for non-expense commands', () => {
        // Given a non-expense command whose response contains a report action error.
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[serverErrorKey]: serverReason},
                    },
                },
            },
        ];
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[clientErrorKey]: 'Client fallback error.'},
                    },
                },
            },
        ];

        // When reconciling failureData for a non-expense command.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.ADD_COMMENT, failureData, responseOnyxData);

        // Then failureData is returned untouched.
        expect(result).toBe(failureData);
    });

    it('drops redundant generic string errors while keeping non-error fields when server errors are present', () => {
        // Given server onyxData with rejection errors on both the transaction and report action.
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[serverErrorKey]: serverReason},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[serverErrorKey]: serverReason},
                    },
                },
            },
        ];
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[clientErrorKey]: 'Unexpected error creating this expense.'},
                    pendingFields: {amount: null},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[clientErrorKey]: 'Unexpected error creating this expense.'},
                    },
                },
            },
        ];

        // When reconciling client failureData against the server errors.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.REQUEST_MONEY, failureData, responseOnyxData);

        // Then generic error strings are omitted while pendingFields rollback stays intact.
        expect(result).toEqual([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    pendingFields: {amount: null},
                },
            },
        ]);
    });

    it('preserves ReceiptError retry metadata and attaches the server rejection message', () => {
        // Given a scan expense failure where the server wrote a rejection reason to onyxData.
        const receiptError = {
            error: CONST.IOU.RECEIPT_ERROR,
            source: 'file:///receipt.jpg',
            filename: 'receipt.jpg',
            action: CONST.IOU.ACTION_PARAMS.MONEY_REQUEST,
            retryParams: '{"transactionID":"101"}',
        };
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[serverErrorKey]: serverReason},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[serverErrorKey]: serverReason},
                    },
                },
            },
        ];
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[clientErrorKey]: receiptError},
                    pendingFields: {receipt: null},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[clientErrorKey]: receiptError},
                    },
                },
            },
        ];

        // When reconciling failureData against the server errors.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.TRACK_EXPENSE, failureData, responseOnyxData);

        // Then every ReceiptError keeps its retry fields and receives the server rejection message.
        expect(result).toEqual([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[clientErrorKey]: {...receiptError, message: serverReason}},
                    pendingFields: {receipt: null},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[clientErrorKey]: {...receiptError, message: serverReason}},
                    },
                },
            },
        ]);
    });

    it('shows the server reason on the edit report action when an edit is rejected', () => {
        // Given an edit the server rejected with a reason on the transaction, while the client rolls back with a generic error on the MODIFIED_EXPENSE action.
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[serverErrorKey]: 'This request cannot be edited'},
                },
            },
        ];
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errorFields: {merchant: {[clientErrorKey]: 'Unexpected error editing this expense.'}},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                        errors: {[clientErrorKey]: 'Unexpected error editing this expense.'},
                    },
                },
            },
        ];

        // When reconciling the failureData of a merchant edit.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_MERCHANT, failureData, responseOnyxData);

        // Then the edit action shows the server reason and the transaction rollback is untouched.
        expect(result).toEqual([
            failureData.at(0),
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                        errors: {[clientErrorKey]: 'This request cannot be edited'},
                    },
                },
            },
        ]);
    });

    it('keeps the generic edit error when the server sends no reason', () => {
        // Given an edit rejection the server does not recognize, so its onyxData carries no transaction error.
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {pendingAction: null},
            },
        ];
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[clientErrorKey]: 'Unexpected error editing this expense.'},
                    },
                },
            },
        ];

        // When reconciling the failureData of an edit.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.UPDATE_MONEY_REQUEST, failureData, responseOnyxData);

        // Then the generic error stays, because there is no server reason to show.
        expect(result).toBe(failureData);
    });

    it('drops the generic split error when the server rejects SplitBill with a reason on the split action', () => {
        // Given a split the server rejected with a reason on the split report action.
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[serverErrorKey]: 'Cannot split an expense with a closed account.'},
                    },
                },
            },
        ];
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[clientErrorKey]: 'Unexpected error creating this expense.'},
                    },
                },
            },
        ];

        // When reconciling the SplitBill failureData.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.SPLIT_BILL, failureData, responseOnyxData);

        // Then the generic error is dropped so only the server reason from onyxData shows on the action.
        expect(result).toEqual([]);
    });

    it('attaches the server reason to the StartSplitBill receipt error', () => {
        // Given a scan split the server rejected with a reason on the split report action.
        const receiptError = {
            error: CONST.IOU.RECEIPT_ERROR,
            source: 'file:///receipt.jpg',
            filename: 'receipt.jpg',
            action: CONST.IOU.ACTION_PARAMS.START_SPLIT_BILL,
            retryParams: '{"transactionID":"101"}',
        };
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[serverErrorKey]: 'Receipt is missing'},
                    },
                },
            },
        ];
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[clientErrorKey]: receiptError},
                    },
                },
            },
        ];

        // When reconciling the StartSplitBill failureData.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.START_SPLIT_BILL, failureData, responseOnyxData);

        // Then the receipt error keeps its retry fields and carries the server reason.
        expect(result).toEqual([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        errors: {[clientErrorKey]: {...receiptError, message: 'Receipt is missing'}},
                    },
                },
            },
        ]);
    });

    it.each([WRITE_COMMANDS.REPLACE_RECEIPT, WRITE_COMMANDS.COMPLETE_SPLIT_BILL, WRITE_COMMANDS.MERGE_DUPLICATES])('keeps the generic error for %s', (command) => {
        // Given a command whose server errors are internal or missing, even though a transaction error is in onyxData.
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[serverErrorKey]: '401 Unauthorized'},
                },
            },
        ];
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: transactionKey,
                value: {
                    errors: {[clientErrorKey]: 'Unexpected error.'},
                },
            },
        ];

        // When reconciling its failureData.
        const result = reconcileFailureDataWithServerErrors(command, failureData, responseOnyxData);

        // Then failureData is untouched, so the generic copy shows instead of internal text.
        expect(result).toBe(failureData);
    });

    it('shows the localized cooldown message when Auth pauses high-risk actions while clearing a fraud alert', () => {
        // Given a fraud alert clear attempt whose failureData rolls back the card and flags the alert, while Web-Expensify returns the Auth cooldown response without onyxData errors.
        const failureData = createFraudAlertFailureData();

        // When reconciling that failureData against a 403 response carrying the high-risk-actions cooldown message.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.RESOLVE_FRAUD_ALERT, failureData, [], '403 High risk actions are paused', CONST.JSON_CODE.FORBIDDEN);

        // Then the report action error becomes the localized cooldown guidance with a Concierge link, while the rollback and card restoration stay intact.
        const expectedMessage = translate(CONST.LOCALES.EN, 'cardPage.cardFraudAlert.cooldownErrorMessage');
        expect(expectedMessage).toContain('<concierge-link>');
        expect(result).toEqual([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {
                    [actionID]: {
                        originalMessage: {resolution: null},
                        pendingAction: null,
                        errors: {[clientErrorKey]: expectedMessage},
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.CARD_LIST,
                value: {
                    [cardID]: {
                        nameValuePairs: {
                            possibleFraud: previousPossibleFraud,
                        },
                    },
                },
            },
        ]);
    });

    it('keeps the generic fraud alert error when the 403 is not the high-risk cooldown', () => {
        // Given a fraud alert clear attempt rejected with a different 403 message.
        const failureData = createFraudAlertFailureData();

        // When reconciling that failureData against the other 403 response.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.RESOLVE_FRAUD_ALERT, failureData, [], '403 Forbidden', CONST.JSON_CODE.FORBIDDEN);

        // Then failureData is returned unchanged, so the user still sees the generic error.
        expect(result).toBe(failureData);
    });

    it('keeps the generic fraud alert error when the cooldown message arrives with a non-403 jsonCode', () => {
        // Given a fraud alert clear attempt whose response carries the cooldown message under an unrelated jsonCode.
        const failureData = createFraudAlertFailureData();

        // When reconciling that failureData against the non-403 response.
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.RESOLVE_FRAUD_ALERT, failureData, [], '403 High risk actions are paused', CONST.JSON_CODE.EXP_ERROR);

        // Then failureData is returned unchanged, because only Auth's 403 cooldown response should show the cooldown copy.
        expect(result).toBe(failureData);
    });
});
