import {getReportPreviewReportAction} from '@libs/actions/IOU/MoneyRequestBuilder';
import {
    areTransactionsEligibleForMerge,
    getTransactionsForMerging,
    mergeTransactionRequest,
    selectTransactionToMerge,
    setMergeTransactionKey,
    setupMergeTransactionData,
} from '@libs/actions/MergeTransaction';
import {addComment, openReport} from '@libs/actions/Report';
import * as API from '@libs/API';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getMergeFieldUpdatedValues} from '@libs/MergeTransactionUtils';
import {getOriginalMessage, getReportAction, isActionOfType} from '@libs/ReportActionsUtils';
import {buildTransactionThread} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    CardList,
    MergeTransaction as MergeTransactionType,
    OriginalMessageIOU,
    Policy,
    Report,
    ReportAction,
    ReportActions,
    Transaction,
    TransactionViolation,
    TransactionViolations,
} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';

import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createRandomCard from '../utils/collections/card';
import createRandomMergeTransaction from '../utils/collections/mergeTransaction';
import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createExpenseReport, createRandomReport} from '../utils/collections/reports';
import createRandomTransaction, {createRandomDistanceRequestTransaction} from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import {getCurrencyDecimalsLocal, getCurrencySymbolLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Helper function to create mock violations
function createMockViolations(): TransactionViolation[] {
    return [
        {
            type: CONST.VIOLATION_TYPES.VIOLATION,
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
            showInReview: true,
        },
        {
            type: CONST.VIOLATION_TYPES.VIOLATION,
            name: CONST.VIOLATIONS.MISSING_CATEGORY,
            showInReview: true,
        },
    ];
}

// Helper function to create allTransactionViolations collection
function createAllTransactionViolations(
    targetTransactionID: string,
    sourceTransactionID: string,
    targetViolations?: TransactionViolation[],
    sourceViolations?: TransactionViolation[],
): OnyxCollection<TransactionViolations> {
    const allViolations: OnyxCollection<TransactionViolations> = {};
    if (targetViolations) {
        allViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${targetTransactionID}`] = targetViolations;
    }
    if (sourceViolations) {
        allViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${sourceTransactionID}`] = sourceViolations;
    }
    return allViolations;
}

type CrossReportMergeToSourceReportFixtures = {
    targetTransaction: Transaction;
    sourceTransaction: Transaction;
    mergeTransaction: MergeTransactionType;
    mergeTransactionID: string;
    sourceExpenseReport: Report;
    sourceChatReport: Report;
    targetReport: Report;
    sourceIOUAction: ReportAction;
    sourceIOUActionID: string;
    targetIOUActionID: string;
    targetTransactionThreadID: string;
    targetTransactionThread: Report;
    mockViolations: TransactionViolation[];
};

async function setupCrossReportMergeToSourceReportFixtures(): Promise<CrossReportMergeToSourceReportFixtures> {
    const targetTransaction = {
        ...createRandomTransaction(1),
        amount: 100,
        currency: 'USD',
        transactionID: 'target123',
        merchant: 'Original Merchant',
        category: 'Original Category',
        reportID: 'target-report-456',
    };
    const sourceChatReport = {...createRandomReport(5, undefined), reportID: 'source-chat-report-123'};

    const sourceExpenseReport = {
        ...createExpenseReport(1),
        reportID: 'source-report-123',
        chatReportID: sourceChatReport.reportID,
    };
    const targetReport = {
        ...createExpenseReport(1),
        reportID: 'target-report-456',
    };
    const sourceTransaction = {
        ...createRandomTransaction(2),
        transactionID: 'source456',
        reportID: sourceExpenseReport.reportID,
    };
    const mergeTransaction = {
        ...createRandomMergeTransaction(1),
        amount: 200,
        currency: 'USD',
        targetTransactionID: 'target123',
        sourceTransactionID: 'source456',
        merchant: 'Updated Merchant',
        category: 'Updated Category',
        tag: 'Updated Tag',
        reportID: sourceExpenseReport.reportID,
    };
    const mergeTransactionID = 'merge789';
    const sourceIOUActionID = 'source-iou-action-123';
    const sourceTransactionThreadID = 'source-transaction-thread-123';
    const sourceIOUAction: ReportAction = {
        reportActionID: sourceIOUActionID,
        reportID: sourceExpenseReport.reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        created: '2024-01-01 12:00:00',
        originalMessage: {
            IOUTransactionID: sourceTransaction.transactionID,
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        } as OriginalMessageIOU,
        childReportID: sourceTransactionThreadID,
        message: [{type: 'TEXT', text: 'Source IOU action'}],
    };
    const sourceTransactionThread = {
        ...createRandomReport(3, CONST.REPORT.CHAT_TYPE.INVOICE),
        reportID: sourceTransactionThreadID,
        parentReportID: sourceExpenseReport.reportID,
        parentReportActionID: sourceIOUActionID,
    };
    const targetIOUActionID = 'target-iou-action-456';
    const targetTransactionThreadID = 'target-transaction-thread-456';
    const targetIOUAction: ReportAction = {
        reportActionID: targetIOUActionID,
        reportID: targetReport.reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        created: '2024-01-01 12:00:00',
        originalMessage: {
            IOUTransactionID: targetTransaction.transactionID,
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        } as OriginalMessageIOU,
        childReportID: targetTransactionThreadID,
        message: [{type: 'TEXT', text: 'Target IOU action'}],
    };
    const targetTransactionThread = {
        ...createRandomReport(4, CONST.REPORT.CHAT_TYPE.INVOICE),
        reportID: targetTransactionThreadID,
        parentReportID: targetReport.reportID,
        parentReportActionID: targetIOUActionID,
    };
    const mockViolations = createMockViolations();

    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceChatReport.reportID}`, sourceChatReport);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceExpenseReport.reportID}`, {[sourceIOUAction.reportActionID]: sourceIOUAction});
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceTransactionThread.reportID}`, sourceTransactionThread);
    await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`, targetReport);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReport.reportID}`, {[targetIOUAction.reportActionID]: targetIOUAction});
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetTransactionThread.reportID}`, targetTransactionThread);
    return {
        targetTransaction,
        sourceTransaction,
        mergeTransaction,
        mergeTransactionID,
        sourceExpenseReport,
        sourceChatReport,
        targetReport,
        sourceIOUAction,
        sourceIOUActionID,
        targetIOUActionID,
        targetTransactionThreadID,
        targetTransactionThread,
        mockViolations,
    };
}

function runCrossReportMergeToSourceReportRequest(fixtures: CrossReportMergeToSourceReportFixtures) {
    const {mergeTransactionID, mergeTransaction, targetTransaction, sourceTransaction, mockViolations, targetReport, sourceIOUAction, sourceExpenseReport, sourceChatReport} = fixtures;

    mergeTransactionRequest({
        translate: TestHelper.translateLocal,
        isVendorMatchingBetaEnabled: false,
        isSourceActionIOUReportArchived: false,
        iouReportOwnerLogin: undefined,
        mergeTransactionID,
        mergeTransaction,
        targetTransaction,
        transactionsOfDeletableReportCollection: {[targetTransaction.transactionID]: targetTransaction},
        sourceTransaction,
        policy: undefined,
        policyTags: undefined,
        policyCategories: undefined,
        allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID, mockViolations, mockViolations),
        sourceIOUActionThreadReport: undefined,
        targetTransactionThreadReport: {reportID: targetReport.reportID},
        targetTransactionThreadParentReport: undefined,
        reportPolicyTags: undefined,
        currentUserAccountIDParam: 123,
        currentUserEmailParam: 'existing@example.com',
        isASAPSubmitBetaEnabled: false,
        selfDMReport: undefined,
        selfDMReportActions: undefined,
        delegateAccountID: undefined,
        isTrackIntentUser: false,
        sourceTransactionThreadReportActions: undefined,
        sourceIOUAction,
        sourceActionIOUReport: sourceExpenseReport,
        sourceActionChatReport: sourceChatReport,
        getCurrencyDecimals: getCurrencyDecimalsLocal,
        getCurrencySymbol: getCurrencySymbolLocal,
        rules: undefined,
    });
}

const TEST_EMAIL = 'test@expensifail.com';
const TEST_ACCOUNT_ID = 1;

describe('mergeTransactionRequest', () => {
    let mockFetch: MockFetch;

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: TEST_ACCOUNT_ID, email: TEST_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[TEST_ACCOUNT_ID]: {accountID: TEST_ACCOUNT_ID, login: TEST_EMAIL}},
            },
        });
    });

    beforeEach(() => {
        mockFetch = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    it('should update target transaction with merged values optimistically', async () => {
        // Given:
        // - Target transaction with original merchant and category values
        // - Source transaction that will be deleted after merge (only transaction in its report)
        // - Merge transaction containing the final values to keep
        const targetTransaction = {
            ...createRandomTransaction(1),
            amount: 100,
            currency: 'USD',
            transactionID: 'target123',
            merchant: 'Original Merchant',
            category: 'Original Category',
            reportID: 'target-report-456',
        };
        const sourceExpenseReport = {
            ...createExpenseReport(1),
            reportID: 'source-report-123',
        };
        const sourceTransaction = {
            ...createRandomTransaction(2),
            transactionID: 'source456',
            reportID: sourceExpenseReport.reportID,
        };
        const mergeTransaction = {
            ...createRandomMergeTransaction(1),
            amount: 200,
            currency: 'USD',
            targetTransactionID: 'target123',
            sourceTransactionID: 'source456',
            merchant: 'Updated Merchant',
            category: 'Updated Category',
            tag: 'Updated Tag',
            reportID: 'target-report-456',
        };
        const mergeTransactionID = 'merge789';

        // Sample violations for testing
        const targetViolations: TransactionViolation[] = [
            {
                type: CONST.VIOLATION_TYPES.VIOLATION,
                name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                showInReview: true,
            },
            {
                type: CONST.VIOLATION_TYPES.VIOLATION,
                name: CONST.VIOLATIONS.MISSING_TAG,
                showInReview: true,
            },
        ];
        const sourceViolations: TransactionViolation[] = [
            {
                type: CONST.VIOLATION_TYPES.VIOLATION,
                name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                showInReview: true,
            },
            {
                type: CONST.VIOLATION_TYPES.VIOLATION,
                name: CONST.VIOLATIONS.OVER_LIMIT,
                showInReview: true,
            },
        ];

        // Set up initial state in Onyx
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);

        mockFetch?.pause?.();

        // When: The merge transaction request is initiated
        // This should immediately update the UI with optimistic values
        mergeTransactionRequest({
            translate: TestHelper.translateLocal,
            isVendorMatchingBetaEnabled: false,
            isSourceActionIOUReportArchived: false,
            iouReportOwnerLogin: undefined,
            mergeTransactionID,
            mergeTransaction,
            targetTransaction,
            transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction},
            sourceTransaction,
            sourceIOUActionThreadReport: undefined,
            targetTransactionThreadReport: {reportID: 'target-report-456'},
            targetTransactionThreadParentReport: undefined,
            reportPolicyTags: undefined,
            allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID, targetViolations, sourceViolations),
            policy: undefined,
            policyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: 123,
            currentUserEmailParam: 'existing@example.com',
            isASAPSubmitBetaEnabled: false,
            delegateAccountID: undefined,
            selfDMReport: undefined,
            selfDMReportActions: undefined,
            isTrackIntentUser: false,
            sourceTransactionThreadReportActions: undefined,
            sourceIOUAction: undefined,
            sourceActionIOUReport: undefined,
            sourceActionChatReport: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            rules: undefined,
        });

        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then: Verify that optimistic updates are applied correctly
        const updatedTargetTransaction = await new Promise<Transaction | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        const updatedSourceTransaction = await new Promise<Transaction | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        const updatedSourceReport = await new Promise<Report | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    resolve(report ?? null);
                },
            });
        });

        const updatedMergeTransaction = await new Promise<MergeTransactionType | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        // Verify target transaction is updated with merged values
        expect(updatedTargetTransaction?.modifiedAmount).toBe(mergeTransaction.amount);
        expect(updatedTargetTransaction?.modifiedMerchant).toBe(mergeTransaction.merchant);
        expect(updatedTargetTransaction?.category).toBe(mergeTransaction.category);
        expect(updatedTargetTransaction?.tag).toBe(mergeTransaction.tag);
        expect(updatedTargetTransaction?.comment?.comment).toBe(mergeTransaction.description);

        // Verify source transaction is deleted
        expect(updatedSourceTransaction).toBeNull();

        // Verify source report is deleted (since it only had one transaction)
        expect(updatedSourceReport).toBeNull();

        // Verify merge transaction is cleaned up
        expect(updatedMergeTransaction).toBeNull();
    });

    it('should preserve target iouRequestType when merging a distance request without an iouRequestType in the merge transaction', async () => {
        // Given a distance target transaction with a sub-type and a merge transaction that omits iouRequestType
        const targetReportID = 'target-report';
        const targetTransaction: Transaction = {
            ...createRandomDistanceRequestTransaction(1),
            transactionID: 'target-distance',
            reportID: targetReportID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
        };
        const sourceExpenseReport = {
            ...createExpenseReport(1),
            reportID: 'source-report',
        };
        const sourceTransaction: Transaction = {
            ...createRandomTransaction(2),
            transactionID: 'source-distance',
            reportID: sourceExpenseReport.reportID,
        };
        const mergeTransaction = {
            ...createRandomMergeTransaction(1),
            targetTransactionID: targetTransaction.transactionID,
            sourceTransactionID: sourceTransaction.transactionID,
            reportID: targetReportID,
            // Intentionally no iouRequestType
        };
        const mergeTransactionID = 'merge-distance';

        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);

        mockFetch?.pause?.();

        // When the merge fires
        mergeTransactionRequest({
            translate: TestHelper.translateLocal,
            isVendorMatchingBetaEnabled: false,
            isSourceActionIOUReportArchived: false,
            iouReportOwnerLogin: undefined,
            mergeTransactionID,
            mergeTransaction,
            targetTransaction,
            transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction},
            sourceTransaction,
            sourceIOUActionThreadReport: undefined,
            targetTransactionThreadReport: {reportID: targetReportID},
            targetTransactionThreadParentReport: undefined,
            reportPolicyTags: undefined,
            allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID),
            policy: undefined,
            policyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: TEST_ACCOUNT_ID,
            currentUserEmailParam: TEST_EMAIL,
            isASAPSubmitBetaEnabled: false,
            delegateAccountID: undefined,
            selfDMReport: undefined,
            selfDMReportActions: undefined,
            isTrackIntentUser: false,
            sourceTransactionThreadReportActions: undefined,
            sourceIOUAction: undefined,
            sourceActionIOUReport: undefined,
            sourceActionChatReport: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            rules: undefined,
        });

        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then the target transaction's iouRequestType must fall back to its own value, not be nulled
        const updatedTargetTransaction = await new Promise<Transaction | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });
        expect(updatedTargetTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE_MAP);
    });

    it('should call MERGE_TRANSACTION with correct params and delete only the chosen source expense in Merge Expense flow', async () => {
        // Given:
        // - Two expenses on different reports
        // - User chooses which report the merged expense should belong to via mergeTransaction.reportID
        const targetExpenseReport = {
            ...createExpenseReport(1),
            reportID: 'target-expense-report-001',
        };
        const sourceExpenseReport = {
            ...createExpenseReport(2),
            reportID: 'source-expense-report-002',
        };

        const targetTransaction: Transaction = {
            ...createRandomTransaction(1),
            transactionID: 'target-txn-001',
            amount: 1000,
            currency: CONST.CURRENCY.USD,
            merchant: 'Target Merchant',
            category: 'Target Category',
            reportID: targetExpenseReport.reportID,
        };

        const sourceTransaction: Transaction = {
            ...createRandomTransaction(2),
            transactionID: 'source-txn-002',
            amount: 2000,
            currency: CONST.CURRENCY.USD,
            merchant: 'Source Merchant',
            category: 'Source Category',
            reportID: sourceExpenseReport.reportID,
        };

        // User chooses to keep the target report; backend will create/update the merged expense in this report
        const mergeTransaction: MergeTransactionType = {
            ...createRandomMergeTransaction(1),
            amount: 3000,
            currency: CONST.CURRENCY.USD,
            targetTransactionID: targetTransaction.transactionID,
            sourceTransactionID: sourceTransaction.transactionID,
            merchant: 'Merged Merchant',
            category: 'Merged Category',
            tag: 'Merged Tag',
            description: 'Merged Description',
            reportID: targetExpenseReport.reportID,
        };
        const mergeTransactionID = 'merge-expense-flow-001';

        // Violations are not the focus of this test; we just need a minimal structure
        const targetViolations = createMockViolations();
        const sourceViolations = createMockViolations();

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetExpenseReport.reportID}`, targetExpenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);

        const writeSpy = jest.spyOn(API, 'write');

        mockFetch?.pause?.();

        // When: The Merge Expense flow is executed
        mergeTransactionRequest({
            translate: TestHelper.translateLocal,
            isVendorMatchingBetaEnabled: false,
            isSourceActionIOUReportArchived: false,
            iouReportOwnerLogin: undefined,
            mergeTransactionID,
            mergeTransaction,
            targetTransaction,
            transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction},
            sourceTransaction,
            sourceIOUActionThreadReport: undefined,
            targetTransactionThreadReport: {reportID: targetExpenseReport.reportID},
            targetTransactionThreadParentReport: undefined,
            reportPolicyTags: undefined,
            allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID, targetViolations, sourceViolations),
            policy: undefined,
            policyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: 123,
            currentUserEmailParam: 'user@example.com',
            isASAPSubmitBetaEnabled: false,
            delegateAccountID: undefined,
            selfDMReport: undefined,
            selfDMReportActions: undefined,
            isTrackIntentUser: false,
            sourceTransactionThreadReportActions: undefined,
            sourceIOUAction: undefined,
            sourceActionIOUReport: undefined,
            sourceActionChatReport: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            rules: undefined,
        });

        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then: Verify we called MERGE_TRANSACTION with correct parameters
        expect(writeSpy).toHaveBeenCalled();
        const [firstCall] = writeSpy.mock.calls;
        const [calledCommand, rawParams] = firstCall;
        const calledParams = rawParams;

        expect(calledCommand).toBe(WRITE_COMMANDS.MERGE_TRANSACTION);
        expect(calledParams).toEqual(
            expect.objectContaining({
                transactionID: mergeTransaction.targetTransactionID,
                transactionIDList: [mergeTransaction.sourceTransactionID],
                created: mergeTransaction.created,
                merchant: mergeTransaction.merchant,
                amount: -mergeTransaction.amount, // amount is negated before sending to the server
                currency: mergeTransaction.currency,
                category: mergeTransaction.category,
                billable: mergeTransaction.billable,
                reimbursable: mergeTransaction.reimbursable,
                tag: mergeTransaction.tag,
                receiptID: mergeTransaction.receipt?.receiptID,
                reportID: targetExpenseReport.reportID, // merged expense should belong to the chosen target report
            }),
        );

        // And: The correct (source) expense is deleted, while the target expense and its report remain
        const updatedTargetTransaction = await new Promise<Transaction | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        const updatedSourceTransaction = await new Promise<Transaction | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        const updatedTargetReport = await new Promise<Report | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${targetExpenseReport.reportID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    resolve(report ?? null);
                },
            });
        });

        const updatedSourceReport = await new Promise<Report | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    resolve(report ?? null);
                },
            });
        });

        expect(updatedTargetTransaction).not.toBeNull();
        expect(updatedTargetTransaction?.reportID).toBe(targetExpenseReport.reportID);

        // Source expense should be deleted from Onyx
        expect(updatedSourceTransaction).toBeNull();

        // The chosen target report should remain; the source report should be deleted since it only had one expense
        expect(updatedTargetReport?.reportID).toBe(targetExpenseReport.reportID);
        expect(updatedSourceReport).toBeNull();

        writeSpy.mockRestore();
    });

    it('should restore original state when API returns error', async () => {
        // Given:
        // - Target transaction with original data that should be restored on failure
        // - A merge that replaces the target's receipt with the source's receipt
        // - Source transaction that should be restored if merge fails (only transaction in its report)
        // - Source report that should be restored if merge fails
        // - Transaction violations are set up in Onyx for both transactions
        const sourceReport = {
            ...createExpenseReport(1),
            reportID: 'source-report-123',
        };
        const targetTransaction = {
            ...createRandomTransaction(1),
            transactionID: 'target123',
            merchant: 'Original Merchant',
            category: 'Original Category',
            reportID: 'target-report-456',
            receipt: {source: 'target-receipt.jpg', filename: 'target-receipt.jpg'},
        };
        const sourceTransaction = {
            ...createRandomTransaction(2),
            transactionID: 'source456',
            merchant: 'Source Merchant',
            reportID: sourceReport.reportID,
            pendingFields: {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        const mergeTransaction = {
            ...createRandomMergeTransaction(1),
            targetTransactionID: 'target123',
            sourceTransactionID: 'source456',
            merchant: 'Updated Merchant',
            category: 'Updated Category',
            receipt: {source: 'source-receipt.jpg', filename: 'source-receipt.jpg'},
        };
        const mergeTransactionID = 'merge789';

        const mockViolations = createMockViolations();

        mockFetch?.pause?.();

        // Set up initial state in Onyx
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`, sourceReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${targetTransaction.transactionID}`, mockViolations);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${sourceTransaction.transactionID}`, mockViolations);
        await waitForBatchedUpdates();

        // When: The merge request is executed but the API will return an error
        mockFetch?.fail?.();

        mergeTransactionRequest({
            translate: TestHelper.translateLocal,
            isVendorMatchingBetaEnabled: false,
            isSourceActionIOUReportArchived: false,
            iouReportOwnerLogin: undefined,
            mergeTransactionID,
            mergeTransaction,
            targetTransaction,
            transactionsOfDeletableReportCollection: {[targetTransaction.transactionID]: targetTransaction},
            sourceTransaction,
            sourceIOUActionThreadReport: undefined,
            targetTransactionThreadReport: {reportID: 'target-report-456'},
            targetTransactionThreadParentReport: undefined,
            reportPolicyTags: undefined,
            allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID, mockViolations, mockViolations),
            policy: undefined,
            policyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: 123,
            currentUserEmailParam: 'existing@example.com',
            isASAPSubmitBetaEnabled: false,
            delegateAccountID: undefined,
            selfDMReport: undefined,
            selfDMReportActions: undefined,
            isTrackIntentUser: false,
            sourceTransactionThreadReportActions: undefined,
            sourceIOUAction: undefined,
            sourceActionIOUReport: undefined,
            sourceActionChatReport: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            rules: undefined,
        });

        await waitForBatchedUpdates();

        // Resume fetch to process the failed API response
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then: Verify that original state is restored after API failure
        const restoredTargetTransaction = await new Promise<Transaction | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        const restoredSourceTransaction = await new Promise<Transaction | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        const restoredSourceReport = await new Promise<Report | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    resolve(report ?? null);
                },
            });
        });

        // Verify target transaction is restored to original state, including the receipt the merge replaced
        expect(restoredTargetTransaction?.merchant).toBe('Original Merchant');
        expect(restoredTargetTransaction?.category).toBe('Original Category');
        expect(restoredTargetTransaction?.receipt?.source).toBe('target-receipt.jpg');
        expect(restoredTargetTransaction?.receipt?.filename).toBe('target-receipt.jpg');

        // Verify source transaction is restored (not deleted)
        expect(restoredSourceTransaction?.transactionID).toBe('source456');
        expect(restoredSourceTransaction?.merchant).toBe('Source Merchant');

        // Verify the restored source transaction has no pending state
        expect(restoredSourceTransaction?.pendingFields).toBeUndefined();
        expect(restoredSourceTransaction?.pendingAction).toBeUndefined();

        // Verify source report is restored (not deleted)
        expect(restoredSourceReport?.reportID).toBe(sourceReport.reportID);
        expect(restoredSourceReport).toEqual(sourceReport);
    });

    it('should handle transaction violations correctly during merge', async () => {
        // Given:
        // - Both transactions have DUPLICATED_TRANSACTION and MISSING_CATEGORY violations set in Onyx
        // - When merged, duplicate violations should be removed optimistically
        // - On success, only non-duplicate violations should remain
        const targetTransaction = {
            ...createRandomTransaction(1),
            transactionID: 'target123',
        };
        const sourceTransaction = {
            ...createRandomTransaction(2),
            transactionID: 'source456',
        };
        const mergeTransaction = {
            ...createRandomMergeTransaction(1),
            targetTransactionID: 'target123',
            sourceTransactionID: 'source456',
        };
        const mergeTransactionID = 'merge789';

        const mockViolations = createMockViolations();

        // Set up initial state with violations in Onyx
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${targetTransaction.transactionID}`, mockViolations);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${sourceTransaction.transactionID}`, mockViolations);

        mockFetch?.pause?.();

        // When: The merge request is executed, which should handle violation updates
        // - Optimistically remove DUPLICATED_TRANSACTION violations since transactions are being merged
        // - Keep other violations like MISSING_CATEGORY intact
        mergeTransactionRequest({
            translate: TestHelper.translateLocal,
            isVendorMatchingBetaEnabled: false,
            isSourceActionIOUReportArchived: false,
            iouReportOwnerLogin: undefined,
            mergeTransactionID,
            mergeTransaction,
            targetTransaction,
            transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction},
            sourceTransaction,
            sourceIOUActionThreadReport: undefined,
            targetTransactionThreadReport: {reportID: 'target123'},
            targetTransactionThreadParentReport: undefined,
            reportPolicyTags: undefined,
            allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID, mockViolations, mockViolations),
            policy: undefined,
            policyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: 123,
            currentUserEmailParam: 'existing@example.com',
            isASAPSubmitBetaEnabled: false,
            delegateAccountID: undefined,
            selfDMReport: undefined,
            selfDMReportActions: undefined,
            isTrackIntentUser: false,
            sourceTransactionThreadReportActions: undefined,
            sourceIOUAction: undefined,
            sourceActionIOUReport: undefined,
            sourceActionChatReport: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            rules: undefined,
        });

        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then: Verify that violations are updated correctly during optimistic phase
        // - DUPLICATED_TRANSACTION violations should be filtered out
        // - Other violations should remain unchanged
        const updatedTargetViolations = await new Promise<TransactionViolation[] | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${targetTransaction.transactionID}`,
                callback: (violations) => {
                    connection.unsubscribe();
                    resolve(violations ?? null);
                },
            });
        });

        // Should only contain non-duplicate violations
        expect(updatedTargetViolations).toEqual([
            expect.objectContaining({
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
            }),
        ]);

        // Should not contain duplicate transaction violations
        expect(updatedTargetViolations?.some((v) => v.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION)).toBeFalsy();
    });

    it.each([
        {
            description: 'a guest with missing fields and blank placeholders',
            attendees: [
                {email: 'owner@example.com', displayName: 'Owner', avatarUrl: ''},
                createMock<Attendee>({displayName: 'Zed Guest'}),
                {displayName: '', avatarUrl: ''},
                {email: '  ', displayName: ' \t ', avatarUrl: ''},
            ],
            expectedAttendees: [
                {email: 'owner@example.com', displayName: 'Owner', avatarUrl: ''},
                {email: '', displayName: 'Zed Guest', avatarUrl: ''},
            ],
        },
        {description: 'an empty attendee list', attendees: [], expectedAttendees: []},
        {description: 'missing attendees', attendees: undefined, expectedAttendees: undefined},
    ])('should normalize $description for the merge request', async ({attendees, expectedAttendees}) => {
        // Given a merge whose chosen attendees may have missing API fields or blank placeholders
        const targetTransaction = {...createRandomTransaction(1), transactionID: 'target-guest-001'};
        const sourceTransaction = {...createRandomTransaction(2), transactionID: 'source-guest-002'};
        const mergeTransaction: MergeTransactionType = {
            ...createRandomMergeTransaction(1),
            targetTransactionID: targetTransaction.transactionID,
            sourceTransactionID: sourceTransaction.transactionID,
            attendees,
        };
        const mergeTransactionID = 'merge-guest-001';
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);
        // eslint-disable-next-line rulesdir/no-multiple-api-calls -- This only spies on the request; the rule counts API references across independent tests.
        const writeSpy = jest.spyOn(API, 'write');
        mockFetch?.pause?.();

        // When the merge request is sent
        mergeTransactionRequest({
            translate: TestHelper.translateLocal,
            isVendorMatchingBetaEnabled: false,
            isSourceActionIOUReportArchived: false,
            iouReportOwnerLogin: undefined,
            mergeTransactionID,
            mergeTransaction,
            targetTransaction,
            transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction},
            sourceTransaction,
            sourceIOUActionThreadReport: undefined,
            targetTransactionThreadReport: {reportID: 'target-guest-001'},
            targetTransactionThreadParentReport: undefined,
            reportPolicyTags: undefined,
            allTransactionViolations: undefined,
            policy: undefined,
            policyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: 123,
            currentUserEmailParam: 'existing@example.com',
            isASAPSubmitBetaEnabled: false,
            delegateAccountID: undefined,
            selfDMReport: undefined,
            selfDMReportActions: undefined,
            isTrackIntentUser: false,
            sourceTransactionThreadReportActions: undefined,
            sourceIOUAction: undefined,
            sourceActionIOUReport: undefined,
            sourceActionChatReport: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            rules: undefined,
        });
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then only valid attendees are sent with all required API fields, without adding an omitted attendee list
        const params = writeSpy.mock.calls.find(([command]) => command === WRITE_COMMANDS.MERGE_TRANSACTION)?.[1];
        if (!params || !('comment' in params)) {
            throw new Error('Missing merge transaction comment');
        }
        const comment: unknown = JSON.parse(String(params.comment));
        if (expectedAttendees === undefined) {
            expect(comment).not.toHaveProperty('attendees');
        } else {
            expect(comment).toEqual(expect.objectContaining({attendees: expectedAttendees}));
        }
        writeSpy.mockRestore();
    });

    it('should delete the none selected report', async () => {
        const fixtures = await setupCrossReportMergeToSourceReportFixtures();
        const {targetTransaction, sourceExpenseReport, targetReport, sourceIOUActionID, targetTransactionThreadID} = fixtures;

        mockFetch?.pause?.();
        runCrossReportMergeToSourceReportRequest(fixtures);

        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        const updatedTargetReport = await new Promise<Report | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    resolve(report ?? null);
                },
            });
        });

        // Verify target report is deleted (since we selected the source report as the report of merge transaction and the target report only has one transaction)
        expect(updatedTargetReport).toBeNull();

        const sourceReportActions = await new Promise<ReportActions | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceExpenseReport.reportID}`,
                callback: (actions) => {
                    connection.unsubscribe();
                    resolve(actions ?? null);
                },
            });
        });

        // The source IOU action is no longer removed — only the target report's IOU action is handled in the cross-report branch
        expect(sourceReportActions?.[sourceIOUActionID]).toBeDefined();

        const newIOUAction = Object.values(sourceReportActions ?? {}).find((action): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => {
            if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU)) {
                return false;
            }
            const originalMessage = getOriginalMessage(action);
            return originalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.CREATE && originalMessage?.IOUTransactionID === targetTransaction.transactionID;
        });

        // Verify the new IOU action is created and points to the merged transaction
        expect(newIOUAction).toBeTruthy();
        expect(getOriginalMessage(newIOUAction)?.IOUTransactionID).toBe(targetTransaction.transactionID);

        const updatedTargetTransactionThread = await new Promise<Report | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${targetTransactionThreadID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    resolve(report ?? null);
                },
            });
        });

        // Verify target transaction thread parent references are rewired to the new IOU action in the source report
        expect(updatedTargetTransactionThread?.parentReportID).toBe(sourceExpenseReport.reportID);
        expect(updatedTargetTransactionThread?.parentReportActionID).toBe(newIOUAction?.reportActionID);
    });

    it('should not inject the target IOU action into the source report when a cross-report merge fails', async () => {
        const fixtures = await setupCrossReportMergeToSourceReportFixtures();
        const {sourceExpenseReport, targetIOUActionID, targetTransactionThreadID, targetTransactionThread} = fixtures;

        mockFetch?.pause?.();
        runCrossReportMergeToSourceReportRequest(fixtures);
        await waitForBatchedUpdates();

        mockFetch?.fail?.();
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        const sourceReportActions = await new Promise<ReportActions | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceExpenseReport.reportID}`,
                callback: (actions) => {
                    connection.unsubscribe();
                    resolve(actions ?? null);
                },
            });
        });

        expect(sourceReportActions?.[targetIOUActionID]).toBeUndefined();

        const updatedTargetTransactionThread = await new Promise<Report | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${targetTransactionThreadID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    resolve(report ?? null);
                },
            });
        });

        expect(updatedTargetTransactionThread?.parentReportID).toBe(targetTransactionThread.parentReportID);
        expect(updatedTargetTransactionThread?.parentReportActionID).toBe(targetTransactionThread.parentReportActionID);
    });

    describe('Report deletion logic', () => {
        it('should NOT delete source report optimistically when it contains multiple transactions', async () => {
            // Given: A source transaction that is one of multiple transactions in its report
            const parentReportID = 'parent-report-999';
            const parentReportActionID = 'preview-action-999';
            const sourceReport = {
                ...createExpenseReport(1),
                reportID: 'source-report-123',
                parentReportID,
                parentReportActionID,
            };
            const previewAction: OnyxEntry<ReportAction> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                reportActionID: parentReportActionID,
                childMoneyRequestCount: 2,
                childVisibleActionCount: 1,
                originalMessage: {linkedReportID: sourceReport.reportID},
            };
            const targetTransaction = {
                ...createRandomTransaction(1),
                transactionID: 'target123',
                reportID: 'target-report-456',
            };
            const sourceTransaction = {
                ...createRandomTransaction(2),
                transactionID: 'source456',
                reportID: sourceReport.reportID,
            };
            const otherTransaction = {
                ...createRandomTransaction(3),
                transactionID: 'other789',
                reportID: sourceReport.reportID,
            };
            const mergeTransaction = {
                ...createRandomMergeTransaction(1),
                targetTransactionID: 'target123',
                sourceTransactionID: 'source456',
                reportID: targetTransaction.reportID, // Ensure transactionToDelete is the source transaction's report
            };
            const mergeTransactionID = 'merge789';

            // Sample violations for testing
            const targetViolations: TransactionViolation[] = [
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                    showInReview: true,
                },
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.MISSING_COMMENT,
                    showInReview: true,
                },
            ];
            const sourceViolations: TransactionViolation[] = [
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                    showInReview: true,
                },
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.RECEIPT_REQUIRED,
                    showInReview: true,
                },
            ];

            // Set up initial state
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${otherTransaction.transactionID}`, otherTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`, sourceReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {[parentReportActionID]: previewAction});
            await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);

            mockFetch?.pause?.();

            // When: The merge request is executed
            mergeTransactionRequest({
                translate: TestHelper.translateLocal,
                isVendorMatchingBetaEnabled: false,
                isSourceActionIOUReportArchived: false,
                iouReportOwnerLogin: undefined,
                mergeTransactionID,
                mergeTransaction,
                targetTransaction,
                transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction, [otherTransaction.transactionID]: otherTransaction},
                sourceTransaction,
                sourceIOUActionThreadReport: undefined,
                targetTransactionThreadReport: {reportID: 'target-report-456'},
                targetTransactionThreadParentReport: undefined,
                reportPolicyTags: undefined,
                allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID, targetViolations, sourceViolations),
                policy: undefined,
                policyTags: undefined,
                policyCategories: undefined,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                selfDMReport: undefined,
                selfDMReportActions: undefined,
                isTrackIntentUser: false,
                sourceTransactionThreadReportActions: undefined,
                sourceIOUAction: undefined,
                sourceActionIOUReport: undefined,
                sourceActionChatReport: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then: The source report should NOT be deleted (should still exist)
            const updatedSourceReport = await new Promise<Report | null>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report ?? null);
                    },
                });
            });

            expect(updatedSourceReport).toEqual(sourceReport);
            expect(updatedSourceReport?.reportID).toBe(sourceReport.reportID);

            // And: Its parent report preview action should not be removed since the source report wasn't deleted
            const updatedParentReportActions = await new Promise<ReportActions | null>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val ?? null);
                    },
                });
            });

            expect(updatedParentReportActions?.[parentReportActionID]).toBeTruthy();
        });

        it('should delete the source transaction thread regardless of whether there are visible comments in the thread', async () => {
            // Given: A source transaction that is one of multiple transactions in its report
            const chatReportID = 'chat-report-123';
            const sourceReportID = 'source-report-123';
            const previewActionID = 'preview-action-123';
            const chatReport: Report = {
                ...createRandomReport(0, undefined),
                policyID: CONST.POLICY.ID_FAKE,
                parentReportID: undefined,
                parentReportActionID: undefined,
                reportID: chatReportID,
                type: 'chat',
            };
            let previewAction: OnyxEntry<ReportAction> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                reportActionID: previewActionID,
                childMoneyRequestCount: 2,
                childVisibleActionCount: 0,
                originalMessage: {linkedReportID: sourceReportID},
            };
            const sourceReport = {
                ...createExpenseReport(1),
                reportID: 'source-report-123',
                chatReportID: chatReport.reportID,
            };
            const targetTransaction = {
                ...createRandomTransaction(1),
                transactionID: 'target123',
                reportID: 'target-report-456',
            };
            const sourceTransaction = {
                ...createRandomTransaction(2),
                transactionID: 'source456',
                reportID: sourceReport.reportID,
            };
            const otherTransaction = {
                ...createRandomTransaction(3),
                transactionID: 'other789',
                reportID: sourceReport.reportID,
            };
            const mergeTransaction = {
                ...createRandomMergeTransaction(1),
                targetTransactionID: 'target123',
                sourceTransactionID: 'source456',
                reportID: 'target-report-456',
            };
            const mergeTransactionID = 'merge789';

            let sourceIOUAction: OnyxEntry<ReportAction> = {
                reportActionID: 'source-action-123',
                reportID: sourceReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2024-01-01 12:00:00',
                originalMessage: {
                    IOUTransactionID: sourceTransaction.transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                } as OriginalMessageIOU,
                message: [{type: 'TEXT', text: 'Test IOU message'}],
            };
            const targetViolations: TransactionViolation[] = [];
            const sourceViolations: TransactionViolation[] = [];

            // Set up initial state
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${otherTransaction.transactionID}`, otherTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`, sourceReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReport.reportID}`, {[sourceIOUAction.reportActionID]: sourceIOUAction});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, {[previewAction.reportActionID]: previewAction});
            await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);

            const thread = buildTransactionThread(sourceIOUAction, sourceReport, TEST_ACCOUNT_ID);

            expect(thread.participants).toEqual({
                [TEST_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.ADMIN},
            });

            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(thread.participants ?? {}).map(Number);
            jest.advanceTimersByTime(10);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: thread.reportID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                participants,
                personalDetails: allPersonalDetails,
                newReportObject: thread,
                parentReportActionID: sourceIOUAction.reportActionID,
                currentUserAccountID: TEST_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            let transactionThreadReportActions: OnyxEntry<ReportActions>;
            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`,
                callback: (val) => (transactionThreadReportActions = val),
            });

            await waitForBatchedUpdates();

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeTruthy();
                        resolve();
                    },
                });
            });

            jest.advanceTimersByTime(10);

            // When a comment is added
            addComment({
                report: thread,
                notifyReportID: thread.reportID,
                ancestors: [
                    {report: sourceReport, reportAction: sourceIOUAction, shouldDisplayNewMarker: false},
                    {report: chatReport, reportAction: previewAction, shouldDisplayNewMarker: false},
                ],
                text: 'test comment',
                timezoneParam: CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: TEST_ACCOUNT_ID,
                delegateAccountID: undefined,
                conciergeReportID: undefined,
            });
            await waitForBatchedUpdates();

            // Then the report should have 2 actions
            expect(Object.values(transactionThreadReportActions ?? {}).length).toBe(2);

            sourceIOUAction = getReportAction(sourceReport.reportID, sourceIOUAction.reportActionID);
            previewAction = getReportAction(chatReport.reportID, previewActionID);
            expect(sourceIOUAction?.childVisibleActionCount).toBe(1);
            expect(previewAction?.childVisibleActionCount).toBe(1);

            await waitForBatchedUpdates();

            mockFetch?.pause?.();

            // When: The merge request is executed
            mergeTransactionRequest({
                translate: TestHelper.translateLocal,
                isVendorMatchingBetaEnabled: false,
                isSourceActionIOUReportArchived: false,
                iouReportOwnerLogin: undefined,
                mergeTransactionID,
                mergeTransaction,
                targetTransaction,
                transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction, [otherTransaction.transactionID]: otherTransaction},
                sourceTransaction,
                sourceIOUActionThreadReport: thread,
                targetTransactionThreadReport: {reportID: 'target-report-456'},
                targetTransactionThreadParentReport: undefined,
                reportPolicyTags: undefined,
                allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID, targetViolations, sourceViolations),
                policy: undefined,
                policyTags: undefined,
                policyCategories: undefined,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                selfDMReport: undefined,
                selfDMReportActions: undefined,
                isTrackIntentUser: false,
                sourceTransactionThreadReportActions: undefined,
                sourceIOUAction,
                sourceActionIOUReport: sourceReport,
                sourceActionChatReport: chatReport,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // Then we expect the reportPreview to update with new childVisibleActionCount
            previewAction = getReportPreviewReportAction(chatReport.reportID, sourceReport.reportID) ?? undefined;
            expect(previewAction).toBeTruthy();
            expect(previewAction?.childVisibleActionCount).toEqual(0);
            expect(previewAction?.childCommenterCount).toEqual(0);

            // Then the transaction thread report should be ready to be deleted
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.reportID).toBeFalsy();
                        resolve();
                    },
                });
            });

            // When we resume
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then we expect the reportPreview to update with new childVisibleActionCount
            previewAction = getReportPreviewReportAction(chatReport.reportID, sourceReport.reportID) ?? undefined;
            expect(previewAction).toBeTruthy();
            expect(previewAction?.childVisibleActionCount).toEqual(0);
            expect(previewAction?.childCommenterCount).toEqual(0);

            // Then the transaction thread report should be deleted
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeFalsy();
                        resolve();
                    },
                });
            });
        });

        it('should delete the transaction thread of the source unreported transaction', async () => {
            // Given: A source transaction that is one of multiple transactions in its report
            const selfDMReportID = 'selfDM-report-123';
            const selfDMReport = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: selfDMReportID,
            };
            const targetTransaction = {
                ...createRandomTransaction(1),
                transactionID: 'target123',
                reportID: 'target-report-456',
            };
            const sourceTransaction = {
                ...createRandomTransaction(2),
                transactionID: 'source456',
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const mergeTransaction = {
                ...createRandomMergeTransaction(1),
                targetTransactionID: 'target123',
                sourceTransactionID: 'source456',
                reportID: 'target-report-456',
            };
            const mergeTransactionID = 'merge789';

            const sourceIOUAction: ReportAction = {
                reportActionID: 'source-action-123',
                reportID: selfDMReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2024-01-01 12:00:00',
                originalMessage: {
                    IOUTransactionID: sourceTransaction.transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                } as OriginalMessageIOU,
                message: [{type: 'TEXT', text: 'Test IOU message'}],
            };
            const targetViolations: TransactionViolation[] = [];
            const sourceViolations: TransactionViolation[] = [];

            // Set up initial state
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {[sourceIOUAction.reportActionID]: sourceIOUAction});
            await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);

            const thread = buildTransactionThread(sourceIOUAction, selfDMReport, TEST_ACCOUNT_ID);

            expect(thread.participants).toEqual({
                [TEST_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.ADMIN},
            });

            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(thread.participants ?? {}).map(Number);
            jest.advanceTimersByTime(10);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: thread.reportID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                participants,
                personalDetails: allPersonalDetails,
                newReportObject: thread,
                parentReportActionID: sourceIOUAction.reportActionID,
                currentUserAccountID: TEST_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeTruthy();
                        resolve();
                    },
                });
            });

            mockFetch?.pause?.();

            // When: The merge request is executed
            mergeTransactionRequest({
                translate: TestHelper.translateLocal,
                isVendorMatchingBetaEnabled: false,
                isSourceActionIOUReportArchived: false,
                iouReportOwnerLogin: undefined,
                mergeTransactionID,
                mergeTransaction,
                targetTransaction,
                transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction},
                sourceTransaction,
                sourceIOUActionThreadReport: thread,
                targetTransactionThreadReport: {reportID: 'target-report-456'},
                targetTransactionThreadParentReport: undefined,
                reportPolicyTags: undefined,
                allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID, targetViolations, sourceViolations),
                policy: undefined,
                policyTags: undefined,
                policyCategories: undefined,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                selfDMReport,
                selfDMReportActions: undefined,
                isTrackIntentUser: false,
                sourceTransactionThreadReportActions: undefined,
                sourceIOUAction: undefined,
                sourceActionIOUReport: undefined,
                sourceActionChatReport: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // Then the transaction thread report should be ready to be deleted
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.reportID).toBeFalsy();
                        resolve();
                    },
                });
            });

            // When we resume
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the transaction thread report should be deleted
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeFalsy();
                        resolve();
                    },
                });
            });
        });

        /* eslint-disable rulesdir/no-multiple-api-calls -- Each it callback independently spies on API.write once; the rule's ancestor token scan combines otherwise independent tests. */
        it('should delete the passed source IOU action thread report on the self-DM merge path', async () => {
            // Given: An unreported (tracked) source transaction whose IOU action lives in the self-DM report and
            // whose transaction thread report + report actions are passed in by the confirmation page.
            const selfDMReportID = 'selfDM-report-123';
            const targetReportID = 'target-report-456';
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: selfDMReportID,
            };
            const targetTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'target123',
                reportID: targetReportID,
            };
            const sourceTransaction: Transaction = {
                ...createRandomTransaction(2),
                transactionID: 'source456',
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const mergeTransaction: MergeTransactionType = {
                ...createRandomMergeTransaction(1),
                targetTransactionID: targetTransaction.transactionID,
                sourceTransactionID: sourceTransaction.transactionID,
                reportID: targetReportID,
            };
            const mergeTransactionID = 'merge789';
            const sourceTransactionThreadID = 'source-thread-123';

            const sourceIOUAction: ReportAction = {
                reportActionID: 'source-action-123',
                reportID: selfDMReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2024-01-01 12:00:00',
                originalMessage: {
                    IOUTransactionID: sourceTransaction.transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                } as OriginalMessageIOU,
                childReportID: sourceTransactionThreadID,
                message: [{type: 'TEXT', text: 'Test IOU message'}],
            };
            const selfDMReportActions: ReportActions = {[sourceIOUAction.reportActionID]: sourceIOUAction};
            const sourceIOUActionThreadReport: Report = {
                ...createRandomReport(3, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: sourceTransactionThreadID,
                parentReportID: selfDMReportID,
                parentReportActionID: sourceIOUAction.reportActionID,
            };
            const sourceTransactionThreadReportActions: ReportActions = {
                threadAction1: {...createRandomReportAction(1), reportID: sourceTransactionThreadID},
            };

            // The thread report cached in Onyx is deliberately different from the one passed in below, so the
            // assertions prove the passed-in report wins over the getAllReports() fallback.
            const cachedSourceIOUActionThreadReport: Report = {
                ...createRandomReport(4, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: sourceTransactionThreadID,
                parentReportID: 'stale-parent-report',
                parentReportActionID: 'stale-parent-action',
            };

            // Set up initial state
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, selfDMReportActions);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceTransactionThreadID}`, cachedSourceIOUActionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);
            await waitForBatchedUpdates();

            const writeSpy = jest.spyOn(API, 'write');

            mockFetch?.pause?.();

            // When: The merge request is executed for the unreported source transaction
            mergeTransactionRequest({
                translate: TestHelper.translateLocal,
                isVendorMatchingBetaEnabled: false,
                isSourceActionIOUReportArchived: false,
                iouReportOwnerLogin: undefined,
                mergeTransactionID,
                mergeTransaction,
                targetTransaction,
                transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction},
                sourceTransaction,
                sourceIOUActionThreadReport,
                targetTransactionThreadReport: {reportID: targetReportID},
                targetTransactionThreadParentReport: undefined,
                reportPolicyTags: undefined,
                allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID),
                policy: undefined,
                policyTags: undefined,
                policyCategories: undefined,
                currentUserAccountIDParam: TEST_ACCOUNT_ID,
                currentUserEmailParam: TEST_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                selfDMReport,
                selfDMReportActions,
                isTrackIntentUser: false,
                sourceTransactionThreadReportActions,
                sourceIOUAction: undefined,
                sourceActionIOUReport: undefined,
                sourceActionChatReport: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // Then: The passed thread report is marked for deletion on success and restored on failure, using the
            // passed report + report actions rather than the stale cached report the fallback would pick.
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_TRANSACTION,
                expect.anything(),
                expect.objectContaining({
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceTransactionThreadID}`,
                            value: null,
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceTransactionThreadID}`,
                            value: sourceIOUActionThreadReport,
                        }),
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceTransactionThreadID}`,
                            value: sourceTransactionThreadReportActions,
                        }),
                    ]),
                }),
            );

            // And: The self-DM report is the chat report whose IOU action is cleaned up
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_TRANSACTION,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`})]),
                }),
            );

            writeSpy.mockRestore();
        });

        it('should use the passed sourceIOUActionThreadReport when cleaning up the source transaction thread', async () => {
            // Given: A source expense in an expense report whose IOU action has a transaction thread, merged into
            // the target report (so the source thread must be cleaned up).
            const targetReportID = 'target-report-456';
            const sourceReportID = 'source-report-123';
            const sourceThreadID = 'source-thread-123';
            const targetTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'target123',
                reportID: targetReportID,
            };
            const sourceExpenseReport: Report = {
                ...createExpenseReport(1),
                reportID: sourceReportID,
            };
            const sourceTransaction: Transaction = {
                ...createRandomTransaction(2),
                transactionID: 'source456',
                reportID: sourceReportID,
            };
            const mergeTransaction: MergeTransactionType = {
                ...createRandomMergeTransaction(1),
                targetTransactionID: targetTransaction.transactionID,
                sourceTransactionID: sourceTransaction.transactionID,
                reportID: targetReportID,
            };
            const mergeTransactionID = 'merge789';

            const sourceIOUAction: ReportAction = {
                reportActionID: 'source-action-123',
                reportID: sourceReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2024-01-01 12:00:00',
                originalMessage: {
                    IOUTransactionID: sourceTransaction.transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                } as OriginalMessageIOU,
                childReportID: sourceThreadID,
                message: [{type: 'TEXT', text: 'Test IOU message'}],
            };
            const sourceIOUActionThreadReport: Report = {
                ...createRandomReport(3, CONST.REPORT.CHAT_TYPE.INVOICE),
                reportID: sourceThreadID,
                parentReportID: sourceReportID,
                parentReportActionID: sourceIOUAction.reportActionID,
            };
            const sourceTransactionThreadReportActions: ReportActions = {
                threadAction1: {...createRandomReportAction(1), reportID: sourceThreadID},
            };

            // The thread report cached in Onyx is deliberately different from the one passed in below, so the
            // assertions prove the passed-in report wins over the getAllReports() fallback.
            const cachedSourceIOUActionThreadReport: Report = {
                ...createRandomReport(4, CONST.REPORT.CHAT_TYPE.INVOICE),
                reportID: sourceThreadID,
                parentReportID: 'stale-parent-report',
                parentReportActionID: 'stale-parent-action',
            };

            // Set up initial state
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetReportID}`, {reportID: targetReportID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`, sourceExpenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReportID}`, {[sourceIOUAction.reportActionID]: sourceIOUAction});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceThreadID}`, cachedSourceIOUActionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${mergeTransactionID}`, mergeTransaction);
            await waitForBatchedUpdates();

            const writeSpy = jest.spyOn(API, 'write');

            mockFetch?.pause?.();

            // When: The merge request is executed
            mergeTransactionRequest({
                translate: TestHelper.translateLocal,
                isVendorMatchingBetaEnabled: false,
                isSourceActionIOUReportArchived: false,
                iouReportOwnerLogin: undefined,
                mergeTransactionID,
                mergeTransaction,
                targetTransaction,
                transactionsOfDeletableReportCollection: {[sourceTransaction.transactionID]: sourceTransaction},
                sourceTransaction,
                sourceIOUActionThreadReport,
                targetTransactionThreadReport: {reportID: targetReportID},
                targetTransactionThreadParentReport: undefined,
                reportPolicyTags: undefined,
                allTransactionViolations: createAllTransactionViolations(targetTransaction.transactionID, sourceTransaction.transactionID),
                policy: undefined,
                policyTags: undefined,
                policyCategories: undefined,
                currentUserAccountIDParam: TEST_ACCOUNT_ID,
                currentUserEmailParam: TEST_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                selfDMReport: undefined,
                selfDMReportActions: undefined,
                isTrackIntentUser: false,
                sourceTransactionThreadReportActions,
                sourceIOUAction,
                sourceActionIOUReport: sourceExpenseReport,
                sourceActionChatReport: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // Then: The passed thread report is marked for deletion on success and restored on failure, using the
            // passed report + report actions rather than the stale cached report the fallback would pick.
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_TRANSACTION,
                expect.anything(),
                expect.objectContaining({
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceThreadID}`,
                            value: null,
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceThreadID}`,
                            value: sourceIOUActionThreadReport,
                        }),
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceThreadID}`,
                            value: sourceTransactionThreadReportActions,
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
        /* eslint-enable rulesdir/no-multiple-api-calls */
    });
});

describe('getTransactionsForMerging', () => {
    beforeEach(() => {
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    it('should do nothing when the target transaction has no transactionID', async () => {
        // Given a target transaction with an empty transactionID
        const targetTransaction = {...createRandomTransaction(0), transactionID: ''} as Transaction;

        // When we request merge candidates for it (offline path, which would otherwise write eligible transactions locally)
        getTransactionsForMerging({
            isOffline: true,
            targetTransaction,
            transactions: {},
            reportTransactions: [],
            policy: undefined,
            report: undefined,
            currentUserLogin: undefined,
            rules: undefined,
            personalDetails: undefined,
        });
        await waitForBatchedUpdates();

        // Then no merge transaction entry is written for the empty key. The empty transactionID resolves
        // to the collection root key, and reading an empty collection returns an empty object.
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
        expect(mergeTransaction).toEqual({});
    });

    it('should allow admin to see cash candidates from another open draft report in the same workspace (offline)', async () => {
        // Given an admin user and two open draft expense reports in the same workspace
        const adminLogin = 'admin@test.com';
        const submitterAccountID = 42;

        const policy = {
            ...createRandomPolicy(1),
            id: 'workspace-1',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
        };

        const targetReport = {
            ...createExpenseReport(1),
            reportID: 'target-report-1',
            policyID: 'workspace-1',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const otherDraftReport = {
            ...createExpenseReport(2),
            reportID: 'other-report-2',
            policyID: 'workspace-1',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        // Card expense (target) on the first report
        const targetTransaction = {
            ...createRandomTransaction(1),
            transactionID: 'card-tx-1',
            reportID: 'target-report-1',
            // Make it a card transaction by giving it a cardNumber
            cardNumber: '1234',
            bank: undefined,
        };

        // Cash expense candidate on the other draft report
        const candidateTransaction = {
            ...createRandomTransaction(2),
            transactionID: 'cash-tx-2',
            reportID: 'other-report-2',
            // Cash: no cardNumber, bank, or managedCard
            cardNumber: undefined,
            bank: undefined,
            managedCard: false,
            amount: 500,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`, targetReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${otherDraftReport.reportID}`, otherDraftReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`]: targetTransaction,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${candidateTransaction.transactionID}`]: candidateTransaction,
        };
        const allPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
        };

        // When the admin requests merge candidates offline
        const allReports = {
            [`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`]: targetReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${otherDraftReport.reportID}`]: otherDraftReport,
        };

        getTransactionsForMerging({
            isOffline: true,
            targetTransaction,
            transactions: allTransactions,
            reportTransactions: [],
            policy,
            report: targetReport,
            currentUserLogin: adminLogin,
            rules: undefined,
            allPolicies,
            allReports,
            personalDetails: undefined,
        });
        await waitForBatchedUpdates();

        // Then the cash candidate from the other draft report appears in eligible transactions
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
        expect(mergeTransaction?.eligibleTransactions?.some((t) => t.transactionID === candidateTransaction.transactionID)).toBe(true);
    });

    it('should allow admin to see cash candidates from a submitted report pending final approval in the same workspace (offline)', async () => {
        // Given an admin user, an open draft report, and a submitted report awaiting approval in the same workspace
        const adminLogin = 'admin@test.com';
        const submitterAccountID = 42;

        const policy = {
            ...createRandomPolicy(1),
            id: 'workspace-1',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
        };

        const targetReport = {
            ...createExpenseReport(1),
            reportID: 'target-report-1',
            policyID: 'workspace-1',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const submittedReport = {
            ...createExpenseReport(2),
            reportID: 'submitted-report-2',
            policyID: 'workspace-1',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        const targetTransaction = {
            ...createRandomTransaction(1),
            transactionID: 'card-tx-1',
            reportID: 'target-report-1',
            cardNumber: '1234',
            bank: undefined,
        };

        const candidateTransaction = {
            ...createRandomTransaction(2),
            transactionID: 'cash-tx-2',
            reportID: 'submitted-report-2',
            cardNumber: undefined,
            bank: undefined,
            managedCard: false,
            amount: 500,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`, targetReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${submittedReport.reportID}`, submittedReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`]: targetTransaction,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${candidateTransaction.transactionID}`]: candidateTransaction,
        };
        const allPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
        };
        const allReports = {
            [`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`]: targetReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${submittedReport.reportID}`]: submittedReport,
        };

        // When the admin requests merge candidates offline
        getTransactionsForMerging({
            isOffline: true,
            targetTransaction,
            transactions: allTransactions,
            reportTransactions: [],
            policy,
            report: targetReport,
            currentUserLogin: adminLogin,
            rules: undefined,
            allPolicies,
            allReports,
            personalDetails: undefined,
        });
        await waitForBatchedUpdates();

        // Then the cash candidate from the submitted report appears in eligible transactions, because admins can still edit reports before final approval
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
        expect(mergeTransaction?.eligibleTransactions?.some((t) => t.transactionID === candidateTransaction.transactionID)).toBe(true);
    });

    it('should NOT allow admin to see candidates from another workspace where they are not an admin (offline)', async () => {
        // Given an admin in workspace-1 but only a member in workspace-2
        const adminLogin = 'admin@test.com';
        const submitterAccountID = 42;

        const adminPolicy = {
            ...createRandomPolicy(1),
            id: 'workspace-1',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
        };
        const memberPolicy = {
            ...createRandomPolicy(2),
            id: 'workspace-2',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
        };

        const targetReport = {
            ...createExpenseReport(1),
            reportID: 'admin-report-1',
            policyID: 'workspace-1',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const otherWorkspaceReport = {
            ...createExpenseReport(2),
            reportID: 'member-report-2',
            policyID: 'workspace-2',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        const targetTransaction = {
            ...createRandomTransaction(1),
            transactionID: 'card-tx-a',
            reportID: 'admin-report-1',
            cardNumber: '1234',
            bank: undefined,
        };

        const candidateTransaction = {
            ...createRandomTransaction(2),
            transactionID: 'cash-tx-b',
            reportID: 'member-report-2',
            cardNumber: undefined,
            bank: undefined,
            managedCard: false,
            amount: 500,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`, targetReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${otherWorkspaceReport.reportID}`, otherWorkspaceReport);
        await waitForBatchedUpdates();

        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`]: targetTransaction,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${candidateTransaction.transactionID}`]: candidateTransaction,
        };
        const allPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}${adminPolicy.id}`]: adminPolicy,
            [`${ONYXKEYS.COLLECTION.POLICY}${memberPolicy.id}`]: memberPolicy,
        };

        const allReports = {
            [`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`]: targetReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${otherWorkspaceReport.reportID}`]: otherWorkspaceReport,
        };

        getTransactionsForMerging({
            isOffline: true,
            targetTransaction,
            transactions: allTransactions,
            reportTransactions: [],
            policy: adminPolicy,
            report: targetReport,
            currentUserLogin: adminLogin,
            rules: undefined,
            allPolicies,
            allReports,
            personalDetails: undefined,
        });
        await waitForBatchedUpdates();

        // Then the candidate from the non-admin workspace is NOT in the eligible list
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
        expect(mergeTransaction?.eligibleTransactions?.some((t) => t.transactionID === candidateTransaction.transactionID)).toBe(false);
    });

    it('should exclude candidates when their policy is missing from the local cache (offline)', async () => {
        // Given an admin with a candidate whose policy is not cached locally
        const adminLogin = 'admin@test.com';
        const submitterAccountID = 42;

        const adminPolicy = {
            ...createRandomPolicy(1),
            id: 'workspace-known',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
        };

        const targetReport = {
            ...createExpenseReport(1),
            reportID: 'known-report',
            policyID: 'workspace-known',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const unknownPolicyReport = {
            ...createExpenseReport(2),
            reportID: 'unknown-policy-report',
            policyID: 'workspace-unknown',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        const targetTransaction = {
            ...createRandomTransaction(1),
            transactionID: 'card-tx-known',
            reportID: 'known-report',
            cardNumber: '9999',
            bank: undefined,
        };
        const candidateTransaction = {
            ...createRandomTransaction(2),
            transactionID: 'cash-tx-unknown',
            reportID: 'unknown-policy-report',
            cardNumber: undefined,
            bank: undefined,
            managedCard: false,
            amount: 300,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`, targetReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${unknownPolicyReport.reportID}`, unknownPolicyReport);
        await waitForBatchedUpdates();

        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`]: targetTransaction,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${candidateTransaction.transactionID}`]: candidateTransaction,
        };
        // workspace-unknown is intentionally absent from the local policy cache
        const allPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}${adminPolicy.id}`]: adminPolicy,
        };

        const allReports = {
            [`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`]: targetReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${unknownPolicyReport.reportID}`]: unknownPolicyReport,
        };

        getTransactionsForMerging({
            isOffline: true,
            targetTransaction,
            transactions: allTransactions,
            reportTransactions: [],
            policy: adminPolicy,
            report: targetReport,
            currentUserLogin: adminLogin,
            rules: undefined,
            allPolicies,
            allReports,
            personalDetails: undefined,
        });
        await waitForBatchedUpdates();

        // Then the candidate from the uncached workspace is excluded rather than allowed
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
        expect(mergeTransaction?.eligibleTransactions?.some((t) => t.transactionID === candidateTransaction.transactionID)).toBe(false);
    });

    it('should limit manager (non-admin approver) to same-report candidates on processing reports (offline)', async () => {
        // Given a manager (not admin) reviewing a processing report
        const managerLogin = 'manager@test.com';
        const managerAccountID = 99;
        const submitterAccountID = 42;

        // Set the session so module-level currentUserAccountID resolves to the manager
        await Onyx.set(ONYXKEYS.SESSION, {email: managerLogin, accountID: managerAccountID});
        await waitForBatchedUpdates();

        const policy = {
            ...createRandomPolicy(1),
            id: 'workspace-manager',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
        };

        const processingReport = {
            ...createExpenseReport(1),
            reportID: 'processing-report',
            policyID: 'workspace-manager',
            ownerAccountID: submitterAccountID,
            managerID: managerAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        const otherOpenReport = {
            ...createExpenseReport(2),
            reportID: 'other-open-report',
            policyID: 'workspace-manager',
            ownerAccountID: submitterAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        const targetTransaction = {
            ...createRandomTransaction(1),
            transactionID: 'card-tx-mgr',
            reportID: 'processing-report',
            cardNumber: '5678',
            bank: undefined,
        };
        const sameReportCandidate = {
            ...createRandomTransaction(2),
            transactionID: 'cash-tx-same',
            reportID: 'processing-report',
            cardNumber: undefined,
            bank: undefined,
            managedCard: false,
            amount: 400,
        };
        const otherReportCandidate = {
            ...createRandomTransaction(3),
            transactionID: 'cash-tx-other',
            reportID: 'other-open-report',
            cardNumber: undefined,
            bank: undefined,
            managedCard: false,
            amount: 600,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sameReportCandidate.transactionID}`, sameReportCandidate);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${otherReportCandidate.transactionID}`, otherReportCandidate);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${processingReport.reportID}`, processingReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${otherOpenReport.reportID}`, otherOpenReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`]: targetTransaction,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${sameReportCandidate.transactionID}`]: sameReportCandidate,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${otherReportCandidate.transactionID}`]: otherReportCandidate,
        };
        const allPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
        };

        const allReports = {
            [`${ONYXKEYS.COLLECTION.REPORT}${processingReport.reportID}`]: processingReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${otherOpenReport.reportID}`]: otherOpenReport,
        };

        getTransactionsForMerging({
            isOffline: true,
            targetTransaction,
            transactions: allTransactions,
            reportTransactions: [targetTransaction, sameReportCandidate],
            policy,
            report: processingReport,
            currentUserLogin: managerLogin,
            rules: undefined,
            allPolicies,
            allReports,
            personalDetails: undefined,
        });
        await waitForBatchedUpdates();

        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
        // Same-report candidate is included; cross-report candidate is excluded for a non-admin manager
        expect(mergeTransaction?.eligibleTransactions?.some((t) => t.transactionID === sameReportCandidate.transactionID)).toBe(true);
        expect(mergeTransaction?.eligibleTransactions?.some((t) => t.transactionID === otherReportCandidate.transactionID)).toBe(false);
    });

    it('should include candidates from other draft reports for admin who is also the submitter (treated as submitter)', async () => {
        // Given an admin who is also the report owner (submitter), they go through the submitter path
        const adminLogin = 'admin-owner@test.com';
        const adminAccountID = 7;

        // Set the session so module-level currentUserAccountID resolves to the admin/submitter
        await Onyx.set(ONYXKEYS.SESSION, {email: adminLogin, accountID: adminAccountID});
        await waitForBatchedUpdates();

        const policy = {
            ...createRandomPolicy(1),
            id: 'workspace-self',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
        };

        const ownReport = {
            ...createExpenseReport(1),
            reportID: 'own-report',
            policyID: 'workspace-self',
            ownerAccountID: adminAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const otherOwnDraftReport = {
            ...createExpenseReport(2),
            reportID: 'own-other-report',
            policyID: 'workspace-self',
            ownerAccountID: adminAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        const targetTransaction = {
            ...createRandomTransaction(1),
            transactionID: 'self-card-tx',
            reportID: 'own-report',
            cardNumber: '1111',
            bank: undefined,
        };
        const candidateTransaction = {
            ...createRandomTransaction(2),
            transactionID: 'self-cash-tx',
            reportID: 'own-other-report',
            cardNumber: undefined,
            bank: undefined,
            managedCard: false,
            amount: 250,
        };

        // Set individual transactions in Onyx so the offline filter can access them
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`, targetTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${candidateTransaction.transactionID}`, candidateTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${ownReport.reportID}`, ownReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${otherOwnDraftReport.reportID}`, otherOwnDraftReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${targetTransaction.transactionID}`]: targetTransaction,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${candidateTransaction.transactionID}`]: candidateTransaction,
        };
        const allPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
        };

        // Session matches the report ownerAccountID so this is treated as the submitter path
        const allReports = {
            [`${ONYXKEYS.COLLECTION.REPORT}${ownReport.reportID}`]: ownReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${otherOwnDraftReport.reportID}`]: otherOwnDraftReport,
        };

        getTransactionsForMerging({
            isOffline: true,
            targetTransaction,
            transactions: allTransactions,
            reportTransactions: [],
            policy,
            report: ownReport,
            currentUserLogin: adminLogin,
            rules: undefined,
            allPolicies,
            allReports,
            personalDetails: undefined,
        });
        await waitForBatchedUpdates();

        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
        expect(mergeTransaction?.eligibleTransactions?.some((t) => t.transactionID === candidateTransaction.transactionID)).toBe(true);
    });

    it('builds the eligible list from reportTransactions when a workspace approver merges from a report they did not submit', async () => {
        // Given a non-admin workspace approver reviewing a report submitted by someone else (TEST_ACCOUNT_ID
        // is the signed-in user for this file, so ownerAccountID must differ from it for isCurrentUserSubmitter to be false)
        const policy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), role: CONST.POLICY.ROLE.USER};
        const report = {...createRandomReport(1), ownerAccountID: TEST_ACCOUNT_ID + 1, managerID: TEST_ACCOUNT_ID};
        const targetTransaction = {...createRandomTransaction(1), reportID: report.reportID, managedCard: false, cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME, amount: 1000};
        const eligibleTransaction = {...createRandomTransaction(2), reportID: report.reportID, managedCard: false, cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME, amount: 2000};
        const pendingDeleteTransaction = {
            ...createRandomTransaction(3),
            reportID: report.reportID,
            managedCard: false,
            cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            amount: 3000,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        };

        // When we request merge candidates, passing the report's already-loaded transactions via reportTransactions
        // (the collect/control workspace path no longer falls back to the deprecated getReportTransactions global lookup)
        getTransactionsForMerging({
            isOffline: false,
            targetTransaction,
            transactions: {},
            reportTransactions: [targetTransaction, eligibleTransaction, pendingDeleteTransaction],
            policy,
            report,
            currentUserLogin: 'approver@example.com',
            rules: undefined,
            personalDetails: undefined,
        });
        await waitForBatchedUpdates();

        // Then the eligible list is built from reportTransactions: it excludes the target transaction itself and the
        // pending-delete transaction, keeping only the transaction that is actually eligible for merge
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
        expect(mergeTransaction?.eligibleTransactions).toStrictEqual([eligibleTransaction]);
    });

    describe('when online', () => {
        const SUBMITTER_ACCOUNT_ID = TEST_ACCOUNT_ID + 1;
        const OTHER_SUBMITTER_ACCOUNT_ID = TEST_ACCOUNT_ID + 2;
        const adminPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: 'workspace-online', role: CONST.POLICY.ROLE.ADMIN};

        const buildCashExpense = (transactionID: string, reportID: string): Transaction => ({
            ...createRandomTransaction(1),
            transactionID,
            reportID,
            amount: 1000,
            managedCard: false,
            cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            cardNumber: undefined,
            bank: undefined,
        });

        const buildOpenReport = (reportID: string, ownerAccountID: number): Report => ({
            ...createExpenseReport(1),
            reportID,
            policyID: adminPolicy.id,
            ownerAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });

        const buildUnreportedCardExpense = (transactionID: string, cardID: number): Transaction => ({
            ...buildCashExpense(transactionID, CONST.REPORT.UNREPORTED_REPORT_ID),
            managedCard: true,
            cardID,
        });

        const OWN_CARD_ID = 1;
        const MEMBER_CARD_ID = 2;
        const cards: CardList = {
            [OWN_CARD_ID]: {...createRandomCard(OWN_CARD_ID), accountID: TEST_ACCOUNT_ID},
            [MEMBER_CARD_ID]: {...createRandomCard(MEMBER_CARD_ID), accountID: SUBMITTER_ACCOUNT_ID},
        };

        let readSpy: jest.SpyInstance;

        beforeEach(() => {
            // The server never answers here, so anything saved comes from the expenses on the device
            readSpy = jest.spyOn(API, 'read').mockImplementation(() => {});
        });

        afterEach(() => {
            readSpy.mockRestore();
        });

        const getPreviewedIDs = async (targetTransaction: Transaction, candidates: Transaction[], reports: Report[] = [], cardList?: CardList, isOffline = false) => {
            getTransactionsForMerging({
                isOffline,
                targetTransaction,
                transactions: Object.fromEntries([targetTransaction, ...candidates].map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction])),
                reportTransactions: [],
                policy: reports.length ? adminPolicy : undefined,
                report: reports.find((report) => report.reportID === targetTransaction.reportID),
                currentUserLogin: 'admin@test.com',
                currentUserAccountID: TEST_ACCOUNT_ID,
                cardList,
                rules: undefined,
                personalDetails: undefined,
                allPolicies: {[`${ONYXKEYS.COLLECTION.POLICY}${adminPolicy.id}`]: adminPolicy},
                allReports: Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report])),
            });
            await waitForBatchedUpdates();

            const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${targetTransaction.transactionID}`);
            return mergeTransaction?.eligibleTransactions?.map((transaction) => transaction.transactionID);
        };

        it('should show the expenses on the device before the server answers, and still ask the server', async () => {
            // Given an unreported expense and another one that is already on the device
            const targetTransaction = buildCashExpense('target', CONST.REPORT.UNREPORTED_REPORT_ID);
            const candidate = buildCashExpense('candidate', CONST.REPORT.UNREPORTED_REPORT_ID);

            // When we request merge candidates
            const previewedIDs = await getPreviewedIDs(targetTransaction, [candidate]);

            // Then the local expense is listed right away and the full list is still requested once
            expect(previewedIDs).toEqual(['candidate']);
            expect(readSpy).toHaveBeenCalledTimes(1);
            expect(readSpy).toHaveBeenCalledWith(READ_COMMANDS.GET_TRANSACTIONS_FOR_MERGING, {transactionID: 'target'}, expect.anything());
        });

        it("should mark the list as a preview until the server's response is applied", async () => {
            // Given a list built from the expenses on the device
            const targetTransaction = buildCashExpense('target', CONST.REPORT.UNREPORTED_REPORT_ID);
            await getPreviewedIDs(targetTransaction, [buildCashExpense('candidate', CONST.REPORT.UNREPORTED_REPORT_ID)]);
            const mergeTransactionKey = `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}target` as const;
            expect((await getOnyxValue(mergeTransactionKey))?.isEligibleTransactionsPreview).toBe(true);

            // When the server answers successfully
            readSpy.mockImplementation((command: string, params: unknown, onyxData: {successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.MERGE_TRANSACTION>>}) => {
                Onyx.update(onyxData.successData);
            });
            await getPreviewedIDs(targetTransaction, [buildCashExpense('candidate', CONST.REPORT.UNREPORTED_REPORT_ID)]);

            // Then the list counts as confirmed, so the user can continue with it
            expect((await getOnyxValue(mergeTransactionKey))?.isEligibleTransactionsPreview).toBeUndefined();
        });

        it('should save the full list without marking it as a preview when offline', async () => {
            // Given a preview that hides a member's unreported card expense from an admin
            const targetTransaction = buildCashExpense('target', CONST.REPORT.UNREPORTED_REPORT_ID);
            const candidates = [buildUnreportedCardExpense('own-card', OWN_CARD_ID), buildUnreportedCardExpense('member-card', MEMBER_CARD_ID)];
            await getPreviewedIDs(targetTransaction, candidates, [], cards);

            // When the list is built again after the connection drops
            const offlineIDs = await getPreviewedIDs(targetTransaction, candidates, [], cards, true);

            // Then the final offline list replaces the preview, because no server answer will confirm it
            expect(offlineIDs).toEqual(['own-card', 'member-card']);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}target`))?.isEligibleTransactionsPreview).toBeUndefined();
        });

        it('should keep the loading state when no eligible expense is on the device', async () => {
            // Given an expense with no other expense on the device
            const targetTransaction = buildCashExpense('target', CONST.REPORT.UNREPORTED_REPORT_ID);

            // When we request merge candidates
            const previewedIDs = await getPreviewedIDs(targetTransaction, []);

            // Then no empty list is saved, because it would show "no eligible expenses" before the server answers
            expect(previewedIDs).toBeUndefined();
            expect(readSpy).toHaveBeenCalledTimes(1);
        });

        it("should only preview the same submitter's expenses when an admin merges another member's expense", async () => {
            // Given an admin and open reports from two members, plus an unreported expense of the admin
            const reports = [
                buildOpenReport('target-report', SUBMITTER_ACCOUNT_ID),
                buildOpenReport('same-submitter-report', SUBMITTER_ACCOUNT_ID),
                buildOpenReport('other-submitter-report', OTHER_SUBMITTER_ACCOUNT_ID),
            ];
            const candidates = [
                buildCashExpense('same-submitter', 'same-submitter-report'),
                buildCashExpense('other-submitter', 'other-submitter-report'),
                buildCashExpense('admin-unreported', CONST.REPORT.UNREPORTED_REPORT_ID),
            ];

            // When the admin requests merge candidates for the first member's expense
            const previewedIDs = await getPreviewedIDs(buildCashExpense('target', 'target-report'), candidates, reports);

            // Then expenses of anyone else are not shown while waiting for the server
            expect(previewedIDs).toEqual(['same-submitter']);
        });

        it("should not preview members' expenses when an admin merges their own expense", async () => {
            // Given an admin's own expense, and expenses on the admin's and on a member's open report
            const reports = [buildOpenReport('own-report', TEST_ACCOUNT_ID), buildOpenReport('member-report', SUBMITTER_ACCOUNT_ID)];
            const candidates = [
                buildCashExpense('own-reported', 'own-report'),
                buildCashExpense('member-reported', 'member-report'),
                buildCashExpense('own-unreported', CONST.REPORT.UNREPORTED_REPORT_ID),
            ];

            // When the admin requests merge candidates
            const previewedIDs = await getPreviewedIDs(buildCashExpense('target', 'own-report'), candidates, reports);

            // Then only the admin's own expenses are shown while waiting for the server
            expect(previewedIDs).toEqual(['own-reported', 'own-unreported']);
        });

        it("should not preview unreported expenses when an admin merges another member's unreported card expense", async () => {
            // Given a member's unreported company card expense, which an admin can see, and expenses of both of them
            const reports = [buildOpenReport('member-report', SUBMITTER_ACCOUNT_ID)];
            const candidates = [buildCashExpense('member-reported', 'member-report'), buildCashExpense('admin-unreported', CONST.REPORT.UNREPORTED_REPORT_ID)];

            // When the admin requests merge candidates
            const previewedIDs = await getPreviewedIDs(buildUnreportedCardExpense('target', MEMBER_CARD_ID), candidates, reports, cards);

            // Then the cardholder counts as the owner, so the admin's own unreported expense isn't offered
            expect(previewedIDs).toEqual(['member-reported']);
        });

        it("should keep the loading state when the card of an unreported card expense isn't loaded", async () => {
            // Given an unreported company card expense that could belong to anyone, because its card isn't on the device
            const candidates = [buildCashExpense('admin-unreported', CONST.REPORT.UNREPORTED_REPORT_ID)];

            // When we request merge candidates
            const previewedIDs = await getPreviewedIDs(buildUnreportedCardExpense('target', MEMBER_CARD_ID), candidates);

            // Then nothing is saved, because we can't tell whose expenses to show before the server answers
            expect(previewedIDs).toBeUndefined();
            expect(readSpy).toHaveBeenCalledTimes(1);
        });

        it("should leave out another member's unreported card expense when an admin merges their own expense", async () => {
            // Given an admin's own cash expense, and unreported card expenses of the admin and of a member
            const candidates = [buildUnreportedCardExpense('own-card', OWN_CARD_ID), buildUnreportedCardExpense('member-card', MEMBER_CARD_ID)];

            // When the admin requests merge candidates
            const previewedIDs = await getPreviewedIDs(buildCashExpense('target', CONST.REPORT.UNREPORTED_REPORT_ID), candidates, [], cards);

            // Then only the card expense of the admin is shown, because expenses of two members can't be merged
            expect(previewedIDs).toEqual(['own-card']);
        });
    });
});

describe('setupMergeTransactionData', () => {
    beforeEach(() => {
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    it('should set merge transaction data with initial values', async () => {
        // Given a transaction ID
        const transactionID = 'test-transaction-123';

        // When we setup merge transaction data
        setupMergeTransactionData(transactionID, {targetTransactionID: transactionID});
        await waitForBatchedUpdates();

        // Then merge transaction should be created with the target transaction ID
        const mergeTransaction = await new Promise<MergeTransactionType | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        expect(mergeTransaction).toEqual({
            targetTransactionID: transactionID,
        });
    });
});

describe('selectTransactionToMerge', () => {
    it('should clear the previous choices without touching the list of eligible expenses', async () => {
        // Given a merge where the user went back after choosing details
        await Onyx.clear();
        const previewTransactions = [createRandomTransaction(1)];
        const serverTransactions = [createRandomTransaction(1), createRandomTransaction(2)];
        const mergeTransactionKey = `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}target` as const;
        const renderedMergeTransaction: MergeTransactionType = {
            ...createRandomMergeTransaction(1),
            targetTransactionID: 'previous',
            sourceTransactionID: 'target',
            eligibleTransactions: previewTransactions,
            isEligibleTransactionsPreview: true,
            merchant: 'Previous merchant',
            comment: {comment: 'Previous description'},
            selectedTransactionByField: {merchant: 'previous'},
        };
        await Onyx.set(mergeTransactionKey, renderedMergeTransaction);

        // When the server's list arrives and the user picks another expense before the page renders it
        Onyx.merge(mergeTransactionKey, {eligibleTransactions: serverTransactions, isEligibleTransactionsPreview: null});
        selectTransactionToMerge('target', 'picked', renderedMergeTransaction);
        await waitForBatchedUpdates();

        // Then only the choices are reset, because writing the list again could replace the server's list with an older one
        expect(await getOnyxValue(mergeTransactionKey)).toEqual({targetTransactionID: 'target', sourceTransactionID: 'picked', eligibleTransactions: serverTransactions});
    });
});

describe('setMergeTransactionKey', () => {
    beforeEach(() => {
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    it('should merge values into existing merge transaction data', async () => {
        // Given an existing merge transaction
        const transactionID = 'test-transaction-789';
        const existingMergeTransaction = {
            targetTransactionID: transactionID,
            merchant: 'Original Merchant',
            amount: 1000,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`, existingMergeTransaction);

        // When we set new merge transaction values
        const newValues = {
            merchant: 'Updated Merchant',
            category: 'New Category',
            description: 'New Description',
        };

        setMergeTransactionKey(transactionID, newValues);
        await waitForBatchedUpdates();

        // Then it should merge the new values with existing data
        const mergeTransaction = await new Promise<MergeTransactionType | null>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`,
                callback: (transaction) => {
                    connection.unsubscribe();
                    resolve(transaction ?? null);
                },
            });
        });

        expect(mergeTransaction).toEqual({
            targetTransactionID: transactionID,
            merchant: 'Updated Merchant', // Updated
            amount: 1000, // Preserved
            category: 'New Category', // Added
            description: 'New Description', // Added
        });
    });

    it('should apply the commuter exclusion to the newly selected distance rather than the previously selected one', async () => {
        // Given a merge onto a workspace that excludes 1 commuter mile, where the merchant of the 4.49 mile expense was
        // selected first
        const transactionID = 'merge-distance-transaction';
        const excludingWorkspace: Policy = {
            ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
            commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 1, fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
        };
        const selectMerchantOf = async (transaction: Transaction) => {
            setMergeTransactionKey(
                transactionID,
                getMergeFieldUpdatedValues({
                    transaction,
                    field: 'merchant',
                    fieldValue: transaction.merchant,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    translate: TestHelper.translateLocal,
                    mergeTransaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`),
                    destinationPolicy: excludingWorkspace,
                }),
            );
            await waitForBatchedUpdates();
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`, {targetTransactionID: transactionID});
        await selectMerchantOf({
            ...createRandomDistanceRequestTransaction(0),
            amount: -349,
            comment: {customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, quantity: 4.49, commuterExclusion: 1, reimbursableDistance: 3.49}},
        });

        // When the merchant of the 10.2 mile expense is selected instead
        await selectMerchantOf({
            ...createRandomDistanceRequestTransaction(1),
            amount: -1020,
            comment: {customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, quantity: 10.2}},
        });

        // Then the exclusion still applies, but to the newly selected distance: the distance field renders the
        // reimbursable distance in place of the full one, so keeping the previous 3.49 would show the wrong expense
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${transactionID}`);
        expect(mergeTransaction?.customUnit?.quantity).toBe(10.2);
        expect(mergeTransaction?.customUnit?.commuterExclusion).toBe(1);
        expect(mergeTransaction?.customUnit?.reimbursableDistance).toBe(9.2);
        expect(mergeTransaction?.amount).toBe(920);
    });
});

describe('areTransactionsEligibleForMerge', () => {
    describe('Card Transaction Rules', () => {
        it('should return false when both transactions are card transactions', () => {
            // Given two card transactions
            const cardTransaction1 = {
                ...createRandomTransaction(0),
                managedCard: true,
                amount: 1000,
            };
            const cardTransaction2 = {
                ...createRandomTransaction(1),
                managedCard: true,
                amount: 2000,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(cardTransaction1, cardTransaction2);

            // Then it should return false because both are card transactions
            expect(result).toBe(false);
        });

        it('should return true when one is card and one is cash transaction', () => {
            // Given one card transaction and one cash transaction
            const cardTransaction = {
                ...createRandomTransaction(0),
                managedCard: true,
                amount: 1000,
            };
            const cashTransaction = {
                ...createRandomTransaction(1),
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                amount: 2000,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(cardTransaction, cashTransaction);

            // Then it should return true because one is card and one is cash
            expect(result).toBe(true);
        });
    });

    describe('Zero Amount Rules', () => {
        it('should return false when both transactions have $0 amount', () => {
            // Given two transactions with $0 amount
            const zeroTransaction1 = {
                ...createRandomTransaction(0),
                amount: 0,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };
            const zeroTransaction2 = {
                ...createRandomTransaction(1),
                amount: 0,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(zeroTransaction1, zeroTransaction2);

            // Then it should return false because both have $0 amount
            expect(result).toBe(false);
        });

        it('should return true when only one transaction has $0 amount', () => {
            // Given one transaction with $0 amount and one with non-zero amount
            const zeroTransaction = {
                ...createRandomTransaction(0),
                amount: 0,
                currency: CONST.CURRENCY.USD,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };
            const nonZeroTransaction = {
                ...createRandomTransaction(1),
                amount: -1000, // Negative amount as stored in database
                currency: CONST.CURRENCY.USD,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(zeroTransaction, nonZeroTransaction);

            // Then it should return true because only one has $0 amount
            expect(result).toBe(true);
        });
    });

    describe('Distance Request Rules', () => {
        it('should return false when one is distance request and other is not', () => {
            // Given one distance request and one regular transaction
            const distanceTransaction = createRandomDistanceRequestTransaction(0);
            const regularTransaction = createRandomTransaction(1);

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(distanceTransaction, regularTransaction);

            // Then it should return false because one is distance request and other is not
            expect(result).toBe(false);
        });

        it('should return true when both are distance requests with valid amounts', () => {
            // Given two distance request transactions with non-zero amounts
            const distanceTransaction1 = {
                ...createRandomDistanceRequestTransaction(0),
                amount: 1000,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };
            const distanceTransaction2 = {
                ...createRandomDistanceRequestTransaction(1),
                amount: 2000,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(distanceTransaction1, distanceTransaction2);

            // Then it should return true because both are distance requests
            expect(result).toBe(true);
        });
    });

    describe('Valid Merge Cases', () => {
        it('should return true when both are cash transactions with non-zero amounts', () => {
            // Given two cash transactions with non-zero amounts
            const cashTransaction1 = {
                ...createRandomTransaction(0),
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                amount: 1000,
            };
            const cashTransaction2 = {
                ...createRandomTransaction(1),
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                managedCard: false,
                amount: 2000,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(cashTransaction1, cashTransaction2);

            // Then it should return true because both are cash transactions with non-zero amounts
            expect(result).toBe(true);
        });
    });

    describe('Split Expense Rules', () => {
        it('can not merge 2 split expenses', () => {
            const splitExpenseTransaction1 = {
                ...createRandomTransaction(1),
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                reportID: CONST.REPORT.SPLIT_REPORT_ID,
                comment: {
                    ...createRandomTransaction(1).comment,
                    originalTransactionID: 'original-1',
                    source: CONST.IOU.TYPE.SPLIT,
                },
            } as Transaction;
            const splitExpenseTransaction2 = {
                ...createRandomTransaction(2),
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                reportID: CONST.REPORT.SPLIT_REPORT_ID,
                comment: {
                    ...createRandomTransaction(2).comment,
                    originalTransactionID: 'original-2',
                    source: CONST.IOU.TYPE.SPLIT,
                },
            } as Transaction;

            const result = areTransactionsEligibleForMerge(splitExpenseTransaction1, splitExpenseTransaction2);
            expect(result).toBe(false);
        });

        it('can merge split expense with cash transaction', () => {
            const splitExpenseTransaction = {
                ...createRandomTransaction(1),
                amount: 1000,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                managedCard: false,
                comment: {
                    ...createRandomTransaction(1).comment,
                    originalTransactionID: 'original-split-transaction',
                    source: CONST.IOU.TYPE.SPLIT,
                },
                reportID: 'expense-report-123',
            } as Transaction;
            const cashTransaction = {
                ...createRandomTransaction(2),
                amount: 1500,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                managedCard: false,
                reportID: 'expense-report-456',
            } as Transaction;

            const result = areTransactionsEligibleForMerge(splitExpenseTransaction, cashTransaction);
            expect(result).toBe(true);
        });

        it('can merge split expense with card transaction', () => {
            const splitExpenseTransaction = {
                ...createRandomTransaction(1),
                amount: 1000,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                managedCard: false,
                comment: {
                    ...createRandomTransaction(1).comment,
                    originalTransactionID: 'original-split-transaction',
                    source: CONST.IOU.TYPE.SPLIT,
                },
            } as Transaction;
            const cardTransaction = {
                ...createRandomTransaction(2),
                amount: 2000,
                managedCard: true,
            } as Transaction;

            const result = areTransactionsEligibleForMerge(splitExpenseTransaction, cardTransaction);
            expect(result).toBe(true);
        });
    });
});
