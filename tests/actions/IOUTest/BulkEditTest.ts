import {
    clearBulkEditDraftTransaction,
    initBulkEditDraftTransaction,
    updateBulkEditDraftTransaction,
    updateMultipleDraftMoneyRequests,
    updateMultipleMoneyRequests,
} from '@libs/actions/IOU/BulkEdit';
import * as TransactionUtils from '@libs/TransactionUtils/getUpdatedTransaction';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import * as API from '@src/libs/API';
import {WRITE_COMMANDS} from '@src/libs/API/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyTagLists, Report, ReportActions} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {getCurrencyDecimalsLocal, getCurrencySymbolLocal, getRequiredOnyxUpdates, getRequiredWriteCall, translateLocal} from '../../utils/TestHelper';
import {isObject, parseJSONRecord} from '../../utils/typeGuards';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@expensify/react-native-hybrid-app', () => ({isHybridApp: () => false}));

const RORY_ACCOUNT_ID = 3;

function isPartialReport(value: unknown): value is Partial<Report> {
    return isObject(value) && !Array.isArray(value);
}

function getBulkEditUpdates(writeSpy: jest.SpiedFunction<typeof API.write>, callIndex = 0): Record<string, unknown> {
    const [, parameters] = getRequiredWriteCall(writeSpy.mock.calls, callIndex);
    return parseJSONRecord(parameters.updates, 'bulk-edit updates');
}

function getOptimisticReportNamesFromWriteSpy(writeSpy: jest.SpiedFunction<typeof API.write>, reportID: string): Array<string | undefined> {
    const targetKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}`;
    return writeSpy.mock.calls.flatMap((_, callIndex) => {
        const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, callIndex);
        return getRequiredOnyxUpdates(onyxData, 'optimisticData').flatMap((update) => {
            if (!isObject(update) || update.key !== targetKey) {
                return [];
            }
            return [isPartialReport(update.value) ? update.value.reportName : undefined];
        });
    });
}

type OptimisticExpenseMessage = {
    actionsKey: string;
    actionID: string;
    created: unknown;
    originalMessage: Record<PropertyKey, unknown>;
};

/** Collects the optimistic MODIFIED_EXPENSE messages (merchant or attendees) a write call puts into any report actions key. */
function getOptimisticExpenseMessages(writeSpy: jest.SpiedFunction<typeof API.write>, callIndex: number): OptimisticExpenseMessage[] {
    const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, callIndex);
    return getRequiredOnyxUpdates(onyxData, 'optimisticData').flatMap((update) => {
        if (!isObject(update) || typeof update.key !== 'string' || !update.key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS) || !isObject(update.value)) {
            return [];
        }
        const actionsKey = update.key;
        return Object.entries(update.value).flatMap(([actionID, action]) => {
            if (!isObject(action) || !isObject(action.originalMessage)) {
                return [];
            }
            const originalMessage = action.originalMessage;
            return 'merchant' in originalMessage || 'newAttendees' in originalMessage ? [{actionsKey, actionID, created: action.created, originalMessage}] : [];
        });
    });
}

describe('actions/IOU/BulkEdit', () => {
    describe('updateMultipleMoneyRequests', () => {
        const attendee = {avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'};

        it.each([
            {
                name: 'sends zero when confirming a failed-scan placeholder',
                transactionOverrides: {
                    amount: 0,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    receipt: {source: 'failed.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
                    isAmountSet: false,
                },
                changes: {amount: 0},
                expectedUpdates: {amount: 0},
            },
            {
                name: 'sends only the merchant when the attendees have equal contents',
                transactionOverrides: {comment: {attendees: [attendee]}},
                changes: {merchant: 'New merchant', attendees: [{...attendee}]},
                expectedUpdates: {merchant: 'New merchant'},
            },
            {
                name: 'recalculates tax when the tax code changes and the amount stays the same',
                transactionOverrides: {taxCode: 'id_TAX_EXEMPT', taxValue: '0%', taxAmount: 0},
                changes: {taxCode: 'id_TAX_RATE_1', amount: 1000},
                // Extracting 5% inclusive tax from $10.00 gives $0.48 after rounding.
                expectedUpdates: {taxCode: 'id_TAX_RATE_1', taxValue: '5%', taxAmount: 48},
            },
        ])('$name', ({transactionOverrides, changes, expectedUpdates}) => {
            // Given an editable expense whose current values determine which proposed edits need to be sent
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                isAttendeeTrackingEnabled: true,
                taxRates: CONST.DEFAULT_TAX,
            };
            const report: Report = {...createRandomReport(2, undefined), type: CONST.REPORT.TYPE.EXPENSE, policyID: policy.id};
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: report.reportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                modifiedMerchant: '',
                merchant: 'Original merchant',
                ...transactionOverrides,
            };
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert exactly one command and its incremental payload.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When a bulk edit includes a value that could be mistaken for an ordinary no-op or a changed field
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transaction.transactionID],
                changes,
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report},
                transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction},
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Then unchanged fields cannot trigger extra writes, while failed-scan confirmations and recalculated tax still reach the server
            expect(writeSpy).toHaveBeenCalledTimes(1);
            expect(writeSpy.mock.calls.at(0)?.[0]).toBe(WRITE_COMMANDS.UPDATE_MONEY_REQUEST);
            expect(getBulkEditUpdates(writeSpy)).toEqual(expectedUpdates);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('sends each expense its own changes, including a cleared description', () => {
            // Given two expenses on one expense report, the way table edit mode saves rows that changed different fields
            const policy: Policy = createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE);
            const report: Report = {...createRandomReport(2, undefined), type: CONST.REPORT.TYPE.EXPENSE, policyID: policy.id};
            const firstTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'first',
                reportID: report.reportID,
                merchant: 'Old merchant',
                modifiedMerchant: '',
                comment: {comment: 'Old description'},
            };
            const secondTransaction: Transaction = {...createRandomTransaction(2), transactionID: 'second', reportID: report.reportID, comment: {comment: 'Old description'}};
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert one command per expense and its payload.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the first row changed its merchant and the second row cleared its description
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                changesByTransactionID: {
                    [firstTransaction.transactionID]: {merchant: 'New merchant'},
                    [secondTransaction.transactionID]: {comment: ''},
                },
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report},
                transactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction.transactionID}`]: firstTransaction,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`]: secondTransaction,
                },
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Then each expense gets one write with only its own field, and the emptied description is sent so it clears
            expect(writeSpy).toHaveBeenCalledTimes(2);
            expect(getRequiredWriteCall(writeSpy.mock.calls, 0)[1].transactionID).toBe(firstTransaction.transactionID);
            expect(getBulkEditUpdates(writeSpy, 0)).toEqual({merchant: 'New merchant'});
            expect(getRequiredWriteCall(writeSpy.mock.calls, 1)[1].transactionID).toBe(secondTransaction.transactionID);
            expect(getBulkEditUpdates(writeSpy, 1)).toEqual({comment: ''});

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('applies expense report sign to amount updates', () => {
            // Given a caller translator that must reach the optimistic transaction helper
            const translate = jest.fn(() => 'Bulk translation');
            const updateTransactionSpy = jest.spyOn(TransactionUtils, 'getUpdatedTransaction');
            const transactionID = 'transaction-1';
            const transactionThreadReportID = 'thread-1';
            const iouReportID = 'iou-1';
            const policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

            const transactionThread: Report = {
                ...createRandomReport(1, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            const buildOptimisticSpy = jest.spyOn(require('@libs/ReportUtils'), 'buildOptimisticModifiedExpenseReportAction');

            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to inspect the request without sending it.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: 1000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const updates = getBulkEditUpdates(writeSpy);
            // Then the bulk edit preserves the injected translator as well as the expense sign
            expect(updateTransactionSpy).toHaveBeenCalledWith(expect.objectContaining({translate}));
            expect(updates.amount).toBe(1000);
            expect(buildOptimisticSpy).toHaveBeenCalledWith(
                transactionThread,
                transaction,
                expect.objectContaining({amount: 1000, currency: CONST.CURRENCY.USD}),
                true,
                policy,
                undefined,
                expect.anything(),
            );

            writeSpy.mockRestore();
            buildOptimisticSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            updateTransactionSpy.mockRestore();
        });

        it('skips updates when bulk edit value matches the current transaction field', () => {
            const transactionID = 'transaction-1';
            const transactionThreadReportID = 'thread-1';
            const iouReportID = 'iou-1';
            const policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

            const transactionThread: Report = {
                ...createRandomReport(1, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: 1000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            expect(writeSpy).not.toHaveBeenCalled();

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('updates report totals across multiple transactions in the same report', () => {
            const firstTransactionID = 'transaction-4';
            const secondTransactionID = 'transaction-5';
            const iouReportID = 'iou-4';
            const policy = createRandomPolicy(4, CONST.POLICY.TYPE.TEAM);

            const iouReport: Report = {
                ...createRandomReport(4, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                total: -2600,
                currency: CONST.CURRENCY.USD,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransactionID}`]: {
                    ...createRandomTransaction(4),
                    transactionID: firstTransactionID,
                    reportID: iouReportID,
                    amount: -1300,
                    currency: CONST.CURRENCY.USD,
                },
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransactionID}`]: {
                    ...createRandomTransaction(5),
                    transactionID: secondTransactionID,
                    reportID: iouReportID,
                    amount: -1300,
                    currency: CONST.CURRENCY.USD,
                },
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [firstTransactionID, secondTransactionID],
                changes: {amount: 1000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const getOptimisticTotal = (callIndex: number) => {
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, callIndex);
                const reportUpdate = getRequiredOnyxUpdates(onyxData, 'optimisticData').find((update) => isObject(update) && update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`);
                return isObject(reportUpdate) && isPartialReport(reportUpdate.value) ? reportUpdate.value.total : undefined;
            };

            expect(getOptimisticTotal(0)).toBe(-2300);
            expect(getOptimisticTotal(1)).toBe(-2000);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('supports negative amount updates for expense reports', () => {
            const transactionID = 'transaction-3';
            const transactionThreadReportID = 'thread-3';
            const iouReportID = 'iou-3';
            const policy = createRandomPolicy(3, CONST.POLICY.TYPE.TEAM);

            const transactionThread: Report = {
                ...createRandomReport(3, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(4, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                // Expense reports store amounts with the opposite sign of what the UI displays.
                amount: -1000,
                currency: CONST.CURRENCY.USD,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            const buildOptimisticSpy = jest.spyOn(require('@libs/ReportUtils'), 'buildOptimisticModifiedExpenseReportAction');
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: -1000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.amount).toBe(-1000);
            expect(buildOptimisticSpy).toHaveBeenCalledWith(
                transactionThread,
                transaction,
                expect.objectContaining({amount: -1000, currency: CONST.CURRENCY.USD}),
                true,
                policy,
                undefined,
                expect.anything(),
            );

            writeSpy.mockRestore();
            buildOptimisticSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('sends billable and reimbursable updates for bulk edit', () => {
            const transactionID = 'transaction-7';
            const transactionThreadReportID = 'thread-7';
            const iouReportID = 'iou-7';
            const policy = createRandomPolicy(7, CONST.POLICY.TYPE.TEAM);

            const transactionThread: Report = {
                ...createRandomReport(7, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(8, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(7),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: 1000,
                billable: false,
                reimbursable: true,
                currency: CONST.CURRENCY.USD,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {billable: true, reimbursable: false},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.billable).toBe(true);
            expect(updates.reimbursable).toBe(false);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('keeps invoice amount updates positive', () => {
            const transactionID = 'transaction-2';
            const transactionThreadReportID = 'thread-2';
            const iouReportID = 'iou-2';
            const policy = createRandomPolicy(2, CONST.POLICY.TYPE.TEAM);

            const transactionThread: Report = {
                ...createRandomReport(3, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(4, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.INVOICE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(2),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            const buildOptimisticSpy = jest.spyOn(require('@libs/ReportUtils'), 'buildOptimisticModifiedExpenseReportAction');
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: 1000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.amount).toBe(1000);
            expect(buildOptimisticSpy).toHaveBeenCalledWith(
                transactionThread,
                transaction,
                expect.objectContaining({amount: 1000, currency: CONST.CURRENCY.USD}),
                false,
                policy,
                undefined,
                expect.anything(),
            );

            writeSpy.mockRestore();
            buildOptimisticSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('saves changes for unreported (track) expenses without a reportAction', () => {
            const transactionID = 'transaction-unreported';
            const transactionThreadReportID = 'thread-unreported';
            const policy = createRandomPolicy(10, CONST.POLICY.TYPE.TEAM);

            const transactionThread: Report = {
                ...createRandomReport(10, undefined),
                reportID: transactionThreadReportID,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(10),
                transactionID,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                transactionThreadReportID,
                amount: 500,
                currency: CONST.CURRENCY.USD,
                merchant: 'Old merchant',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // No canEditFieldOfMoneyRequest mock — unreported expenses must bypass that check
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'New merchant'},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            expect(writeSpy).toHaveBeenCalled();
            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.merchant).toBe('New merchant');

            writeSpy.mockRestore();
        });

        it('saves changes for a reported expense with no IOU action on a report the current user submitted', async () => {
            // Given an expense with no IOU action anywhere, on an open expense report the current user submitted, in a workspace where they aren't an admin
            const transactionID = 'transaction-actionless';
            const expenseReportID = 'expense-actionless';
            const policy: Policy = {...createRandomPolicy(11, CONST.POLICY.TYPE.TEAM), role: CONST.POLICY.ROLE.USER};
            const expenseReport: Report = {
                ...createRandomReport(11, undefined),
                reportID: expenseReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: 999,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`]: expenseReport,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(11),
                transactionID,
                reportID: expenseReportID,
                transactionThreadReportID: undefined,
                amount: -500,
                currency: CONST.CURRENCY.USD,
                merchant: 'Old merchant',
                managedCard: false,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            // canEditFieldOfMoneyRequest is not mocked, so this goes through the same per-field permission check as the real save
            await Onyx.set(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await waitForBatchedUpdates();

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // Clean up in `finally` so a failed assertion doesn't leave the session, report and policy in Onyx for the next test
            try {
                // When the merchant is bulk edited
                updateMultipleMoneyRequests({
                    translate: translateLocal,
                    isVendorMatchingBetaEnabled: false,
                    personalDetailsList: undefined,
                    transactionIDs: [transactionID],
                    changes: {merchant: 'New merchant'},
                    policy,
                    reports,
                    transactions,
                    reportActions: {},
                    policyCategories: undefined,
                    policyTags: {},
                    violations: undefined,
                    hash: undefined,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    rules: undefined,
                });

                // Then UpdateMoneyRequest is sent with the new merchant, so Edit multiple doesn't silently save nothing for this expense
                expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_MONEY_REQUEST, expect.objectContaining({transactionID}), expect.anything());
                expect(getBulkEditUpdates(writeSpy).merchant).toBe('New merchant');
            } finally {
                writeSpy.mockRestore();
                await Onyx.clear();
            }
        });

        it('does not add violations for unreported expenses during bulk edit', async () => {
            const transactionID = 'transaction-unreported-viol';
            const transactionThreadReportID = 'thread-unreported-viol';
            const policy = {...createRandomPolicy(10, CONST.POLICY.TYPE.TEAM), requiresCategory: true, requiresTag: true};

            const transactionThread: Report = {
                ...createRandomReport(10, undefined),
                reportID: transactionThreadReportID,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(10),
                transactionID,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                transactionThreadReportID,
                amount: 500,
                currency: CONST.CURRENCY.USD,
                category: undefined,
                tag: undefined,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, []);
            await waitForBatchedUpdates();

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: 1000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: {
                    [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`]: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        Food: {name: 'Food', enabled: true, 'GL Code': '', unencodedName: 'Food', externalID: '', areCommentsRequired: false, origin: ''},
                    },
                },
                policyTags: {
                    [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: {
                        Department: {
                            name: 'Department',
                            required: true,
                            orderWeight: 0,
                            tags: {
                                Engineering: {name: 'Engineering', enabled: true},
                            },
                        },
                    },
                },
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Unreported expenses should not get any violations (missingCategory, missingTag, etc.)
            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(updatedViolations ?? []).toHaveLength(0);
        });

        it('removes DUPLICATED_TRANSACTION violation optimistically when amount is changed', async () => {
            const transactionID = 'transaction-1';
            const transactionThreadReportID = 'thread-1';
            const iouReportID = 'iou-1';
            const policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const violations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.VIOLATION}],
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: 2000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            const violationNames = updatedViolations?.map((v) => v.name) ?? [];
            expect(violationNames).not.toContain(CONST.VIOLATIONS.DUPLICATED_TRANSACTION);

            canEditFieldSpy.mockRestore();
        });

        it('removes the edited expense from the duplicate violation of the expense it duplicated', async () => {
            // Given two expenses flagged as duplicates of each other, where only the first one is edited
            const transactionID = 'edited-duplicate';
            const duplicateTransactionID = 'other-duplicate';
            // The duplicate check reads this report from Onyx, so it must not be one an earlier test left there
            const iouReportID = 'duplicates-report';
            const policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: {...createRandomTransaction(1), transactionID, reportID: iouReportID, created: '2026-01-01'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicateTransactionID}`]: {
                    ...createRandomTransaction(2),
                    transactionID: duplicateTransactionID,
                    reportID: iouReportID,
                    created: '2026-01-01',
                },
            };
            const violations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`]: [
                    {name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.VIOLATION, data: {duplicates: [duplicateTransactionID]}},
                ],
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateTransactionID}`]: [
                    {name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.VIOLATION, data: {duplicates: [transactionID]}},
                ],
            };
            const duplicateViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateTransactionID}` as const;
            await Onyx.set(duplicateViolationsKey, violations[duplicateViolationsKey]);
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            try {
                // When the first expense's date changes, so the two no longer match
                updateMultipleMoneyRequests({
                    translate: translateLocal,
                    isVendorMatchingBetaEnabled: false,
                    personalDetailsList: undefined,
                    transactionIDs: [transactionID],
                    changes: {created: '2026-02-01'},
                    policy,
                    reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                    transactions,
                    reportActions: {},
                    policyCategories: undefined,
                    policyTags: {},
                    violations,
                    hash: undefined,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    rules: undefined,
                });

                await waitForBatchedUpdates();

                // Then the other expense loses its duplicate violation too, as the single-field date update does
                const duplicateViolations = await getOnyxValue(duplicateViolationsKey);
                expect(duplicateViolations?.map((violation) => violation.name) ?? []).not.toContain(CONST.VIOLATIONS.DUPLICATED_TRANSACTION);
            } finally {
                canEditFieldSpy.mockRestore();
                await Onyx.set(duplicateViolationsKey, null);
            }
        });

        it('removes CATEGORY_OUT_OF_POLICY violation optimistically when category is cleared', async () => {
            const transactionID = 'transaction-1';
            const transactionThreadReportID = 'thread-1';
            const iouReportID = 'iou-1';
            const policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                category: 'OldCategory',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const violations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`]: [{name: CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION}],
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {category: ''},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            const violationNames = updatedViolations?.map((v) => v.name) ?? [];
            expect(violationNames).not.toContain(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY);

            canEditFieldSpy.mockRestore();
        });

        it('sends an empty tag and removes TAG_OUT_OF_POLICY optimistically when a single-level tag is deleted', () => {
            // Given an expense whose only tag the workspace no longer allows, with tags turned off
            const transactionID = 'transaction-tag-delete-1';
            const iouReportID = 'iou-tag-delete-1';
            const policy = {...createRandomPolicy(81, CONST.POLICY.TYPE.TEAM), areTagsEnabled: false, requiresTag: false, hasMultipleTagLists: false};
            const iouReport: Report = {
                ...createRandomReport(81, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID: 'thread-tag-delete-1',
                tag: 'OldTag',
            };
            const policyTagList = {Tag: {name: 'Tag', orderWeight: 0, required: false, tags: {OldTag: {name: 'OldTag', enabled: false}}}};
            const violations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`]: [{name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION}],
            };
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the tag is deleted through the per-level changes, as the violation fixer and the tag row do
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {},
                bulkEditTagChanges: Object.fromEntries([[0, '']]),
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction},
                reportActions: {},
                policyCategories: undefined,
                policyTags: {[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: policyTagList},
                violations,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Then the empty tag reaches the server, and the violation it fixed is gone right away
            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.tag).toBe('');
            const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            const violationsUpdate = getRequiredOnyxUpdates(onyxData, 'optimisticData').find(
                (update) => isObject(update) && update.key === `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            );
            const optimisticViolations = isObject(violationsUpdate) && Array.isArray(violationsUpdate.value) ? violationsUpdate.value : [];
            expect(optimisticViolations).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY}));

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('clears category-out-of-policy violation when the new category is valid', async () => {
            const transactionID = 'transaction-1';
            const transactionThreadReportID = 'thread-1';
            const iouReportID = 'iou-1';
            const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), requiresCategory: true};

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                category: 'InvalidCategory',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const policyCategories = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                Food: {name: 'Food', enabled: true, 'GL Code': '', unencodedName: 'Food', externalID: '', areCommentsRequired: false, origin: ''},
            };

            const violations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`]: [{name: CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION}],
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {category: 'Food'},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: {
                    [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`]: policyCategories,
                },
                policyTags: {},
                violations,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            const violationNames = updatedViolations?.map((v) => v.name) ?? [];
            expect(violationNames).not.toContain(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY);

            canEditFieldSpy.mockRestore();
        });

        it('uses the transaction own policy for violation checks in cross-policy bulk edits', async () => {
            const transactionID = 'transaction-1';
            const transactionThreadReportID = 'thread-1';
            const bulkEditPolicyID = '1';
            const transactionPolicyID = '2';

            // bulkEditPolicy requires categories — would add missingCategory if used for the transaction
            const bulkEditPolicy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: bulkEditPolicyID, requiresCategory: true};
            // transactionPolicy does NOT require categories — correct policy for this transaction
            const transactionPolicy = {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), id: transactionPolicyID, requiresCategory: false};

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: 'iou-1',
                policyID: transactionPolicyID,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}iou-1`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: 'iou-1',
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                category: undefined,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, []);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'New Merchant'},
                policy: bulkEditPolicy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${transactionPolicyID}`]: transactionPolicy,
                },
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // transactionPolicy does not require categories, so no missingCategory violation should be added
            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            const violationNames = updatedViolations?.map((v) => v.name) ?? [];
            expect(violationNames).not.toContain(CONST.VIOLATIONS.MISSING_CATEGORY);

            canEditFieldSpy.mockRestore();
        });

        it('does not add false categoryOutOfPolicy violation in cross-policy bulk edit when category exists in transaction policy', async () => {
            const transactionID = 'transaction-cross-cat-1';
            const transactionThreadReportID = 'thread-cross-cat-1';
            const bulkEditPolicyID = 'bulk-policy';
            const transactionPolicyID = 'tx-policy';

            // bulkEditPolicy does NOT have "Engineering" category
            const bulkEditPolicy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: bulkEditPolicyID, requiresCategory: true};
            // transactionPolicy DOES have "Engineering" category — the transaction's category is valid here
            const txPolicy = {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), id: transactionPolicyID, requiresCategory: true};

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: 'iou-cross-cat-1',
                policyID: transactionPolicyID,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}iou-cross-cat-1`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: 'iou-cross-cat-1',
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                category: 'Engineering',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, []);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);

            // Pass categories for BOTH policies — "Engineering" only exists in the transaction's policy
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: 2000},
                policy: bulkEditPolicy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: {
                    [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${bulkEditPolicyID}`]: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        Marketing: {name: 'Marketing', enabled: true, 'GL Code': '', unencodedName: 'Marketing', externalID: '', areCommentsRequired: false, origin: ''},
                    },
                    [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${transactionPolicyID}`]: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        Engineering: {name: 'Engineering', enabled: true, 'GL Code': '', unencodedName: 'Engineering', externalID: '', areCommentsRequired: false, origin: ''},
                    },
                },
                policyTags: {},
                violations: undefined,
                hash: undefined,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${transactionPolicyID}`]: txPolicy,
                },
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // "Engineering" exists in the transaction's own policy, so no categoryOutOfPolicy violation
            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            const violationNames = updatedViolations?.map((v) => v.name) ?? [];
            expect(violationNames).not.toContain(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY);

            canEditFieldSpy.mockRestore();
        });

        it('adds categoryOutOfPolicy violation when category does not exist in transaction own policy', async () => {
            const transactionID = 'transaction-bad-cat-1';
            const transactionThreadReportID = 'thread-bad-cat-1';
            const policyID = 'cat-policy';

            const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: policyID, requiresCategory: true};

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: 'iou-bad-cat-1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}iou-bad-cat-1`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: 'iou-bad-cat-1',
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                category: 'NonExistentCategory',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, []);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: 2000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: {
                    [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`]: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        Food: {name: 'Food', enabled: true, 'GL Code': '', unencodedName: 'Food', externalID: '', areCommentsRequired: false, origin: ''},
                    },
                },
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // "NonExistentCategory" is not in the policy categories, so categoryOutOfPolicy should be added
            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            const violationNames = updatedViolations?.map((v) => v.name) ?? [];
            expect(violationNames).toContain(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY);

            canEditFieldSpy.mockRestore();
        });

        it('uses passed policyTags to detect tagOutOfPolicy violation during bulk edit', async () => {
            const transactionID = 'transaction-tag-1';
            const transactionThreadReportID = 'thread-tag-1';
            const iouReportID = 'iou-tag-1';
            const policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                requiresTag: true,
                areTagsEnabled: true,
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                tag: 'InvalidTag',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            // Policy tags that do NOT contain "InvalidTag" — only "ValidTag" is enabled
            const policyTagsForPolicy = {
                Department: {
                    name: 'Department',
                    required: true,
                    orderWeight: 0,
                    tags: {
                        ValidTag: {name: 'ValidTag', enabled: true},
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, []);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: 2000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {
                    [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: policyTagsForPolicy,
                },
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // "InvalidTag" is not in the policy tag list, so tagOutOfPolicy should be added
            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            const violationNames = updatedViolations?.map((v) => v.name) ?? [];
            expect(violationNames).toContain(CONST.VIOLATIONS.TAG_OUT_OF_POLICY);

            canEditFieldSpy.mockRestore();
        });

        it('merges a bulk parent-tag edit into each transaction, preserving their own untouched child levels (independent tags)', () => {
            const firstTransactionID = 'transaction-independent-1';
            const secondTransactionID = 'transaction-independent-2';
            const iouReportID = 'iou-independent-1';
            const policy = {
                ...createRandomPolicy(70, CONST.POLICY.TYPE.TEAM),
                areTagsEnabled: true,
                hasMultipleTagLists: true,
            };

            const iouReport: Report = {
                ...createRandomReport(70, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            // Both expenses share the parent (CostCenterA) but differ on the child levels.
            const firstTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: firstTransactionID,
                reportID: iouReportID,
                transactionThreadReportID: 'thread-independent-1',
                tag: 'CostCenterA:IndicationX:PhaseP',
            };
            const secondTransaction: Transaction = {
                ...createRandomTransaction(2),
                transactionID: secondTransactionID,
                reportID: iouReportID,
                transactionThreadReportID: 'thread-independent-2',
                tag: 'CostCenterA:IndicationY:PhaseQ',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransactionID}`]: firstTransaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransactionID}`]: secondTransaction,
            };

            // Independent multi-level tags: no parentTagsFilter on any tag.
            const policyTagList = {
                CostCenter: {
                    name: 'CostCenter',
                    orderWeight: 0,
                    required: false,
                    tags: {CostCenterA: {name: 'CostCenterA', enabled: true}, CostCenterB: {name: 'CostCenterB', enabled: true}},
                },
                Indication: {
                    name: 'Indication',
                    orderWeight: 1,
                    required: false,
                    tags: {IndicationX: {name: 'IndicationX', enabled: true}, IndicationY: {name: 'IndicationY', enabled: true}},
                },
                Phase: {name: 'Phase', orderWeight: 2, required: false, tags: {PhaseP: {name: 'PhaseP', enabled: true}, PhaseQ: {name: 'PhaseQ', enabled: true}}},
            };

            const tagLookupSpy = jest.spyOn(ViolationsUtils, 'getEnabledTagsByListName');
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [firstTransactionID, secondTransactionID],
                // The bulk-edit page pre-computes a common-prefix display string (parent only)...
                changes: {tag: 'CostCenterB'},
                // ...but apply time uses the resolved per-level edit intent (index 0 maps to CostCenterB) to
                // merge into each expense's own tag. Build the index-keyed map programmatically because
                // numeric-string object-literal keys trip the naming-convention lint rule.
                bulkEditTagChanges: Object.fromEntries([[0, 'CostCenterB']]),
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {
                    [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: policyTagList,
                },
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Each transaction keeps its OWN Indication/Phase. Only the shared parent level changed.
            expect(getBulkEditUpdates(writeSpy, 0).tag).toBe('CostCenterB:IndicationX:PhaseP');
            expect(getBulkEditUpdates(writeSpy, 1).tag).toBe('CostCenterB:IndicationY:PhaseQ');
            expect(tagLookupSpy).toHaveBeenCalledTimes(1);
            expect(tagLookupSpy).toHaveBeenCalledWith(policyTagList, false);

            tagLookupSpy.mockRestore();
            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('scans the tag list once per workspace when a tag is edited on several expenses', () => {
            // Given two expenses in each of two workspaces, because each workspace has its own tag list that can hold thousands of tags
            const scanCounts: Record<string, number> = {};
            const reports: Record<string, Report> = {};
            const transactions: Record<string, Transaction> = {};
            const allPolicies: Record<string, Policy> = {};
            const policyTags: Record<string, PolicyTagLists> = {};
            for (const index of [71, 72]) {
                const policy = {...createRandomPolicy(index, CONST.POLICY.TYPE.TEAM), areTagsEnabled: true, hasMultipleTagLists: true};
                const report: Report = {...createRandomReport(index, undefined), policyID: policy.id, type: CONST.REPORT.TYPE.EXPENSE};
                scanCounts[policy.id] = 0;
                allPolicies[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`] = policy;
                reports[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`] = report;
                policyTags[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`] = {
                    Region: {
                        name: 'Region',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            US: {
                                name: 'US',
                                enabled: true,
                                // Only the dependent tag scan reads this filter from every tag, so each read counts one scan
                                get parentTagsFilter() {
                                    scanCounts[policy.id]++;
                                    return undefined;
                                },
                            },
                            EU: {name: 'EU', enabled: true},
                        },
                    },
                    Department: {name: 'Department', orderWeight: 1, required: false, tags: {Sales: {name: 'Sales', enabled: true}}},
                };
                for (const suffix of ['1', '2']) {
                    const transactionID = `${index}${suffix}`;
                    transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = {
                        ...createRandomTransaction(Number(transactionID)),
                        transactionID,
                        reportID: report.reportID,
                        transactionThreadReportID: `thread-${transactionID}`,
                        tag: 'US:Sales',
                    };
                }
            }
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- the test spies on API.write to inspect the request sent for each expense
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the first tag level is edited on all of them at once
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: Object.values(transactions).map(({transactionID}) => transactionID),
                changes: {tag: 'EU'},
                bulkEditTagChanges: Object.fromEntries([[0, 'EU']]),
                policy: undefined,
                allPolicies,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags,
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Then every expense is updated but each workspace is scanned once, because the answer is the same for all its expenses
            expect(writeSpy).toHaveBeenCalledTimes(4);
            expect(getBulkEditUpdates(writeSpy, 0).tag).toBe('EU:Sales');
            expect(Object.values(scanCounts)).toEqual([1, 1]);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('never writes the tag from the flattened changes.tag when no per-level intent is recorded (single source of truth)', () => {
            const transactionID = 'transaction-flat-only-1';
            const iouReportID = 'iou-flat-only-1';
            const policy = {
                ...createRandomPolicy(71, CONST.POLICY.TYPE.TEAM),
                areTagsEnabled: true,
                hasMultipleTagLists: true,
            };

            const iouReport: Report = {
                ...createRandomReport(71, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID: 'thread-flat-only-1',
                tag: 'CostCenterA:IndicationX',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };
            const policyTagList = {
                CostCenter: {name: 'CostCenter', orderWeight: 0, required: false, tags: {CostCenterA: {name: 'CostCenterA', enabled: true}}},
                Indication: {name: 'Indication', orderWeight: 1, required: false, tags: {IndicationX: {name: 'IndicationX', enabled: true}}},
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                // Change the category so the request is sent. The tag must not be included.
                changes: {tag: 'CostCenterA', category: 'Food'},
                bulkEditTagChanges: undefined,
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {
                    [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: policyTagList,
                },
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const updates = getBulkEditUpdates(writeSpy);
            // The flattened changes.tag is display-only; without a per-level intent the tag must not be written.
            expect(updates.tag).toBeUndefined();
            expect(updates.category).toBe('Food');

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('preserves parent levels and re-resolves dependent child levels below the edited one when bulk-editing a middle level (dependent tags)', () => {
            const transactionID = 'transaction-dep-1';
            const iouReportID = 'iou-dep-1';
            const policy = {
                ...createRandomPolicy(71, CONST.POLICY.TYPE.TEAM),
                areTagsEnabled: true,
                hasMultipleTagLists: true,
            };

            const iouReport: Report = {
                ...createRandomReport(71, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID: 'thread-dep-1',
                tag: 'CostCenterA:IndicationX:PhaseP',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            // Dependent multi-level tags: child tags declare a parentTagsFilter. Phase has 2 enabled
            // tags overall, but only PhaseR is valid under IndicationZ, so the shared helper
            // auto-selects it once the stale PhaseP is cleared.
            const policyTagList = {
                CostCenter: {name: 'CostCenter', orderWeight: 0, required: false, tags: {CostCenterA: {name: 'CostCenterA', enabled: true}}},
                Indication: {
                    name: 'Indication',
                    orderWeight: 1,
                    required: false,
                    tags: {
                        IndicationX: {name: 'IndicationX', enabled: true, parentTagsFilter: 'CostCenterA'},
                        IndicationZ: {name: 'IndicationZ', enabled: true, parentTagsFilter: 'CostCenterA'},
                    },
                },
                Phase: {
                    name: 'Phase',
                    orderWeight: 2,
                    required: false,
                    tags: {PhaseP: {name: 'PhaseP', enabled: true, parentTagsFilter: 'IndicationX'}, PhaseR: {name: 'PhaseR', enabled: true, parentTagsFilter: 'IndicationZ'}},
                },
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {tag: 'CostCenterA:IndicationZ'},
                // Edit only the middle (Indication, index 1) level. Built programmatically because
                // numeric-string object-literal keys trip the naming-convention lint rule.
                bulkEditTagChanges: Object.fromEntries([[1, 'IndicationZ']]),
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {
                    [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: policyTagList,
                },
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Parent (CostCenter) is preserved. The edited Indication level is updated. The stale PhaseP is
            // dropped and re-resolved to PhaseR, the only Phase valid under IndicationZ.
            expect(getBulkEditUpdates(writeSpy, 0).tag).toBe('CostCenterA:IndicationZ:PhaseR');

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('clears only the deselected level on each transaction when the recorded tag intent is empty (independent tags)', () => {
            const firstTransactionID = 'transaction-deselect-1';
            const secondTransactionID = 'transaction-deselect-2';
            const iouReportID = 'iou-deselect-1';
            const policy = {
                ...createRandomPolicy(72, CONST.POLICY.TYPE.TEAM),
                areTagsEnabled: true,
                hasMultipleTagLists: true,
            };

            const iouReport: Report = {
                ...createRandomReport(72, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            // The two expenses differ on both levels, so a shared string could not express this edit.
            const firstTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: firstTransactionID,
                reportID: iouReportID,
                transactionThreadReportID: 'thread-deselect-1',
                tag: 'CostCenterA:IndicationX',
            };
            const secondTransaction: Transaction = {
                ...createRandomTransaction(2),
                transactionID: secondTransactionID,
                reportID: iouReportID,
                transactionThreadReportID: 'thread-deselect-2',
                tag: 'CostCenterB:IndicationY',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransactionID}`]: firstTransaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransactionID}`]: secondTransaction,
            };

            const policyTagList = {
                CostCenter: {
                    name: 'CostCenter',
                    orderWeight: 0,
                    required: false,
                    tags: {CostCenterA: {name: 'CostCenterA', enabled: true}, CostCenterB: {name: 'CostCenterB', enabled: true}},
                },
                Indication: {
                    name: 'Indication',
                    orderWeight: 1,
                    required: false,
                    tags: {IndicationX: {name: 'IndicationX', enabled: true}, IndicationY: {name: 'IndicationY', enabled: true}},
                },
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [firstTransactionID, secondTransactionID],
                // The picker resolved the tap as a deselect, so it recorded an empty value for the Indication
                // level. Built programmatically because numeric-string object-literal keys trip the
                // naming-convention lint rule.
                changes: {},
                bulkEditTagChanges: Object.fromEntries([[1, '']]),
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {
                    [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: policyTagList,
                },
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Each expense keeps its OWN CostCenter. Only the deselected Indication level is cleared.
            expect(getBulkEditUpdates(writeSpy, 0).tag).toBe('CostCenterA');
            expect(getBulkEditUpdates(writeSpy, 1).tag).toBe('CostCenterB');

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        describe('expenses holding a value from a removed tag list', () => {
            const firstTransactionID = 'transaction-stale-tag-1';
            const secondTransactionID = 'transaction-stale-tag-2';
            const iouReportID = 'iou-stale-tag-1';
            const policy = {
                ...createRandomPolicy(74, CONST.POLICY.TYPE.TEAM),
                areTagsEnabled: true,
                hasMultipleTagLists: true,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: {
                    ...createRandomReport(74, undefined),
                    reportID: iouReportID,
                    policyID: policy.id,
                    type: CONST.REPORT.TYPE.EXPENSE,
                },
            };

            // Both expenses were tagged while the policy had a third tag list, which has since been removed
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransactionID}`]: {
                    ...createRandomTransaction(1),
                    transactionID: firstTransactionID,
                    reportID: iouReportID,
                    transactionThreadReportID: 'thread-stale-tag-1',
                    tag: 'CostCenterA:IndicationX:RemovedA',
                },
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransactionID}`]: {
                    ...createRandomTransaction(2),
                    transactionID: secondTransactionID,
                    reportID: iouReportID,
                    transactionThreadReportID: 'thread-stale-tag-2',
                    tag: 'CostCenterB:IndicationY:RemovedB',
                },
            };
            const policyTagList = {
                CostCenter: {
                    name: 'CostCenter',
                    orderWeight: 0,
                    required: false,
                    tags: {CostCenterA: {name: 'CostCenterA', enabled: true}, CostCenterB: {name: 'CostCenterB', enabled: true}},
                },
                Indication: {
                    name: 'Indication',
                    orderWeight: 1,
                    required: false,
                    tags: {IndicationX: {name: 'IndicationX', enabled: true}, IndicationZ: {name: 'IndicationZ', enabled: true}},
                },
            };

            const runBulkTagEdit = (hasOnceLoaded: boolean) => {
                const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
                // eslint-disable-next-line rulesdir/no-multiple-api-calls
                const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

                updateMultipleMoneyRequests({
                    translate: translateLocal,
                    isVendorMatchingBetaEnabled: false,
                    personalDetailsList: undefined,
                    transactionIDs: [firstTransactionID, secondTransactionID],
                    changes: {},
                    // Built programmatically because numeric-string object-literal keys trip the naming-convention lint rule
                    bulkEditTagChanges: Object.fromEntries([[1, 'IndicationZ']]),
                    policy,
                    reports,
                    transactions,
                    reportActions: {},
                    policyCategories: undefined,
                    policyTags: {
                        [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: policyTagList,
                    },
                    policyTagsLoadingStates: {
                        [`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE}${policy.id}`]: {isLoading: false, hasOnceLoaded},
                    },
                    violations: undefined,
                    hash: undefined,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    rules: undefined,
                });

                const updatedTags = [getBulkEditUpdates(writeSpy, 0).tag, getBulkEditUpdates(writeSpy, 1).tag];
                writeSpy.mockRestore();
                canEditFieldSpy.mockRestore();
                return updatedTags;
            };

            it('drops the removed tag list value from every edited expense once the policy tags have loaded', () => {
                // Given the policy's tags have fully loaded, so its 2 tag lists are a reliable count
                // When the Indication level is bulk edited
                const updatedTags = runBulkTagEdit(true);

                // Then each expense keeps its own CostCenter and loses the stale third value, so "Tag no longer valid" can clear
                expect(updatedTags).toEqual(['CostCenterA:IndicationZ', 'CostCenterB:IndicationZ']);
            });

            it('keeps every value while the policy tags have not finished loading', () => {
                // Given the policy's tags have not finished loading, so the collection may be missing tag lists
                // When the Indication level is bulk edited
                const updatedTags = runBulkTagEdit(false);

                // Then no value is dropped, since truncating against a partial collection could discard valid tags
                expect(updatedTags).toEqual(['CostCenterA:IndicationZ:RemovedA', 'CostCenterB:IndicationZ:RemovedB']);
            });
        });

        it('clears the deselected level and its children when the recorded tag intent is empty (dependent tags)', () => {
            const transactionID = 'transaction-deselect-dep-1';
            const iouReportID = 'iou-deselect-dep-1';
            const policy = {
                ...createRandomPolicy(73, CONST.POLICY.TYPE.TEAM),
                areTagsEnabled: true,
                hasMultipleTagLists: true,
            };

            const iouReport: Report = {
                ...createRandomReport(73, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID: 'thread-deselect-dep-1',
                tag: 'CostCenterA:IndicationX:PhaseP',
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const policyTagList = {
                CostCenter: {name: 'CostCenter', orderWeight: 0, required: false, tags: {CostCenterA: {name: 'CostCenterA', enabled: true}}},
                Indication: {
                    name: 'Indication',
                    orderWeight: 1,
                    required: false,
                    tags: {
                        IndicationX: {name: 'IndicationX', enabled: true, parentTagsFilter: 'CostCenterA'},
                        IndicationZ: {name: 'IndicationZ', enabled: true, parentTagsFilter: 'CostCenterA'},
                    },
                },
                Phase: {
                    name: 'Phase',
                    orderWeight: 2,
                    required: false,
                    tags: {PhaseP: {name: 'PhaseP', enabled: true, parentTagsFilter: 'IndicationX'}, PhaseR: {name: 'PhaseR', enabled: true, parentTagsFilter: 'IndicationZ'}},
                },
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                // Deselecting the middle (Indication, index 1) level. Built programmatically because
                // numeric-string object-literal keys trip the naming-convention lint rule.
                changes: {},
                bulkEditTagChanges: Object.fromEntries([[1, '']]),
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {
                    [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: policyTagList,
                },
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // The parent is preserved. The deselected level and the now-invalid Phase below it are dropped.
            expect(getBulkEditUpdates(writeSpy, 0).tag).toBe('CostCenterA');

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('skips category, tag, tax, and billable changes for plain IOU transactions', async () => {
            const transactionID = 'transaction-iou-1';
            const transactionThreadReportID = 'thread-iou-1';
            const iouReportID = 'iou-report-1';
            const policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

            // IOU report — NOT an expense report (type is not EXPENSE)
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.IOU,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {category: 'Food', billable: true},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // category/billable changes must be silently dropped for IOUs —
            // no API call should be made since there are no valid updates
            expect(writeSpy).not.toHaveBeenCalled();

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('applies category to split children but skips amount, currency, and tax', () => {
            const transactionID = 'transaction-split-1';
            const transactionThreadReportID = 'thread-split-1';
            const iouReportID = 'iou-split-1';
            const policy = createRandomPolicy(50, CONST.POLICY.TYPE.TEAM);

            const transactionThread: Report = {
                ...createRandomReport(50, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(51, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const splitTransaction: Transaction = {
                ...createRandomTransaction(50),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                category: 'OldCategory',
                comment: {source: CONST.IOU.TYPE.SPLIT},
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: splitTransaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {category: 'Food', amount: 5000, currency: CONST.CURRENCY.EUR, taxCode: 'id_TAX_RATE_1'},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: 1,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            expect(writeSpy).toHaveBeenCalled();
            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.category).toBe('Food');
            expect(updates.amount).toBeUndefined();
            expect(updates.currency).toBeUndefined();
            expect(updates.taxCode).toBeUndefined();
            expect(updates.taxValue).toBeUndefined();
            expect(updates.taxAmount).toBeUndefined();

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('passes per-transaction policy to buildOptimisticModifiedExpenseReportAction in cross-policy bulk edit', () => {
            // Given: two different policies — the transaction belongs to transactionPolicy,
            // but the shared bulk-edit policy is a different workspace.
            const transactionID = 'transaction-report-action-policy-1';
            const transactionThreadReportID = 'thread-report-action-policy-1';
            const iouReportID = 'iou-report-action-policy-1';

            const transactionPolicy: Policy = {
                ...createRandomPolicy(10, CONST.POLICY.TYPE.TEAM),
            };

            const sharedBulkEditPolicy: Policy = {
                ...createRandomPolicy(20, CONST.POLICY.TYPE.TEAM),
            };

            const transactionThread: Report = {
                ...createRandomReport(1, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: transactionPolicy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: transactionPolicy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 1000,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                reimbursable: true,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const allPolicies = {
                [`${ONYXKEYS.COLLECTION.POLICY}${transactionPolicy.id}`]: transactionPolicy,
                [`${ONYXKEYS.COLLECTION.POLICY}${sharedBulkEditPolicy.id}`]: sharedBulkEditPolicy,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            const buildOptimisticSpy = jest.spyOn(require('@libs/ReportUtils'), 'buildOptimisticModifiedExpenseReportAction');
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When: bulk-editing reimbursable with the shared policy (different from transaction's policy)
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {reimbursable: false},
                policy: sharedBulkEditPolicy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                allPolicies,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Then: buildOptimisticModifiedExpenseReportAction should receive the transaction's own policy,
            // not the shared bulk-edit policy. This matters because getUpdatedMoneyRequestReportData
            // (called after) uses the same policy for maybeUpdateReportNameForFormulaTitle.
            expect(buildOptimisticSpy).toHaveBeenCalledWith(
                expect.anything(),
                expect.anything(),
                expect.anything(),
                expect.anything(),
                expect.objectContaining({id: transactionPolicy.id}),
                undefined,
                expect.anything(),
            );

            writeSpy.mockRestore();
            buildOptimisticSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it.each([
            {
                scenario: 'sends the picked rate with a new currency, even when the expense already has it',
                currency: CONST.CURRENCY.EUR,
                isTaxRatePicked: true,
                canEditTaxRate: true,
                shouldSendTaxRate: true,
            },
            {scenario: 'leaves out an unchanged rate when the currency stays the same', currency: CONST.CURRENCY.USD, isTaxRatePicked: true, canEditTaxRate: true, shouldSendTaxRate: false},
            {scenario: 'sends no rate with a new currency when no rate was picked', currency: CONST.CURRENCY.EUR, isTaxRatePicked: false, canEditTaxRate: true, shouldSendTaxRate: false},
            {
                scenario: 'sends no rate with a new currency when the rate cannot be edited',
                currency: CONST.CURRENCY.EUR,
                isTaxRatePicked: true,
                canEditTaxRate: false,
                shouldSendTaxRate: false,
            },
        ])('$scenario', ({currency, isTaxRatePicked, canEditTaxRate, shouldSendTaxRate}) => {
            // Given a USD expense that is already tax exempt, in a workspace whose new-currency default rate is another rate,
            // so the server would replace the exemption if a currency change reached it without a rate
            const transactionID = 'transaction-tax-with-currency';
            const iouReportID = 'iou-tax-with-currency';
            const taxCode = 'id_TAX_EXEMPT';
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                taxRates: {...CONST.DEFAULT_TAX, foreignTaxDefault: 'id_TAX_RATE_1'},
            };
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                taxCode,
                taxValue: '0%',
                taxAmount: 0,
            };
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockImplementation((...args: unknown[]) => {
                const [options] = args;
                return canEditTaxRate || !isObject(options) || options.fieldToEdit !== CONST.EDIT_REQUEST_FIELD.TAX_RATE;
            });
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert exactly one command and its incremental payload.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the expense is bulk edited with a currency and, in some cases, the exempt rate it already has
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'Updated merchant', currency, ...(isTaxRatePicked ? {taxCode} : {})},
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction},
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Then the whole picked rate, zero amount included, goes with the currency only when the currency changes and
            // the rate was picked and can be edited, so the server keeps it instead of applying its default
            const updates = getBulkEditUpdates(writeSpy);
            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            expect(updates.currency).toBe(currency === CONST.CURRENCY.USD ? undefined : currency);
            expect(updates.taxCode).toBe(shouldSendTaxRate ? taxCode : undefined);
            expect(updates.taxAmount).toBe(shouldSendTaxRate ? 0 : undefined);
            expect(updates.taxValue).toBe(shouldSendTaxRate ? '0%' : undefined);
        });

        it('rounds the tax amount to the new currency when a rate is picked with a currency change', () => {
            // Given a $1,000.00 expense at 5% tax, where USD keeps two decimals and JPY keeps none
            const transactionID = 'transaction-tax-new-currency-decimals';
            const iouReportID = 'iou-tax-new-currency-decimals';
            const taxCode = 'id_TAX_RATE_1';
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                taxRates: CONST.DEFAULT_TAX,
            };
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                amount: -100000,
                currency: CONST.CURRENCY.USD,
                taxCode,
                taxValue: '5%',
                taxAmount: 4762,
            };
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert exactly one command and its incremental payload.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the expense is bulk edited to JPY with the rate it already has
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {currency: 'JPY', taxCode},
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction},
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Then the tax amount is rounded to whole yen, because it is saved in the new currency
            const updates = getBulkEditUpdates(writeSpy);
            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            expect(updates.currency).toBe('JPY');
            expect(updates.taxAmount).toBe(4800);
        });

        it('recalculates taxAmount when bulk-editing only amount on a taxed expense', () => {
            const transactionID = 'transaction-tax-amount-only';
            const iouReportID = 'iou-tax-amount-only';
            const taxCode = 'id_TAX_RATE_1';
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                taxRates: CONST.DEFAULT_TAX,
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                taxCode,
                taxAmount: -48,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: -2000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.amount).toBe(-2000);
            expect(updates.taxAmount).toBe(95);

            // Optimistic transaction merge should store the flipped sign for expense reports.
            const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            const transactionOnyxUpdate = getRequiredOnyxUpdates(onyxData, 'optimisticData').find(
                (update) => isObject(update) && update.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            );
            const transactionOnyxValue = isObject(transactionOnyxUpdate) && isObject(transactionOnyxUpdate.value) ? transactionOnyxUpdate.value : undefined;
            expect(transactionOnyxValue?.taxAmount).toBe(-95);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('does not inject taxAmount when bulk-editing amount on a non-tax expense', () => {
            // A transaction that has no taxCode must not have a taxAmount clobbered to 0 just
            // because the user bulk-edited the amount — that would flip a non-tax expense into
            // a zero-tax expense offline.
            const transactionID = 'transaction-no-tax';
            const iouReportID = 'iou-no-tax';
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                taxRates: CONST.DEFAULT_TAX,
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                taxCode: '',
                taxAmount: undefined,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: -2000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.amount).toBe(-2000);
            expect(updates.taxAmount).toBeUndefined();

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('does not clobber taxAmount when the transaction taxCode is unknown to the policy', () => {
            // Cross-policy bulk edit / stale cache: the transaction has a taxCode that doesn't
            // exist in the resolved policy's taxRates. getTaxValue returns undefined and
            // calculateTaxAmount short-circuits to 0 — we must not write that 0 over a non-zero
            // existing taxAmount.
            const transactionID = 'transaction-unresolvable-tax';
            const iouReportID = 'iou-unresolvable-tax';
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                taxRates: CONST.DEFAULT_TAX,
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                taxCode: 'id_TAX_RATE_NOT_IN_POLICY',
                taxAmount: -48,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {amount: -2000},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const updates = getBulkEditUpdates(writeSpy);
            expect(updates.amount).toBe(-2000);
            // No taxAmount should be queued — we couldn't resolve a rate to recompute from.
            expect(updates.taxAmount).toBeUndefined();

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('creates an optimistic transaction thread when neither childReportID nor transactionThreadReportID exists', () => {
            const transactionID = 'transaction-no-thread';
            const iouReportID = 'iou-no-thread';
            const policy = createRandomPolicy(20, CONST.POLICY.TYPE.TEAM);

            const iouReport: Report = {
                ...createRandomReport(20, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            // Transaction has no transactionThreadReportID
            const transaction: Transaction = {
                ...createRandomTransaction(20),
                transactionID,
                reportID: iouReportID,
                amount: 500,
                currency: CONST.CURRENCY.USD,
            };
            delete transaction.transactionThreadReportID;
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'Coffee Shop'},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            expect(writeSpy).toHaveBeenCalled();
            const [, parameters, onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            const optimisticData = getRequiredOnyxUpdates(onyxData, 'optimisticData');

            // An optimistic thread report should be created via SET
            const optimisticReportSet = optimisticData.find(
                (entry) =>
                    isObject(entry) && String(entry.key).startsWith(ONYXKEYS.COLLECTION.REPORT) && entry.onyxMethod === 'set' && entry.key !== `${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`,
            );
            expect(optimisticReportSet).toBeDefined();
            if (!isObject(optimisticReportSet)) {
                throw new Error('Expected an optimistic thread report SET update');
            }
            const optimisticThreadReportID = String(optimisticReportSet.key).replace(ONYXKEYS.COLLECTION.REPORT, '');
            expect(onyxData.bulkEditActionContext).toMatchObject({
                actionID: parameters.reportActionID,
                threadReportID: optimisticThreadReportID,
                parentReportID: iouReportID,
                isOptimisticThread: true,
            });

            // The transaction optimistic data should link back to the new thread via transactionThreadReportID
            const transactionMerge = optimisticData.find((entry) => isObject(entry) && entry.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            const transactionMergeValue = isObject(transactionMerge) && isObject(transactionMerge.value) ? transactionMerge.value : undefined;
            expect(transactionMergeValue?.transactionThreadReportID).toBe(optimisticThreadReportID);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('prioritizes childReportID over transactionThreadReportID when resolving thread', () => {
            const transactionID = 'transaction-priority';
            const childReportID = 'thread-from-action';
            const transactionThreadID = 'thread-from-transaction';
            const iouReportID = 'iou-priority';
            const reportActionID = 'action-priority';
            const policy = createRandomPolicy(21, CONST.POLICY.TYPE.TEAM);

            const childThread: Report = {
                ...createRandomReport(21, undefined),
                reportID: childReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
                ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
            };
            const transactionThread: Report = {
                ...createRandomReport(22, undefined),
                reportID: transactionThreadID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(23, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`]: childThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            // Transaction has transactionThreadReportID pointing to one thread
            const transaction: Transaction = {
                ...createRandomTransaction(21),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID: transactionThreadID,
                amount: 500,
                currency: CONST.CURRENCY.USD,
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            // Report action has childReportID pointing to a different thread
            const reportActions = createMock<OnyxCollection<ReportActions>>({
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`]: {
                    [reportActionID]: {
                        reportActionID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        originalMessage: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            IOUTransactionID: transactionID,
                        },
                        childReportID,
                        created: '2026-01-01 00:00:00',
                    },
                },
            });

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'Priority Test'},
                policy,
                reports,
                transactions,
                reportActions,
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            expect(writeSpy).toHaveBeenCalled();
            const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            const optimisticData = getRequiredOnyxUpdates(onyxData, 'optimisticData');
            expect(onyxData.bulkEditActionContext).toMatchObject({threadReportID: childReportID, isOptimisticThread: true});

            // No optimistic thread report should be created — the existing thread from childReportID should be used
            const optimisticReportSet = optimisticData.find(
                (entry) =>
                    isObject(entry) && String(entry.key).startsWith(ONYXKEYS.COLLECTION.REPORT) && entry.onyxMethod === 'set' && entry.key !== `${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`,
            );
            expect(optimisticReportSet).toBeUndefined();

            // The MODIFIED_EXPENSE report action should be written to the childReportID thread, not the transactionThreadReportID thread
            const reportActionMerge = optimisticData.find((entry) => isObject(entry) && entry.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`);
            expect(reportActionMerge).toBeDefined();

            // No report action should be written to the transactionThreadReportID thread
            const wrongThreadReportAction = optimisticData.find((entry) => isObject(entry) && entry.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadID}`);
            expect(wrongThreadReportAction).toBeUndefined();

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('resolves each expense thread from its first IOU action when several expenses share a report', () => {
            // Given two expenses on one report, where the first expense has two IOU actions pointing at different threads
            const iouReportID = 'iou-shared';
            const policy = createRandomPolicy(31, CONST.POLICY.TYPE.TEAM);
            const iouReport: Report = {...createRandomReport(31, undefined), reportID: iouReportID, policyID: policy.id, type: CONST.REPORT.TYPE.EXPENSE};
            const buildThread = (reportID: string, index: number): Report => ({...createRandomReport(index, undefined), reportID, parentReportID: iouReportID, policyID: policy.id});
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
                [`${ONYXKEYS.COLLECTION.REPORT}thread-first`]: buildThread('thread-first', 32),
                [`${ONYXKEYS.COLLECTION.REPORT}thread-second`]: buildThread('thread-second', 33),
                [`${ONYXKEYS.COLLECTION.REPORT}thread-other`]: buildThread('thread-other', 34),
            };
            const buildTransaction = (transactionID: string, index: number): Transaction => ({
                ...createRandomTransaction(index),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID: undefined,
                amount: 500,
                currency: CONST.CURRENCY.USD,
            });
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}txn-shared-1`]: buildTransaction('txn-shared-1', 31),
                [`${ONYXKEYS.COLLECTION.TRANSACTION}txn-shared-2`]: buildTransaction('txn-shared-2', 32),
            };
            const buildIOUAction = (reportActionID: string, transactionID: string, childReportID: string) => ({
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: transactionID},
                childReportID,
                created: '2026-01-01 00:00:00',
            });
            const reportActions = createMock<OnyxCollection<ReportActions>>({
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`]: {
                    actionFirst: buildIOUAction('actionFirst', 'txn-shared-1', 'thread-first'),
                    actionSecond: buildIOUAction('actionSecond', 'txn-shared-1', 'thread-second'),
                    actionOther: buildIOUAction('actionOther', 'txn-shared-2', 'thread-other'),
                },
            });
            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When both expenses are edited in bulk
            updateMultipleMoneyRequests({
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: ['txn-shared-1', 'txn-shared-2'],
                changes: {merchant: 'Shared Report Test'},
                translate: translateLocal,
                policy,
                reports,
                transactions,
                reportActions,
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            // Then the first expense uses the thread of its first IOU action, like the single-transaction lookup, and the second uses its own thread
            const threadReportIDs = writeSpy.mock.calls.map((_, callIndex) => {
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, callIndex);
                return isObject(onyxData.bulkEditActionContext) ? onyxData.bulkEditActionContext.threadReportID : undefined;
            });
            expect(threadReportIDs).toEqual(['thread-first', 'thread-other']);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('compounds optimistic dates across iterations so trip auto-reporting title reflects all bulk-edited transactions', async () => {
            const iouReportID = 'iou-trip-bulk';
            const policyID = 'policy-trip-bulk';
            const txn1ID = 'txn-bulk-1';
            const txn2ID = 'txn-bulk-2';

            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                        name: 'Title',
                        type: CONST.REPORT_FIELD_TYPES.FORMULA,
                        defaultValue: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
                        deletable: false,
                        target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
                        values: [],
                        keys: [],
                        externalIDs: [],
                        disabledOptions: [],
                        orderWeight: 1,
                        isTax: false,
                    },
                },
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 0,
                currency: CONST.CURRENCY.USD,
            };

            const txn1: Transaction = {...createRandomTransaction(1), transactionID: txn1ID, reportID: iouReportID, created: '2025-01-10'};
            const txn2: Transaction = {...createRandomTransaction(2), transactionID: txn2ID, reportID: iouReportID, created: '2025-01-20'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
            // eslint-disable-next-line @typescript-eslint/naming-convention
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReportID}`, {expensify_text_title: policy.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${txn1ID}`, txn1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${txn2ID}`, txn2);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [txn1ID, txn2ID],
                changes: {created: '2025-01-15'},
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${txn1ID}`]: txn1,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${txn2ID}`]: txn2,
                },
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                personalDetailsList: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const iouReportNames = getOptimisticReportNamesFromWriteSpy(writeSpy, iouReportID);

            // Without cumulative tracking, iter 2 would see stale Onyx txn1 (Jan 10) → "Trip from Jan 10 to Jan 15".
            expect(iouReportNames.at(-1)).toBe('Trip from Jan 15 to Jan 15, 2025');

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            await Onyx.clear();
        });

        it('skips optimistic title recompute on currency edits so stale totals are not baked into the title', async () => {
            const iouReportID = 'iou-trip-currency';
            const policyID = 'policy-trip-currency';
            const txnID = 'txn-currency-1';
            const ORIGINAL_REPORT_NAME = 'Original BE-computed title';

            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                        name: 'Title',
                        type: CONST.REPORT_FIELD_TYPES.FORMULA,
                        defaultValue: 'Trip {report:total}',
                        deletable: false,
                        target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
                        values: [],
                        keys: [],
                        externalIDs: [],
                        disabledOptions: [],
                        orderWeight: 1,
                        isTax: false,
                    },
                },
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                reportName: ORIGINAL_REPORT_NAME,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                total: -10000,
                currency: CONST.CURRENCY.USD,
            };

            const txn: Transaction = {
                ...createRandomTransaction(1),
                transactionID: txnID,
                reportID: iouReportID,
                amount: -10000,
                currency: CONST.CURRENCY.USD,
                created: '2025-01-10',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
            // eslint-disable-next-line @typescript-eslint/naming-convention
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReportID}`, {expensify_text_title: policy.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [txnID],
                changes: {currency: CONST.CURRENCY.EUR},
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`]: txn},
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                personalDetailsList: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const iouReportNames = getOptimisticReportNamesFromWriteSpy(writeSpy, iouReportID);

            // Without the gate, the recompute would bake "Trip $100.00" (stale total) into the title.
            expect(iouReportNames.at(-1)).toBe(ORIGINAL_REPORT_NAME);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            await Onyx.clear();
        });

        it('carries indeterminate total across bulk iterations so a later same-currency edit does not bake in a stale total', async () => {
            const iouReportID = 'iou-trip-sticky-indeterminate';
            const policyID = 'policy-trip-sticky-indeterminate';
            const currencyTxnID = 'txn-currency-first';
            const amountTxnID = 'txn-amount-second';
            const ORIGINAL_REPORT_NAME = 'Original BE-computed title';

            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                        name: 'Title',
                        type: CONST.REPORT_FIELD_TYPES.FORMULA,
                        defaultValue: 'Trip {report:total}',
                        deletable: false,
                        target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
                        values: [],
                        keys: [],
                        externalIDs: [],
                        disabledOptions: [],
                        orderWeight: 1,
                        isTax: false,
                    },
                },
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                reportName: ORIGINAL_REPORT_NAME,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                total: -10000,
                currency: CONST.CURRENCY.USD,
            };

            const currencyTxn: Transaction = {
                ...createRandomTransaction(1),
                transactionID: currencyTxnID,
                reportID: iouReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                created: '2025-01-10',
            };

            const amountTxn: Transaction = {
                ...createRandomTransaction(2),
                transactionID: amountTxnID,
                reportID: iouReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                created: '2025-01-11',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
            // eslint-disable-next-line @typescript-eslint/naming-convention
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReportID}`, {expensify_text_title: policy.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${currencyTxnID}`, currencyTxn);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${amountTxnID}`, amountTxn);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // Iter 1 (currency) → indeterminate. Iter 2 (same-currency amount) must inherit the sticky flag.
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [currencyTxnID, amountTxnID],
                changes: {amount: 3000},
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${currencyTxnID}`]: {...currencyTxn, currency: CONST.CURRENCY.EUR},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${amountTxnID}`]: amountTxn,
                },
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                personalDetailsList: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const iouReportNames = getOptimisticReportNamesFromWriteSpy(writeSpy, iouReportID);

            // Every optimistic write must preserve the BE-stored title.
            for (const name of iouReportNames) {
                expect(name ?? ORIGINAL_REPORT_NAME).toBe(ORIGINAL_REPORT_NAME);
            }

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            await Onyx.clear();
        });

        it('includes caller-supplied (search snapshot) transactions in the formula recompute even when not in Onyx', async () => {
            const iouReportID = 'iou-trip-snapshot';
            const policyID = 'policy-trip-snapshot';
            const onyxTxnID = 'txn-onyx';
            const snapshotTxnID = 'txn-snapshot-only';

            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                        name: 'Title',
                        type: CONST.REPORT_FIELD_TYPES.FORMULA,
                        defaultValue: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
                        deletable: false,
                        target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
                        values: [],
                        keys: [],
                        externalIDs: [],
                        disabledOptions: [],
                        orderWeight: 1,
                        isTax: false,
                    },
                },
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 0,
                currency: CONST.CURRENCY.USD,
            };

            const onyxTxn: Transaction = {...createRandomTransaction(1), transactionID: onyxTxnID, reportID: iouReportID, created: '2025-01-10'};
            const snapshotTxn: Transaction = {...createRandomTransaction(2), transactionID: snapshotTxnID, reportID: iouReportID, created: '2025-01-05'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
            // eslint-disable-next-line @typescript-eslint/naming-convention
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReportID}`, {expensify_text_title: policy.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${onyxTxnID}`, onyxTxn);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // `transactions` carries both (mirrors mergedTransactions in SearchEditMultiplePage).
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [onyxTxnID],
                changes: {created: '2025-01-15'},
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${onyxTxnID}`]: onyxTxn,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${snapshotTxnID}`]: snapshotTxn,
                },
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                personalDetailsList: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const iouReportNames = getOptimisticReportNamesFromWriteSpy(writeSpy, iouReportID);

            // Without snapshot merging, snapshot-only Jan 05 would be invisible → start resolves to Jan 15.
            expect(iouReportNames.at(-1)).toBe('Trip from Jan 05 to Jan 15, 2025');

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            await Onyx.clear();
        });

        it('preserves manually renamed titles when reportNameValuePairs is not loaded', async () => {
            const iouReportID = 'iou-trip-manual';
            const policyID = 'policy-trip-manual';
            const txnID = 'txn-manual-1';
            const MANUAL_TITLE = 'My Custom Trip Name';

            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                        name: 'Title',
                        type: CONST.REPORT_FIELD_TYPES.FORMULA,
                        defaultValue: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
                        deletable: false,
                        target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
                        values: [],
                        keys: [],
                        externalIDs: [],
                        disabledOptions: [],
                        orderWeight: 1,
                        isTax: false,
                    },
                },
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                reportName: MANUAL_TITLE,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 0,
                currency: CONST.CURRENCY.USD,
            };

            const txn: Transaction = {...createRandomTransaction(1), transactionID: txnID, reportID: iouReportID, created: '2025-01-10'};

            // REPORT_NAME_VALUE_PAIRS intentionally not set — simulates the not-loaded state.
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [txnID],
                changes: {created: '2025-01-15'},
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`]: txn},
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                personalDetailsList: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const iouReportNames = getOptimisticReportNamesFromWriteSpy(writeSpy, iouReportID);

            // Manual rename with RNVP unloaded must NOT be overwritten.
            expect(iouReportNames.at(-1)).toBe(MANUAL_TITLE);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            await Onyx.clear();
        });

        it('discards optimistic recomputes that still contain unresolved formula tokens', async () => {
            const iouReportID = 'iou-unresolved-formula';
            const policyID = 'policy-unresolved-formula';
            const txnID = 'txn-unresolved-1';
            const BE_COMPUTED_TITLE = 'Total: €92.50';

            // Cross-currency formula → engine can't resolve → raw token would surface without the guard.
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                        name: 'Title',
                        type: CONST.REPORT_FIELD_TYPES.FORMULA,
                        defaultValue: 'Total: {report:total:EUR}',
                        deletable: false,
                        target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
                        values: [],
                        keys: [],
                        externalIDs: [],
                        disabledOptions: [],
                        orderWeight: 1,
                        isTax: false,
                    },
                },
            };

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: iouReportID,
                reportName: BE_COMPUTED_TITLE,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                total: -10000,
                currency: CONST.CURRENCY.USD,
            };

            const txn: Transaction = {...createRandomTransaction(1), transactionID: txnID, reportID: iouReportID, amount: -10000, currency: CONST.CURRENCY.USD};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
            // eslint-disable-next-line @typescript-eslint/naming-convention
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReportID}`, {expensify_text_title: policy.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`, txn);
            await waitForBatchedUpdates();

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // Merchant edit leaves totals untouched, so the gate lets the recompute through.
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [txnID],
                changes: {merchant: 'New Merchant'},
                policy,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport},
                transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${txnID}`]: txn},
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                personalDetailsList: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            const iouReportNames = getOptimisticReportNamesFromWriteSpy(writeSpy, iouReportID);

            // BE-computed title must survive — raw "Total: {report:total:EUR}" would be worse than staleness.
            expect(iouReportNames.at(-1)).toBe(BE_COMPUTED_TITLE);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
            await Onyx.clear();
        });

        it.each([undefined, ''])('writes guest attendees with email %p via UpdateMoneyRequestAttendees and updates the optimistic transaction', (email) => {
            // Given an expense whose bulk edit includes both a member and a same-name external guest
            const transactionID = 'transaction-attendees-1';
            const transactionThreadReportID = 'thread-attendees-1';
            const iouReportID = 'iou-attendees-1';
            const policy = {
                ...createRandomPolicy(100, CONST.POLICY.TYPE.CORPORATE),
                isAttendeeTrackingEnabled: true,
            };

            const transactionThread: Report = {
                ...createRandomReport(100, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(101, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(100),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                comment: {
                    attendees: [{avatarUrl: '', displayName: 'Original Attendee', email: 'original@example.com'}],
                },
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const nextAttendees = [
                {avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'},
                {avatarUrl: 'https://example.com/A.png', displayName: 'Alice', email},
            ];

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert the attendees command and optimistic data.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When applying the new attendees through bulk edit
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {attendees: nextAttendees},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
                },
                rules: undefined,
            });

            // Then both identities are preserved and the guest has the required empty email in the request only
            expect(writeSpy).toHaveBeenCalledTimes(1);
            expect(writeSpy.mock.calls.at(0)?.[0]).toBe('UpdateMoneyRequestAttendees');
            expect(writeSpy.mock.calls.at(0)?.[1]).toEqual(
                expect.objectContaining({
                    transactionID,
                    reportID: iouReportID,
                    attendees: JSON.stringify([
                        {avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'},
                        {avatarUrl: 'https://example.com/A.png', displayName: 'Alice', email: ''},
                    ]),
                }),
            );
            expect(writeSpy.mock.calls.at(0)?.[2]).toEqual(
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                            value: expect.objectContaining({
                                comment: expect.objectContaining({attendees: nextAttendees}),
                                pendingFields: expect.objectContaining({attendees: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}),
                            }),
                        }),
                    ]),
                }),
            );

            expect(nextAttendees.at(1)?.email).toBe(email);
            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('omits reportActionID for attendees-only edits when the transaction thread was created only locally', () => {
            const transactionID = 'transaction-attendees-no-thread-1';
            const iouReportID = 'iou-attendees-no-thread-1';
            const policy = {
                ...createRandomPolicy(102, CONST.POLICY.TYPE.CORPORATE),
                isAttendeeTrackingEnabled: true,
            };

            const iouReport: Report = {
                ...createRandomReport(104, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(102),
                transactionID,
                reportID: iouReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                comment: {
                    attendees: [{avatarUrl: '', displayName: 'Original Attendee', email: 'original@example.com'}],
                },
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const nextAttendees = [{avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'}];

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert attendees params omit phantom reportActionID.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {attendees: nextAttendees},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
                },
                rules: undefined,
            });

            expect(writeSpy).toHaveBeenCalledTimes(1);
            expect(writeSpy.mock.calls.at(0)?.[0]).toBe('UpdateMoneyRequestAttendees');
            expect(writeSpy.mock.calls.at(0)?.[1]).toEqual({
                transactionID,
                reportID: iouReportID,
                attendees: JSON.stringify([{avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'}]),
            });
            const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            expect(isObject(onyxData.bulkEditActionContext)).toBe(true);
            if (!isObject(onyxData.bulkEditActionContext)) {
                throw new Error('Missing bulk edit action context');
            }
            expect(typeof onyxData.bulkEditActionContext.actionID).toBe('string');
            expect(typeof onyxData.bulkEditActionContext.threadReportID).toBe('string');
            expect(onyxData.bulkEditActionContext).toMatchObject({
                parentReportID: iouReportID,
                isOptimisticThread: true,
            });

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('writes generic fields and attendees as separate commands when both change', () => {
            const transactionID = 'transaction-attendees-mixed-1';
            const transactionThreadReportID = 'thread-attendees-mixed-1';
            const iouReportID = 'iou-attendees-mixed-1';
            const policy = {
                ...createRandomPolicy(101, CONST.POLICY.TYPE.CORPORATE),
                isAttendeeTrackingEnabled: true,
            };

            const transactionThread: Report = {
                ...createRandomReport(102, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(103, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(101),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                category: 'Travel',
                comment: {
                    attendees: [{avatarUrl: '', displayName: 'Original Attendee', email: 'original@example.com'}],
                },
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };

            const nextAttendees = [{avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'}];

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert both persist commands.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {category: 'Meals', attendees: nextAttendees},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
                },
                rules: undefined,
            });

            expect(writeSpy).toHaveBeenCalledTimes(2);
            expect(writeSpy.mock.calls.at(0)?.[0]).toBe('UpdateMoneyRequest');
            expect(writeSpy.mock.calls.at(0)?.[1]).toEqual(
                expect.objectContaining({
                    transactionID,
                    updates: JSON.stringify({category: 'Meals'}),
                }),
            );
            expect(writeSpy.mock.calls.at(1)?.[0]).toBe('UpdateMoneyRequestAttendees');
            expect(writeSpy.mock.calls.at(1)?.[1]).toEqual(
                expect.objectContaining({
                    transactionID,
                    reportID: iouReportID,
                    attendees: JSON.stringify([{avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'}]),
                }),
            );

            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
            const anyError: unknown = expect.anything();
            expect(writeSpy.mock.calls.at(0)?.[2]).toEqual(
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: transactionKey,
                            value: expect.objectContaining({comment: {}, pendingFields: {category: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}),
                        }),
                    ]),
                    successData: expect.arrayContaining([expect.objectContaining({key: transactionKey, value: {pendingFields: {category: null}}})]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: transactionKey,
                            value: expect.objectContaining({comment: {}, pendingFields: {category: null}, errorFields: expect.objectContaining({category: anyError})}),
                        }),
                    ]),
                }),
            );

            expect(writeSpy.mock.calls.at(1)?.[2]).toEqual(
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: transactionKey,
                            value: expect.objectContaining({
                                comment: {attendees: nextAttendees},
                                pendingFields: {attendees: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                            }),
                        }),
                    ]),
                    successData: expect.arrayContaining([expect.objectContaining({key: transactionKey, value: {pendingFields: {attendees: null}}})]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: transactionKey,
                            value: expect.objectContaining({
                                comment: {attendees: transaction.comment?.attendees},
                                pendingFields: {attendees: null},
                                errorFields: expect.objectContaining({attendees: anyError}),
                            }),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('keeps attendees out of the generic history message and gives the attendees command its own', () => {
            // Given an expense whose merchant and attendees are both bulk edited, so the two changes
            // are persisted by UpdateMoneyRequest and UpdateMoneyRequestAttendees separately
            const transactionID = 'transaction-attendees-message-1';
            const transactionThreadReportID = 'thread-attendees-message-1';
            const iouReportID = 'iou-attendees-message-1';
            const policy = {
                ...createRandomPolicy(104, CONST.POLICY.TYPE.CORPORATE),
                isAttendeeTrackingEnabled: true,
            };
            const transactionThread: Report = {
                ...createRandomReport(105, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(106, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(104),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Old merchant',
                comment: {attendees: [{avatarUrl: '', displayName: 'Original Attendee', email: 'original@example.com'}]},
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };
            const nextAttendees = [
                {avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'},
                {avatarUrl: '', displayName: 'Bob', email: 'bob@example.com'},
            ];

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert the message each command writes.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When both fields are saved in the same bulk edit
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'New merchant', attendees: nextAttendees},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
                },
                rules: undefined,
            });

            // Then UpdateMoneyRequest's optimistic message describes the merchant only, and the attendees
            // command carries its own action ID plus a message that only mentions the attendees
            expect(writeSpy.mock.calls.at(0)?.[0]).toBe('UpdateMoneyRequest');
            const [genericAction] = getOptimisticExpenseMessages(writeSpy, 0);
            expect(genericAction?.originalMessage).toEqual(expect.objectContaining({merchant: 'New merchant'}));
            expect(genericAction?.originalMessage).not.toHaveProperty('newAttendees');
            expect(genericAction?.originalMessage).not.toHaveProperty('oldAttendees');

            expect(writeSpy.mock.calls.at(1)?.[0]).toBe('UpdateMoneyRequestAttendees');
            const [attendeesAction] = getOptimisticExpenseMessages(writeSpy, 1);
            expect(attendeesAction?.actionsKey).toBe(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);
            expect(attendeesAction?.originalMessage).toEqual(expect.objectContaining({newAttendees: nextAttendees}));
            expect(attendeesAction?.originalMessage).not.toHaveProperty('merchant');
            expect(attendeesAction?.actionID).toBeTruthy();
            expect(attendeesAction?.actionID).not.toBe(genericAction?.actionID);
            expect(writeSpy.mock.calls.at(1)?.[1]).toEqual(expect.objectContaining({reportActionID: attendeesAction?.actionID}));
            // and the attendees message sorts after the merchant one, the order the server saves them in
            expect(String(attendeesAction?.created) > String(genericAction?.created)).toBe(true);
            // and the thread is read up to that last message, so the user's own edit never reads as unread
            const [, , genericOnyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            const threadUpdate = getRequiredOnyxUpdates(genericOnyxData, 'optimisticData').find(
                (update) => isObject(update) && update.key === `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
            );
            expect(isObject(threadUpdate) && isObject(threadUpdate.value) ? threadUpdate.value.lastReadTime : undefined).toBe(attendeesAction?.created);

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('keeps the attendees in the single history message when the bulk edit seeds the transaction thread', () => {
            // Given a workspace expense that has no transaction thread yet, so the bulk edit seeds one locally
            const transactionID = 'transaction-attendees-seeded-thread-1';
            const iouReportID = 'iou-attendees-seeded-thread-1';
            const policy = {
                ...createRandomPolicy(107, CONST.POLICY.TYPE.CORPORATE),
                isAttendeeTrackingEnabled: true,
            };
            const iouReport: Report = {
                ...createRandomReport(108, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(107),
                transactionID,
                reportID: iouReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Old merchant',
                comment: {attendees: [{avatarUrl: '', displayName: 'Original Attendee', email: 'original@example.com'}]},
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };
            const nextAttendees = [
                {avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'},
                {avatarUrl: '', displayName: 'Bob', email: 'bob@example.com'},
            ];

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to collect the history messages both commands write.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When merchant and attendees are saved in the same bulk edit
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'New merchant', attendees: nextAttendees},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
                },
                rules: undefined,
            });

            // Then, before the server answers (or while offline), there is exactly one history message, it still
            // describes the attendees change, and the attendees command sends no action ID for the seeded thread
            expect(writeSpy.mock.calls.at(1)?.[0]).toBe('UpdateMoneyRequestAttendees');
            const messages = [...getOptimisticExpenseMessages(writeSpy, 0), ...getOptimisticExpenseMessages(writeSpy, 1)];
            expect(messages).toHaveLength(1);
            expect(messages.at(0)?.originalMessage).toEqual(expect.objectContaining({merchant: 'New merchant', newAttendees: nextAttendees}));
            expect(writeSpy.mock.calls.at(1)?.[1]).not.toHaveProperty('reportActionID');

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });

        it('splits the history messages on a Self DM thread that came back from the server with ownerAccountID 0', () => {
            // Given an unreported Self DM expense whose thread exists and has ownerAccountID 0, as the server sends it
            const transactionID = 'transaction-attendees-self-dm-1';
            const transactionThreadReportID = 'thread-attendees-self-dm-1';
            const policy = {
                ...createRandomPolicy(109, CONST.POLICY.TYPE.CORPORATE),
                isAttendeeTrackingEnabled: true,
            };
            const transactionThread: Report = {
                ...createRandomReport(110, undefined),
                reportID: transactionThreadReportID,
                ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
                policyID: policy.id,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(109),
                transactionID,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                transactionThreadReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Old merchant',
                comment: {attendees: [{avatarUrl: '', displayName: 'Original Attendee', email: 'original@example.com'}]},
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };
            const nextAttendees = [{avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'}];

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert the message each command writes.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When merchant and attendees are saved in the same bulk edit
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'New merchant', attendees: nextAttendees},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
                },
                rules: undefined,
            });

            // Then the merchant message leaves the attendees out, and the attendees command owns the only attendees message
            const [genericAction] = getOptimisticExpenseMessages(writeSpy, 0);
            expect(genericAction?.originalMessage).not.toHaveProperty('newAttendees');
            expect(writeSpy.mock.calls.at(1)?.[0]).toBe('UpdateMoneyRequestAttendees');
            const attendeesMessages = getOptimisticExpenseMessages(writeSpy, 1);
            expect(attendeesMessages).toHaveLength(1);
            expect(writeSpy.mock.calls.at(1)?.[1]).toEqual(expect.objectContaining({reportActionID: attendeesMessages.at(0)?.actionID}));
            const [, , attendeesOnyxData] = getRequiredWriteCall(writeSpy.mock.calls, 1);
            expect(attendeesOnyxData.bulkEditActionContext).toEqual(expect.objectContaining({actionID: attendeesMessages.at(0)?.actionID, threadReportID: transactionThreadReportID}));

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });
        it('lets the reconcile middleware retire the attendees action on a thread seeded by an earlier offline edit', () => {
            // Given a workspace expense whose thread was seeded locally by an earlier offline bulk edit
            const transactionID = 'transaction-attendees-earlier-seed-1';
            const transactionThreadReportID = 'thread-attendees-earlier-seed-1';
            const iouReportID = 'iou-attendees-earlier-seed-1';
            const policy = {
                ...createRandomPolicy(111, CONST.POLICY.TYPE.CORPORATE),
                isAttendeeTrackingEnabled: true,
            };
            const transactionThread: Report = {
                ...createRandomReport(112, undefined),
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
                ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
                policyID: policy.id,
            };
            const iouReport: Report = {
                ...createRandomReport(113, undefined),
                reportID: iouReportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(111),
                transactionID,
                reportID: iouReportID,
                transactionThreadReportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Old merchant',
                comment: {attendees: [{avatarUrl: '', displayName: 'Original Attendee', email: 'original@example.com'}]},
            };
            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction,
            };
            const nextAttendees = [{avatarUrl: '', displayName: 'Alice', email: 'alice@example.com'}];

            const canEditFieldSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spying on API.write to assert the reconcile context each command carries.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When merchant and attendees are saved in a second bulk edit
            updateMultipleMoneyRequests({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsList: undefined,
                transactionIDs: [transactionID],
                changes: {merchant: 'New merchant', attendees: nextAttendees},
                policy,
                reports,
                transactions,
                reportActions: {},
                policyCategories: undefined,
                policyTags: {},
                violations: undefined,
                hash: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                allPolicies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
                },
                rules: undefined,
            });

            // Then the attendees command carries a reconcile context for its own action that marks the thread
            // as optimistic, the same way the generic command does, so neither action outlives the local thread
            expect(writeSpy.mock.calls.at(1)?.[0]).toBe('UpdateMoneyRequestAttendees');
            const [attendeesAction] = getOptimisticExpenseMessages(writeSpy, 1);
            const [, , genericOnyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            const [, attendeesParams, attendeesOnyxData] = getRequiredWriteCall(writeSpy.mock.calls, 1);
            expect(attendeesParams.reportActionID).toBe(attendeesAction?.actionID);
            expect(attendeesOnyxData.bulkEditActionContext).toEqual({
                actionID: attendeesAction?.actionID,
                threadReportID: transactionThreadReportID,
                parentReportID: iouReportID,
                parentActionID: undefined,
                isOptimisticThread: true,
            });
            expect(genericOnyxData.bulkEditActionContext).toEqual(expect.objectContaining({isOptimisticThread: true}));

            writeSpy.mockRestore();
            canEditFieldSpy.mockRestore();
        });
    });

    describe('bulk edit draft transaction', () => {
        const draftKey: `${typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${string}` = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`;

        it('initializes the bulk edit draft transaction', async () => {
            await Onyx.set(draftKey, {amount: 1000});
            await waitForBatchedUpdates();

            const testTransactionIDs = ['transaction1', 'transaction2', 'transaction3'];
            initBulkEditDraftTransaction(testTransactionIDs);
            await waitForBatchedUpdates();

            const draftTransaction = await getOnyxValue(draftKey);
            expect(draftTransaction).toMatchObject({
                transactionID: CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID,
                selectedTransactionIDs: testTransactionIDs,
            });
        });

        it('updates the bulk edit draft transaction', async () => {
            await Onyx.set(draftKey, {transactionID: CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID, merchant: 'Gym'});
            await waitForBatchedUpdates();

            updateBulkEditDraftTransaction({amount: 1000});
            await waitForBatchedUpdates();

            const draftTransaction = await getOnyxValue(draftKey);
            expect(draftTransaction).toMatchObject({
                transactionID: CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID,
                merchant: 'Gym',
                amount: 1000,
            });
        });

        it('stores the workspace the caller passes so the pickers can list its categories', async () => {
            // Given expenses that are still being created, so their workspace can't be read from a report
            const testTransactionIDs = ['transaction1', 'transaction2'];

            // When the bulk edit starts with the workspace the confirmation page is sending them to
            initBulkEditDraftTransaction(testTransactionIDs, 'policy1');
            await waitForBatchedUpdates();

            // Then the draft keeps that workspace for the category, tag and tax pickers
            const draftTransaction = await getOnyxValue(draftKey);
            expect(draftTransaction?.bulkEditPolicyID).toBe('policy1');
        });

        it('clears the bulk edit draft transaction', async () => {
            await Onyx.set(draftKey, {transactionID: CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID, amount: 1000});
            await waitForBatchedUpdates();

            clearBulkEditDraftTransaction();
            await waitForBatchedUpdates();

            const draftTransaction = await getOnyxValue(draftKey);
            expect(draftTransaction).toBeUndefined();
        });
    });

    describe('updateMultipleDraftMoneyRequests', () => {
        const CURRENT_USER_ACCOUNT_ID = 1;
        const OTHER_ACCOUNT_ID = 2;
        const getDraft = (transactionID: string) => getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);

        const createScanDraft = (transactionID: string, merchant: string): Transaction => ({
            ...createRandomTransaction(Number(transactionID)),
            transactionID,
            merchant,
            category: '',
            comment: {},
            receipt: {source: `${transactionID}.jpg`, state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
        });

        it('applies only the fields the user set to every expense', async () => {
            // Given two scanned expenses waiting on the confirmation page, each with its own merchant
            const cafeTransaction = createScanDraft('1', 'Cafe');
            const taxiTransaction = createScanDraft('2', 'Taxi');
            const transactions = [cafeTransaction, taxiTransaction];
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`, cafeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}2`, taxiTransaction);

            // When the user bulk sets only a category and a description
            updateMultipleDraftMoneyRequests({
                transactions,
                changes: {category: 'Meals', comment: 'Client trip'},
                policy: undefined,
                policyTags: undefined,
                iouType: CONST.IOU.TYPE.SUBMIT,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            await waitForBatchedUpdates();

            // Then both expenses get the two values and keep their own merchant
            const [firstDraft, secondDraft] = await Promise.all([getDraft('1'), getDraft('2')]);
            expect(firstDraft).toMatchObject({category: 'Meals', comment: {comment: 'Client trip'}, merchant: 'Cafe', hasUserEdits: true});
            expect(secondDraft).toMatchObject({category: 'Meals', comment: {comment: 'Client trip'}, merchant: 'Taxi', hasUserEdits: true});
        });

        it('keeps a bulk merchant from being replaced by SmartScan', async () => {
            // Given a scanned expense whose receipt hasn't been read yet
            const transaction = createScanDraft('3', '');
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}3`, transaction);

            // When the user bulk sets a merchant
            updateMultipleDraftMoneyRequests({
                transactions: [transaction],
                changes: {merchant: 'Hotel'},
                policy: undefined,
                policyTags: undefined,
                iouType: CONST.IOU.TYPE.SUBMIT,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            await waitForBatchedUpdates();

            // Then the merchant is marked as the user's and the receipt is no longer waiting on SmartScan to fill it
            const draft = await getDraft('3');
            expect(draft).toMatchObject({merchant: 'Hotel', isMerchantSet: true, receipt: {state: CONST.IOU.RECEIPT_STATE.OPEN}});
        });

        const taxPolicy = {
            ...createRandomPolicy(1),
            outputCurrency: CONST.CURRENCY.USD,
            taxRates: {
                name: 'Tax',
                defaultExternalID: 'DOMESTIC',
                foreignTaxDefault: 'FOREIGN',
                defaultValue: '10%',
                foreignTaxDefaultValue: '20%',
                taxes: {
                    DOMESTIC: {name: 'Domestic', value: '10%'},
                    FOREIGN: {name: 'Foreign', value: '20%'},
                    REDUCED: {name: 'Reduced', value: '5%'},
                },
            },
        } as Policy;

        it('moves a draft on the default tax rate to the default for the new currency when only the currency changes', async () => {
            // Given a $100 expense on the workspace's default rate, which holds the tax for USD
            const transaction: Transaction = {...createScanDraft('4', 'Cafe'), amount: 10000, currency: CONST.CURRENCY.USD, taxCode: 'DOMESTIC', taxValue: '10%', taxAmount: 909};
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}4`, transaction);

            // When the user bulk sets only the currency to EUR
            updateMultipleDraftMoneyRequests({
                transactions: [transaction],
                changes: {currency: CONST.CURRENCY.EUR},
                policy: taxPolicy,
                policyTags: undefined,
                iouType: CONST.IOU.TYPE.SUBMIT,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            await waitForBatchedUpdates();

            // Then the expense takes the workspace's foreign currency default and its tax is worked out at that rate
            const draft = await getDraft('4');
            expect(draft).toMatchObject({currency: CONST.CURRENCY.EUR, taxCode: 'FOREIGN', taxValue: '20%', taxAmount: 1667});
        });

        it('keeps a tax rate the user picked when only the currency changes', async () => {
            // Given a $100 expense on a rate the user chose, not the workspace default
            const transaction: Transaction = {...createScanDraft('5', 'Cafe'), amount: 10000, currency: CONST.CURRENCY.USD, taxCode: 'REDUCED', taxValue: '5%', taxAmount: 476};
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}5`, transaction);

            // When the user bulk sets only the currency to EUR
            updateMultipleDraftMoneyRequests({
                transactions: [transaction],
                changes: {currency: CONST.CURRENCY.EUR},
                policy: taxPolicy,
                policyTags: undefined,
                iouType: CONST.IOU.TYPE.SUBMIT,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            await waitForBatchedUpdates();

            // Then the chosen rate stays
            const draft = await getDraft('5');
            expect(draft).toMatchObject({currency: CONST.CURRENCY.EUR, taxCode: 'REDUCED', taxValue: '5%', taxAmount: 476});
        });

        it('splits a bulk amount between the participants of a split', async () => {
            // Given a scanned split with another member whose shares were zeroed when the user cleared its amount
            const transaction: Transaction = {
                ...createScanDraft('6', 'Cafe'),
                amount: 0,
                currency: CONST.CURRENCY.USD,
                participants: [{accountID: CURRENT_USER_ACCOUNT_ID}, {accountID: OTHER_ACCOUNT_ID}],
                splitShares: {[CURRENT_USER_ACCOUNT_ID]: {amount: 0, isModified: false}, [OTHER_ACCOUNT_ID]: {amount: 0, isModified: false}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}6`, transaction);

            // When the user bulk sets a $50 amount
            updateMultipleDraftMoneyRequests({
                transactions: [transaction],
                changes: {amount: 5000, currency: CONST.CURRENCY.USD},
                policy: undefined,
                policyTags: undefined,
                iouType: CONST.IOU.TYPE.SPLIT,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            await waitForBatchedUpdates();

            // Then each participant's share adds up to the new total, so the confirmation page has no split error
            const draft = await getDraft('6');
            expect(draft?.amount).toBe(5000);
            expect(draft?.splitShares).toEqual({
                [CURRENT_USER_ACCOUNT_ID]: {amount: 2500, isModified: false},
                [OTHER_ACCOUNT_ID]: {amount: 2500, isModified: false},
            });
        });

        it('gives no split shares to a scanned split without an amount when only the currency changes', async () => {
            // Given a scanned split whose amount is still empty, so it has no shares yet
            const transaction: Transaction = {
                ...createScanDraft('7', 'Cafe'),
                amount: 0,
                currency: CONST.CURRENCY.USD,
                participants: [{accountID: CURRENT_USER_ACCOUNT_ID}, {accountID: OTHER_ACCOUNT_ID}],
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}7`, transaction);

            // When the user bulk changes only the currency
            updateMultipleDraftMoneyRequests({
                transactions: [transaction],
                changes: {currency: 'EUR'},
                policy: undefined,
                policyTags: undefined,
                iouType: CONST.IOU.TYPE.SPLIT,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            await waitForBatchedUpdates();

            // Then the currency changes but no zero shares are added, because zero shares would block creating the split
            const draft = await getDraft('7');
            expect(draft?.currency).toBe('EUR');
            expect(draft?.splitShares).toBeUndefined();
        });
    });
});
