import {WRITE_COMMANDS} from '@libs/API/types';
import reconcileFailureDataWithServerErrors from '@libs/reconcileFailureDataWithServerErrors';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

describe('reconcileFailureDataWithServerErrors', () => {
    const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}101` as const;
    const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}202` as const;
    const actionID = '303';
    const clientErrorKey = '1';
    const serverErrorKey = '2';
    const serverReason = 'New expenses cannot be added to this report.';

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

    it('keeps the server state of every member settled across several updates of the same policy when a removal fails', () => {
        // Given failureData that would roll back three members, and a response that settles two of them in separate updates of the same policy
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}404` as const;
        const removedEmail = 'removed@example.com';
        const blockedEmail = 'blocked@example.com';
        const unknownEmail = 'unknown@example.com';
        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    employeeList: {
                        [removedEmail]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                        [blockedEmail]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                        [unknownEmail]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    },
                },
            },
        ];
        const responseOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
            {onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {employeeList: {[removedEmail]: null}}},
            {onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {employeeList: {[blockedEmail]: {errors: {[serverErrorKey]: serverReason}}}}},
        ];

        // When reconciling the failed removal
        const result = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.DELETE_MEMBERS_FROM_WORKSPACE, failureData, responseOnyxData);

        // Then only the member missing from both updates is rolled back, so the members in either update keep the server's state
        expect(result).toEqual([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {employeeList: {[unknownEmail]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}},
            },
        ]);
    });
});
