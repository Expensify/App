import getCollator from '@libs/CollatorUtils';
import {
    areTransactionsEligibleForMerge,
    buildMergedTransactionData,
    getDisplayValue,
    getMergeableDataAndConflictFields,
    getMergeFieldErrorText,
    getMergeFieldTranslationKey,
    getMergeFieldUpdatedValues,
    getMergeFieldValue,
    getRateFromMerchant,
    isEmptyMergeValue,
    isMergeSourceDeleted,
    selectTargetAndSourceTransactionsForMerge,
    shouldNavigateToReceiptReview,
    willReportBecomeOneTransactionReportAfterMerge,
} from '@libs/MergeTransactionUtils';
import {getTransactionDetails} from '@libs/ReportUtils';
import {isFromCreditCardImport} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, ReportAction, SearchResults, Transaction} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomMergeTransaction from '../utils/collections/mergeTransaction';
import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction, {createRandomDistanceRequestTransaction} from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import {convertToDisplayString, formatPhoneNumber, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Mock localeCompare function for tests
const mockLocaleCompare = (a: string, b: string) => a.localeCompare(b);
const mockGetCurrencyDecimals = () => 2;

describe('MergeTransactionUtils', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    describe('isMergeSourceDeleted', () => {
        const SOURCE_TRANSACTION_ID = '123';
        const buildIOUAction = (deleted?: string): ReportAction =>
            createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                message: {IOUTransactionID: SOURCE_TRANSACTION_ID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, html: 'expense', ...(deleted && {deleted})},
            });

        it('flags a source whose IOU action was deleted', () => {
            // Given the source expense was deleted elsewhere and the delete isn't confirmed yet, so its IOU action is marked as deleted
            const sourceReportActions = [buildIOUAction('2026-11-26 10:00:00.000')];

            // When checking the source, which has no delete waiting to be sent on this device
            const isDeleted = isMergeSourceDeleted(SOURCE_TRANSACTION_ID, false, sourceReportActions);

            // Then it is flagged, because Auth rejects merging a deleted expense
            expect(isDeleted).toBe(true);
        });

        it('flags a source whose delete was already confirmed', () => {
            // Given the delete was confirmed, so the IOU action is gone and a DELETED_TRANSACTION action names the source
            const deletedTransactionAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION>>({
                reportActionID: '2',
                actionName: CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION,
                message: {transactionID: SOURCE_TRANSACTION_ID},
            });

            // When checking the source before the merge is sent
            const isDeleted = isMergeSourceDeleted(SOURCE_TRANSACTION_ID, false, [deletedTransactionAction]);

            // Then it is flagged, because that action is all that is left of the deleted expense
            expect(isDeleted).toBe(true);
        });

        it('does not flag a source that is not loaded', () => {
            // Given none of the source's report actions are in Onyx, because its report was never opened
            // When checking the source before the merge is sent
            const isDeleted = isMergeSourceDeleted(SOURCE_TRANSACTION_ID, false, []);

            // Then it is not flagged, because missing data doesn't mean the expense was deleted
            expect(isDeleted).toBe(false);
        });
    });

    describe('shouldNavigateToReceiptReview', () => {
        it('should return false when any transaction has no receipt', () => {
            // Given transactions where one has no receipt
            const transaction1 = {
                ...createRandomTransaction(0),
                receipt: {receiptID: 123},
            };
            const transaction2 = {
                ...createRandomTransaction(1),
                receipt: undefined,
            };
            const transactions = [transaction1, transaction2];

            // When we check if should navigate to receipt review
            const result = shouldNavigateToReceiptReview(transactions);

            // Then it should return false because not all transactions have receipts
            expect(result).toBe(false);
        });

        it('should return true when all transactions have receipts with receiptIDs', () => {
            // Given transactions where all have receipts with receiptIDs
            const transaction1 = {
                ...createRandomTransaction(0),
                receipt: {receiptID: 123},
            };
            const transaction2 = {
                ...createRandomTransaction(1),
                receipt: {receiptID: 456},
            };
            const transactions = [transaction1, transaction2];

            // When we check if should navigate to receipt review
            const result = shouldNavigateToReceiptReview(transactions);

            // Then it should return true because all transactions have valid receipts
            expect(result).toBe(true);
        });

        it('should return false when both transactions are distance requests', () => {
            // Given two distance request transactions (with or without receipts)
            const distanceTransaction1 = {
                ...createRandomDistanceRequestTransaction(0),
                receipt: {receiptID: 333},
            };
            const distanceTransaction2 = {
                ...createRandomDistanceRequestTransaction(1),
                receipt: {receiptID: 444},
            };

            const transactions = [distanceTransaction1, distanceTransaction2];

            // When we check if should navigate to receipt review
            const result = shouldNavigateToReceiptReview(transactions);

            // Then it should return false because distance requests skip receipt review
            expect(result).toBe(false);
        });
    });

    describe('getMergeFieldValue', () => {
        it('should return empty string when transaction is undefined', () => {
            // Given an undefined transaction
            const transactionDetails = undefined;
            const transaction = undefined;

            // When we try to get a merge field value
            const result = getMergeFieldValue(transactionDetails, transaction, 'merchant');

            // Then it should return an empty string because the transaction is undefined
            expect(result).toBe('');
        });

        it('should return merchant value from transaction', () => {
            // Given a transaction with a merchant value
            const transaction = {
                ...createRandomTransaction(0),
                merchant: 'Test Merchant',
                modifiedMerchant: 'Test Merchant',
            };

            // When we get the merchant field value
            const result = getMergeFieldValue(getTransactionDetails(transaction), transaction, 'merchant');

            // Then it should return the merchant value from the transaction
            expect(result).toBe('Test Merchant');
        });

        it('should return category value from transaction', () => {
            // Given a transaction with a category value
            const transaction = {
                ...createRandomTransaction(0),
                category: 'Food',
            };

            // When we get the category field value
            const result = getMergeFieldValue(getTransactionDetails(transaction), transaction, 'category');

            // Then it should return the category value from the transaction
            expect(result).toBe('Food');
        });

        it('should handle amount field for unreported expense correctly', () => {
            // Given a transaction that is an unreported expense (no reportID or unreported reportID)
            const transaction = {
                ...createRandomTransaction(0),
                amount: -1000, // Stored as negative
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };

            // When we get the amount field value
            const result = getMergeFieldValue(getTransactionDetails(transaction), transaction, 'amount');

            // Then it should return the amount as positive because it's an unreported expense
            expect(result).toBe(1000);
        });

        it('should return empty string when merchant is missing', () => {
            // Given a transaction with a missing merchant
            const transaction = {...createRandomTransaction(0), merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT, modifiedMerchant: ''};

            // When we get the merchant field value
            const result = getMergeFieldValue(getTransactionDetails(transaction), transaction, 'merchant');

            // Then it should return an empty string because the merchant is missing
            expect(result).toBe('');
        });
    });

    describe('getMergeFieldTranslationKey', () => {
        it('should return correct translation key for amount field', () => {
            // When we get the translation key for amount field
            const result = getMergeFieldTranslationKey('amount');

            // Then it should return the correct translation key for amount
            expect(result).toBe('iou.amount');
        });

        it('should return correct translation key for merchant field', () => {
            // When we get the translation key for merchant field
            const result = getMergeFieldTranslationKey('merchant');

            // Then it should return the correct translation key for merchant
            expect(result).toBe('common.merchant');
        });

        it('should return correct translation key for category field', () => {
            // When we get the translation key for category field
            const result = getMergeFieldTranslationKey('category');

            // Then it should return the correct translation key for category
            expect(result).toBe('common.category');
        });

        it('should return correct translation key for description field', () => {
            // When we get the translation key for description field
            const result = getMergeFieldTranslationKey('description');

            // Then it should return the correct translation key for description
            expect(result).toBe('common.description');
        });

        it('should return correct translation key for reimbursable field', () => {
            // When we get the translation key for reimbursable field
            const result = getMergeFieldTranslationKey('reimbursable');

            // Then it should return the correct translation key for reimbursable
            expect(result).toBe('common.reimbursable');
        });

        it('should return correct translation key for billable field', () => {
            // When we get the translation key for billable field
            const result = getMergeFieldTranslationKey('billable');

            // Then it should return the correct translation key for billable
            expect(result).toBe('common.billable');
        });
    });

    describe('isEmptyMergeValue', () => {
        it('should return true for null value', () => {
            // Given a null value
            const value = null;

            // When we check if it's empty
            const result = isEmptyMergeValue(value);

            // Then it should return true because null is considered empty
            expect(result).toBe(true);
        });

        it('should return true for undefined value', () => {
            // Given an undefined value
            const value = undefined;

            // When we check if it's empty
            const result = isEmptyMergeValue(value);

            // Then it should return true because undefined is considered empty
            expect(result).toBe(true);
        });

        it('should return true for empty string', () => {
            // Given an empty string
            const value = '';

            // When we check if it's empty
            const result = isEmptyMergeValue(value);

            // Then it should return true because empty string is considered empty
            expect(result).toBe(true);
        });

        it('should return false for false boolean value', () => {
            // Given a false boolean value
            const value = false;

            // When we check if it's empty
            const result = isEmptyMergeValue(value);

            // Then it should return false because false is a valid value, not empty
            expect(result).toBe(false);
        });

        it('should return false for zero number', () => {
            // Given a zero number value
            const value = 0;

            // When we check if it's empty
            const result = isEmptyMergeValue(value);

            // Then it should return false because zero is a valid number, not empty
            expect(result).toBe(false);
        });

        it('should return false for non-empty string', () => {
            // Given a non-empty string
            const value = 'test';

            // When we check if it's empty
            const result = isEmptyMergeValue(value);

            // Then it should return false because the string has content
            expect(result).toBe(false);
        });

        it('should return true for empty array', () => {
            // Given an empty array
            const value: unknown[] = [];

            // When we check if it's empty
            const result = isEmptyMergeValue(value);

            // Then it should return true because empty array is considered empty
            expect(result).toBe(true);
        });

        it('should return false for non-empty array', () => {
            // Given a non-empty array
            const value: unknown[] = [1, 2, 3];

            // When we check if it's empty
            const result = isEmptyMergeValue(value);

            // Then it should return false because the array has content
            expect(result).toBe(false);
        });
    });

    describe('getMergeableDataAndConflictFields', () => {
        it('should merge matching values and identify conflicts for different ones', () => {
            // When target and source have some same, and some different values
            const targetTransaction = {
                ...createRandomTransaction(0),
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Same Merchant',
                modifiedMerchant: 'Same Merchant',
                category: 'Food',
                tag: '', // Empty
                comment: {comment: 'Different description 1'},
                reimbursable: true,
                billable: false,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                created: '2025-01-01T00:00:00.000Z',
            };
            const sourceTransaction = {
                ...createRandomTransaction(1),
                amount: 1000, // Same amount but different currency
                currency: CONST.CURRENCY.AUD,
                merchant: '', // Empty
                modifiedMerchant: '',
                category: 'Food', // Same
                tag: 'Same Tag', // Have value
                comment: {comment: 'Different description 2'}, // Different
                reimbursable: false, // Different
                billable: undefined, // Undefined value
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                created: '2025-01-02T00:00:00.000Z',
            };

            const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

            // Only the different values are in the conflict fields
            expect(result.conflictFields).toEqual(['amount', 'created', 'description', 'reimbursable', 'reportID']);

            // The same values or either target or source has value are in the mergeable data
            expect(result.mergeableData).toEqual({
                merchant: 'Same Merchant',
                category: 'Food',
                tag: 'Same Tag',
                billable: false,
                attendees: [],
                taxCode: undefined,
                taxName: '',
                taxPolicyID: undefined,
                taxValue: undefined,
            });
        });

        it('should keep the distance, rate and commuter exclusion when two identical distance expenses are merged without conflicts', () => {
            // Given two identical distance expenses on a report of a workspace that excludes 1 commuter mile, so that
            // nothing conflicts and every field is merged automatically
            const excludingWorkspace: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 1, fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
            };
            const distanceExpense = {
                ...createRandomDistanceRequestTransaction(0),
                reportID: '9999',
                merchant: '10.20 mi @ $1.00 / mi',
                modifiedMerchant: '10.20 mi @ $1.00 / mi',
                amount: -920,
                comment: {
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: 'rate123',
                        quantity: 10.2,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        commuterExclusion: 1,
                        reimbursableDistance: 9.2,
                    },
                },
            };

            // When they are merged
            const result = getMergeableDataAndConflictFields(
                distanceExpense,
                {...distanceExpense, transactionID: 'secondTransaction'},
                mockLocaleCompare,
                translateLocal,
                mockGetCurrencyDecimals,
                [],
                excludingWorkspace,
                excludingWorkspace,
            );

            // Then the distance and rate survive alongside the workspace's exclusion, and the amount still pays for
            // the reimbursable distance only
            expect(result.conflictFields).toHaveLength(0);
            expect(result.mergeableData).toMatchObject({
                amount: 920,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitRateID: 'rate123',
                    quantity: 10.2,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    commuterExclusion: 1,
                    reimbursableDistance: 9.2,
                },
            });
        });

        it.each([CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL, CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER])(
            'should not apply the commuter exclusion when merging a %s expense onto a workspace that excludes commuter distance',
            (iouRequestType) => {
                // Given two identical distance expenses whose distance the app did not measure, on a report of a
                // workspace that excludes 1 commuter mile
                const excludingWorkspace: Policy = {
                    ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                    commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 1, fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                };
                const distanceExpense = {
                    ...createRandomDistanceRequestTransaction(0),
                    iouRequestType,
                    reportID: '9999',
                    merchant: '10.20 mi @ $1.00 / mi',
                    modifiedMerchant: '10.20 mi @ $1.00 / mi',
                    amount: -1020,
                    comment: {
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitRateID: 'rate123',
                            quantity: 10.2,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        },
                    },
                };

                // When they are merged
                const result = getMergeableDataAndConflictFields(
                    distanceExpense,
                    {...distanceExpense, transactionID: 'secondTransaction'},
                    mockLocaleCompare,
                    translateLocal,
                    mockGetCurrencyDecimals,
                    [],
                    excludingWorkspace,
                    excludingWorkspace,
                );

                // Then the whole distance is reimbursed, the same as creating the expense on that workspace would do
                expect(result.conflictFields).toHaveLength(0);
                expect(result.mergeableData).toMatchObject({
                    amount: 1020,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: 'rate123',
                        quantity: 10.2,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                });
                expect(result.mergeableData.customUnit).not.toHaveProperty('commuterExclusion');
                expect(result.mergeableData.customUnit).not.toHaveProperty('reimbursableDistance');
            },
        );

        it('should clear an exclusion a manual distance expense still carries when it is merged', () => {
            // Given two identical manual distance expenses that carry an exclusion from an earlier workspace, so that
            // their amount pays for 9.2 of the 10.2 miles
            const excludingWorkspace: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 1, fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
            };
            const distanceExpense = {
                ...createRandomDistanceRequestTransaction(0),
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                reportID: '9999',
                merchant: '10.20 mi @ $1.00 / mi',
                modifiedMerchant: '10.20 mi @ $1.00 / mi',
                amount: -920,
                comment: {
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: 'rate123',
                        quantity: 10.2,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        commuterExclusion: 1,
                        reimbursableDistance: 9.2,
                    },
                },
            };

            // When they are merged
            const result = getMergeableDataAndConflictFields(
                distanceExpense,
                {...distanceExpense, transactionID: 'secondTransaction'},
                mockLocaleCompare,
                translateLocal,
                mockGetCurrencyDecimals,
                [],
                excludingWorkspace,
                excludingWorkspace,
            );

            // Then the exclusion keys are nulled so Onyx removes them, and the amount pays for the whole distance again
            expect(result.conflictFields).toHaveLength(0);
            expect(result.mergeableData).toMatchObject({
                amount: 1020,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitRateID: 'rate123',
                    quantity: 10.2,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    commuterExclusion: null,
                    reimbursableDistance: null,
                },
            });
        });

        it('should merge amount field correctly when they are same', () => {
            const targetTransaction = {
                ...createRandomTransaction(1),
                amount: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const sourceTransaction = {
                ...createRandomTransaction(2),
                amount: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

            expect(result.conflictFields).not.toContain('amount');
            expect(result.mergeableData).toMatchObject({
                amount: 1000, // Unreported expenses return positive values
            });
        });

        it('should merge amount field when target transaction is card transaction', () => {
            const targetTransaction = {
                ...createRandomTransaction(1),
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                managedCard: true,
            };
            const sourceTransaction = {
                ...createRandomTransaction(2),
                amount: 1000,
                currency: CONST.CURRENCY.AUD,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };

            const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

            expect(result.conflictFields).not.toContain('amount');
            expect(result.mergeableData).toMatchObject({
                amount: 1000, // Card transactions also return positive values when unreported
                currency: CONST.CURRENCY.USD,
            });
        });

        it('should keep card expense when merging split and card expenses', () => {
            const targetTransaction = {
                ...createRandomTransaction(1),
                amount: 2000,
                currency: CONST.CURRENCY.AUD,
                managedCard: true,
            };
            const sourceTransaction = {
                ...createRandomTransaction(2),
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                comment: {
                    ...createRandomTransaction(1).comment,
                    originalTransactionID: 'original-split-transaction-123',
                    source: CONST.IOU.TYPE.SPLIT,
                },
            };

            const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

            expect(result.conflictFields).not.toContain('amount');
            expect(result.mergeableData).toMatchObject({
                amount: targetTransaction.amount,
                currency: targetTransaction.currency,
            });
        });

        it('should keep split expense when merging split and cash expenses', () => {
            const targetTransaction = {
                ...createRandomTransaction(1),
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                reportID: CONST.REPORT.SPLIT_REPORT_ID,
                comment: {
                    ...createRandomTransaction(1).comment,
                    originalTransactionID: 'original-split-transaction-123',
                    source: CONST.IOU.TYPE.SPLIT,
                },
            };
            const sourceTransaction = {
                ...createRandomTransaction(2),
                amount: 2000,
                currency: CONST.CURRENCY.AUD,
            };

            const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

            expect(result.conflictFields).not.toContain('amount');
            expect(result.mergeableData).toMatchObject({
                amount: targetTransaction.amount,
                currency: targetTransaction.currency,
                originalTransactionID: targetTransaction.comment?.originalTransactionID,
            });
        });

        describe('merge attendees', () => {
            it('should automatically merge attendees when they are the same', () => {
                const targetTransaction = {
                    ...createRandomTransaction(0),
                    comment: {
                        ...createRandomTransaction(0).comment,
                        attendees: [
                            {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                            {email: 'test2@example.com', displayName: 'Test User 2', avatarUrl: '', login: 'test2'},
                        ],
                    },
                };
                const sourceTransaction = {
                    ...createRandomTransaction(1),
                    comment: {
                        ...createRandomTransaction(1).comment,
                        attendees: [
                            {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                            {email: 'test2@example.com', displayName: 'Test User 2', avatarUrl: '', login: 'test2'},
                        ],
                    },
                };

                const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

                expect(result.conflictFields).not.toContain('attendees');
                expect(result.mergeableData).toMatchObject({
                    attendees: [
                        {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                        {email: 'test2@example.com', displayName: 'Test User 2', avatarUrl: '', login: 'test2'},
                    ],
                });
            });

            it('should automatically merge attendees when they are same but just order is different', () => {
                const targetTransaction = {
                    ...createRandomTransaction(0),
                    comment: {
                        ...createRandomTransaction(0).comment,
                        attendees: [
                            {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                            {email: 'test2@example.com', displayName: 'Test User 2', avatarUrl: '', login: 'test2'},
                        ],
                    },
                };
                const sourceTransaction = {
                    ...createRandomTransaction(1),
                    comment: {
                        ...createRandomTransaction(1).comment,
                        attendees: [
                            {email: 'test2@example.com', displayName: 'Test User 2', avatarUrl: '', login: 'test2'},
                            {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                        ],
                    },
                };

                const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

                expect(result.conflictFields).not.toContain('attendees');
                expect(result.mergeableData).toMatchObject({
                    attendees: [
                        {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                        {email: 'test2@example.com', displayName: 'Test User 2', avatarUrl: '', login: 'test2'},
                    ],
                });
            });

            it('should conflict when attendees are different', () => {
                const targetTransaction = {
                    ...createRandomTransaction(0),
                    comment: {
                        ...createRandomTransaction(0).comment,
                        attendees: [
                            {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                            {email: 'test2@example.com', displayName: 'Test User 2', avatarUrl: '', login: 'test2'},
                        ],
                    },
                };
                const sourceTransaction = {
                    ...createRandomTransaction(1),
                    comment: {
                        ...createRandomTransaction(1).comment,
                        attendees: [
                            {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                            {email: 'test3@example.com', displayName: 'Test User 3', avatarUrl: '', login: 'test3'},
                        ],
                    },
                };

                const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

                expect(result.conflictFields).toContain('attendees');
            });

            describe('attendee combinations', () => {
                const submitter = {
                    email: 'submitter@example.com',
                    displayName: 'Submitter',
                    avatarUrl: '',
                    login: 'submitter',
                };
                const alice = {
                    email: 'alice@example.com',
                    displayName: 'Alice',
                    avatarUrl: '',
                    login: 'alice',
                };
                const bob = {
                    email: 'bob@example.com',
                    displayName: 'Bob',
                    avatarUrl: '',
                    login: 'bob',
                };

                const merge = (targetAttendees: Attendee[], sourceAttendees: Attendee[]) => {
                    const targetTransaction = {
                        ...createRandomTransaction(0),
                        comment: {
                            ...createRandomTransaction(0).comment,
                            attendees: targetAttendees,
                        },
                    };
                    const sourceTransaction = {
                        ...createRandomTransaction(1),
                        comment: {
                            ...createRandomTransaction(1).comment,
                            attendees: sourceAttendees,
                        },
                    };
                    return getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, getCollator('en').compare, translateLocal, mockGetCurrencyDecimals);
                };

                it('should not conflict when neither expense has attendees', () => {
                    const result = merge([], []);

                    expect(result.conflictFields).not.toContain('attendees');
                });

                it('should keep the attendee when only the source expense has one', () => {
                    const result = merge([], [submitter]);

                    expect(result.conflictFields).not.toContain('attendees');
                    expect(result.mergeableData).toMatchObject({
                        attendees: [submitter],
                    });
                });

                it('should keep the attendee when only the target expense has one', () => {
                    const result = merge([submitter], []);

                    expect(result.conflictFields).not.toContain('attendees');
                    expect(result.mergeableData).toMatchObject({
                        attendees: [submitter],
                    });
                });

                it('should not conflict when both expenses have the same single attendee', () => {
                    const result = merge([submitter], [submitter]);

                    expect(result.conflictFields).not.toContain('attendees');
                });

                it('should conflict when the expenses have different single attendees', () => {
                    const result = merge([alice], [bob]);

                    expect(result.conflictFields).toContain('attendees');
                });

                it('should not conflict when both expenses have the same two attendees', () => {
                    const result = merge([alice, bob], [bob, alice]);

                    expect(result.conflictFields).not.toContain('attendees');
                });

                it('should conflict when one expense has two attendees and the other has a different one', () => {
                    const result = merge([alice, bob], [submitter]);

                    expect(result.conflictFields).toContain('attendees');
                });

                it.each([undefined, ''])('should conflict when the same member has different guests with email %p', (email) => {
                    // Given two expenses with the same member but different external guests
                    const sam = {displayName: 'Sam Ortiz', avatarUrl: '', email};
                    const quinn = {displayName: 'Quinn Park', avatarUrl: '', email};

                    // When their attendee lists are compared for merging
                    const result = merge([submitter, sam], [submitter, quinn]);

                    // Then the user must choose a list rather than silently lose one guest
                    expect(result.conflictFields).toContain('attendees');
                    expect(result.mergeableData).not.toHaveProperty('attendees');
                });

                it('should merge the same guest regardless of name capitalization and attendee order', () => {
                    // Given the same member and guest with different ordering and guest name formatting
                    const guest = {displayName: 'Sam Ortiz', avatarUrl: 'https://example.com/SO.png'};

                    // When the lists are compared, an absent email and an empty email represent the same guest
                    const result = merge([submitter, guest], [{...guest, displayName: '  sam\t  ORTIZ  ', email: ''}, submitter]);

                    // Then the target list keeps its original guest capitalization and avatar without a conflict
                    expect(result.conflictFields).not.toContain('attendees');
                    expect(result.mergeableData.attendees).toEqual([submitter, guest]);
                });

                it.each([true, false])('should merge legacy and modern representations of the same guest (legacy target: %p)', (isLegacyTarget) => {
                    // Given a guest stored by the old client and the equivalent guest stored without an email
                    const legacy = {displayName: 'Sam Ortiz', email: 'sam ortiz', avatarUrl: ''};
                    const modern = {displayName: 'sam  ORTIZ', avatarUrl: ''};
                    const target = isLegacyTarget ? legacy : modern;
                    const source = isLegacyTarget ? modern : legacy;

                    // When comparing expense attendee lists in either direction
                    const result = merge([submitter, target], [source, submitter]);

                    // Then the same guest is not a conflict, and comparison does not migrate the target's data
                    expect(result.conflictFields).not.toContain('attendees');
                    expect(result.mergeableData.attendees).toEqual([submitter, target]);
                });

                it('should conflict when legacy guests have different display names', () => {
                    // Given two legacy guests whose fake email values are the same
                    const firstGuest = {displayName: 'Sam Ortiz', email: 'legacy guest', avatarUrl: ''};
                    const secondGuest = {...firstGuest, displayName: 'Quinn Park'};

                    // When determining which attendee list to keep
                    const result = merge([submitter, firstGuest], [submitter, secondGuest]);

                    // Then the name, not an invalid login, determines the guest identity
                    expect(result.conflictFields).toContain('attendees');
                });

                it.each(['sam@example.com', '+16505550100', '+16505550100@expensify.sms'])('should keep contact %s separate from a legacy guest with the same name', (email) => {
                    // Given a real email or phone contact and a legacy guest sharing its name
                    const contact = {displayName: 'Sam Ortiz', email, avatarUrl: ''};
                    const legacy = {displayName: 'Sam Ortiz', email: 'sam ortiz', avatarUrl: ''};

                    // When the attendee identities are compared
                    const result = merge([contact], [legacy]);

                    // Then matching display names do not collapse a contact into a guest
                    expect(result.conflictFields).toContain('attendees');
                });

                it.each([true, false])('should conflict when only one nonempty list includes a guest (guest on target: %p)', (isGuestOnTarget) => {
                    // Given one expense with a guest and another with only the shared member
                    const withGuest = [submitter, {displayName: 'Sam Ortiz', avatarUrl: ''}];

                    // When merging in either direction
                    const result = isGuestOnTarget ? merge(withGuest, [submitter]) : merge([submitter], withGuest);

                    // Then the extra guest requires an explicit attendee choice
                    expect(result.conflictFields).toContain('attendees');
                });

                it('should compare numerically equivalent guest names independently of list order', () => {
                    // Given distinct guests whose names can compare equally under numeric locale collation
                    const firstGuest = {displayName: 'Guest 1', avatarUrl: ''};
                    const secondGuest = {displayName: 'Guest 01', avatarUrl: ''};

                    // When the same guests appear in the opposite order
                    const result = merge([firstGuest, secondGuest], [secondGuest, firstGuest]);

                    // Then exact identity sorting recognizes the same list without a conflict
                    expect(result.conflictFields).not.toContain('attendees');
                });

                it('should distinguish a member email from a guest with that name', () => {
                    // Given a member and a name-only guest whose entered name matches the member email
                    const guest = {displayName: submitter.email, avatarUrl: '', email: ''};

                    // When their lists are compared
                    const result = merge([submitter], [guest]);

                    // Then their separate identities require a conflict even though the text matches
                    expect(result.conflictFields).toContain('attendees');
                });

                it.each([true, false])('should keep guests when the other list is empty (guest on target: %p)', (isGuestOnTarget) => {
                    // Given a guest-only list and an expense with no attendees
                    const guests = [{displayName: 'Sam Ortiz', avatarUrl: '', email: ''}];

                    // When merging in either direction
                    const result = isGuestOnTarget ? merge(guests, []) : merge([], guests);

                    // Then there is only one list to keep, and its guest is preserved
                    expect(result.conflictFields).not.toContain('attendees');
                    expect(result.mergeableData.attendees).toEqual([{displayName: 'Sam Ortiz', avatarUrl: ''}]);
                });
            });

            it('should compare email-less attendees by name rather than an unsupported login property', () => {
                // Given email-less attendees with different names but the same legacy login property
                const targetTransaction = {
                    ...createRandomTransaction(0),
                    comment: {
                        ...createRandomTransaction(0).comment,
                        attendees: [{displayName: '   ', avatarUrl: '', login: 'login-only@example.com'}],
                    },
                };
                const sourceTransaction = {
                    ...createRandomTransaction(1),
                    comment: {
                        ...createRandomTransaction(1).comment,
                        attendees: [{displayName: 'Legacy User', avatarUrl: '', login: 'login-only@example.com'}],
                    },
                };

                // When their supported attendee identities are compared
                const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

                // Then the legacy login must not hide the different guest names
                expect(result.conflictFields).toContain('attendees');
            });
        });

        it('should not include taxValue in conflict fields for distance requests with different tax rates', () => {
            const targetTransaction = {
                ...createRandomDistanceRequestTransaction(0),
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Distance Rate 1',
                modifiedMerchant: 'Distance Rate 1',
                taxCode: 'id_TAX_RATE_1',
                taxValue: '5%',
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const sourceTransaction = {
                ...createRandomDistanceRequestTransaction(1),
                amount: 2000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Distance Rate 2',
                modifiedMerchant: 'Distance Rate 2',
                taxCode: 'id_TAX_RATE_2',
                taxValue: '10%',
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };

            const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

            expect(result.conflictFields).not.toContain('taxValue');
            expect(result.conflictFields).toContain('merchant');
        });

        it('auto-merges reportID and populates reportName when reportIDs match', () => {
            const sharedReportID = 'R123';
            const targetTransaction = {
                ...createRandomTransaction(10),
                reportID: sharedReportID,
                reportName: 'Shared Report Name',
            };
            const sourceTransaction = {
                ...createRandomTransaction(11),
                reportID: sharedReportID,
            };

            const result = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

            expect(result.conflictFields).not.toContain('reportID');
            expect(result.mergeableData).toMatchObject({
                reportID: sharedReportID,
                reportName: 'Shared Report Name',
            });
        });
    });

    describe('buildMergedTransactionData', () => {
        it('should build merged transaction data correctly', () => {
            const targetTransaction = {
                ...createRandomTransaction(0),
                amount: 1000,
                merchant: 'Original Merchant',
                category: 'Original Category',
                tag: 'Original Tag',
                comment: {
                    comment: 'Original description',
                    waypoints: {waypoint0: {name: 'Original waypoint'}},
                },
                reimbursable: true,
                billable: false,
                receipt: {receiptID: 1234, source: 'original.jpg', filename: 'original.jpg'},
            };

            const mergeTransaction = {
                ...createRandomMergeTransaction(0),
                amount: 2000,
                merchant: 'Merged Merchant',
                category: 'Merged Category',
                tag: 'Merged Tag',
                description: 'Merged description',
                reimbursable: false,
                billable: true,
                receipt: {receiptID: 1235, source: 'merged.jpg', filename: 'merged.jpg'},
                created: '2025-01-02T00:00:00.000Z',
                reportID: '1',
                reportName: 'Test Report',
                waypoints: {waypoint0: {name: 'Selected waypoint'}},
                customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitID: 'distance1', quantity: 100},
                taxValue: '10%',
                taxAmount: 100,
                taxCode: 'TAX001',
                taxName: 'Tax 10%',
            };

            const result = buildMergedTransactionData(targetTransaction, mergeTransaction);

            // The result should be the target transaction with the merge transaction updates
            expect(result).toEqual({
                ...targetTransaction,
                amount: 2000,
                modifiedAmount: 2000,
                merchant: 'Merged Merchant',
                modifiedMerchant: 'Merged Merchant',
                modifiedCurrency: 'USD',
                category: 'Merged Category',
                tag: 'Merged Tag',
                comment: {
                    ...targetTransaction.comment,
                    comment: 'Merged description',
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitID: 'distance1', quantity: 100},
                    waypoints: {waypoint0: {name: 'Selected waypoint'}},
                },
                reimbursable: false,
                billable: true,
                receipt: {receiptID: 1235, source: 'merged.jpg', filename: 'merged.jpg'},
                created: '2025-01-02T00:00:00.000Z',
                modifiedCreated: '2025-01-02T00:00:00.000Z',
                reportID: '1',
                reportName: 'Test Report',
                taxValue: '10%',
                taxAmount: 100,
                taxCode: 'TAX001',
                taxName: 'Tax 10%',
            });
        });

        it('should propagate the merge transaction iouRequestType over the target transaction type when set', () => {
            const targetTransaction = {
                ...createRandomTransaction(0),
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            };
            const mergeTransaction = {
                ...createRandomMergeTransaction(0),
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            };

            const result = buildMergedTransactionData(targetTransaction, mergeTransaction);

            expect(result?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL);
        });

        it('should inherit the target transaction iouRequestType when the merge transaction has none', () => {
            const targetTransaction = {
                ...createRandomTransaction(0),
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            };
            const mergeTransaction = createRandomMergeTransaction(0);

            const result = buildMergedTransactionData(targetTransaction, mergeTransaction);

            expect(result?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE_MAP);
        });
    });

    describe('selectTargetAndSourceTransactionsForMerge', () => {
        it('should handle undefined transactions gracefully', () => {
            const result = selectTargetAndSourceTransactionsForMerge(undefined, undefined);

            expect(result).toEqual({
                targetTransaction: undefined,
                sourceTransaction: undefined,
            });
        });

        it('should make card transaction the target when 2nd transaction is card transaction', () => {
            const cashTransaction = {
                ...createRandomTransaction(0),
                transactionID: 'cash1',
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };
            const cardTransaction = {
                ...createRandomTransaction(1),
                transactionID: 'card1',
                managedCard: true,
            };

            const result = selectTargetAndSourceTransactionsForMerge(cashTransaction, cardTransaction);

            expect(result).toEqual({
                targetTransaction: cardTransaction,
                sourceTransaction: cashTransaction,
            });
        });

        it('should keep original order when 1st transaction is card transaction', () => {
            const cardTransaction = {
                ...createRandomTransaction(0),
                transactionID: 'card1',
                managedCard: true,
            };
            const cashTransaction = {
                ...createRandomTransaction(1),
                transactionID: 'cash1',
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };

            const result = selectTargetAndSourceTransactionsForMerge(cardTransaction, cashTransaction);

            expect(result).toEqual({
                targetTransaction: cardTransaction,
                sourceTransaction: cashTransaction,
            });
        });

        it('should keep original order when both are cash transactions', () => {
            const cashTransaction1 = {
                ...createRandomTransaction(0),
                transactionID: 'cash1',
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };
            const cashTransaction2 = {
                ...createRandomTransaction(1),
                transactionID: 'cash2',
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };

            const result = selectTargetAndSourceTransactionsForMerge(cashTransaction1, cashTransaction2);

            expect(result).toEqual({
                targetTransaction: cashTransaction1,
                sourceTransaction: cashTransaction2,
            });
        });

        it('should keep split expense when merging split and cash expenses', () => {
            const cashTransaction = {
                ...createRandomTransaction(1),
                transactionID: 'cash1',
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };
            const splitExpenseTransaction = {
                ...createRandomTransaction(0),
                transactionID: 'split1',
                comment: {
                    ...createRandomTransaction(0).comment,
                    originalTransactionID: 'original-split-transaction',
                    source: CONST.IOU.TYPE.SPLIT,
                },
            };

            const result = selectTargetAndSourceTransactionsForMerge(cashTransaction, splitExpenseTransaction);

            expect(result).toEqual({
                targetTransaction: splitExpenseTransaction,
                sourceTransaction: cashTransaction,
            });
        });

        it('should keep card expense when merging split and card expenses', () => {
            const cardTransaction = {
                ...createRandomTransaction(1),
                transactionID: 'card1',
                managedCard: true,
            };
            const splitExpenseTransaction = {
                ...createRandomTransaction(0),
                transactionID: 'split1',
                comment: {
                    ...createRandomTransaction(0).comment,
                    originalTransactionID: 'original-split-transaction',
                    source: CONST.IOU.TYPE.SPLIT,
                },
            };

            const result = selectTargetAndSourceTransactionsForMerge(splitExpenseTransaction, cardTransaction);

            expect(result).toEqual({
                targetTransaction: cardTransaction,
                sourceTransaction: splitExpenseTransaction,
            });
        });
    });

    describe('getDisplayValue', () => {
        it('should return empty string for empty values', () => {
            // Given a transaction with empty merchant
            const transaction = {
                ...createRandomTransaction(0),
                merchant: '',
                modifiedMerchant: '',
            };

            // When we get display value for merchant
            const result = getDisplayValue(
                'merchant',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            // Then it should return empty string
            expect(result).toBe('');
        });

        it('should return "Yes"/"No" for boolean values', () => {
            // Given a transaction with boolean fields
            const transaction = {
                ...createRandomTransaction(0),
                reimbursable: true,
                billable: false,
            };

            // When we get display values for boolean fields
            const reimbursableResult = getDisplayValue(
                'reimbursable',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );
            const billableResult = getDisplayValue(
                'billable',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            // Then it should return translated Yes/No values
            expect(reimbursableResult).toBe('common.yes');
            expect(billableResult).toBe('common.no');
        });

        it('should format amount with currency', () => {
            // Given a transaction with amount and USD currency
            const transaction = {
                ...createRandomTransaction(0),
                amount: -1000,
                currency: CONST.CURRENCY.USD,
            };

            // When we get display value for amount
            const result = getDisplayValue(
                'amount',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            // Then it should return formatted currency string
            expect(result).toBe('$10.00');
        });

        it('should clean HTML and line breaks from description', () => {
            // Given a transaction with HTML description containing line breaks
            const transaction = {
                ...createRandomTransaction(0),
                comment: {
                    comment: '<p>This is a <strong>test</strong> description</p>\nwith line breaks\r\nand more text',
                },
            };

            // When we get display value for description
            const result = getDisplayValue(
                'description',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            // Then it should return cleaned text without HTML and with spaces instead of line breaks
            expect(result).toBe('This is a test description with line breaks and more text');
        });

        it('should sanitize tag with colons', () => {
            // Given a transaction with tag containing colons
            const transaction = {
                ...createRandomTransaction(0),
                tag: 'Department::Engineering::Frontend',
            };

            // When we get display value for tag
            const result = getDisplayValue('tag', transaction, getTransactionDetails(transaction), undefined, translateLocal, convertToDisplayString, mockLocaleCompare, formatPhoneNumber);

            // Then it should return sanitized tag names separated by commas
            expect(result).toBe('Department, Engineering, Frontend');
        });

        it('should return attendees in alphabetical order regardless of insertion order', () => {
            const transaction = {
                ...createRandomTransaction(0),
                comment: {
                    ...createRandomTransaction(0).comment,
                    attendees: [
                        {email: 'test2@example.com', displayName: 'Test User 2', avatarUrl: '', login: 'test2'},
                        {email: 'test1@example.com', displayName: 'Test User 1', avatarUrl: '', login: 'test1'},
                    ],
                },
            };
            const result = getDisplayValue(
                'attendees',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            expect(result).toBe('Test User 1, Test User 2');
        });

        it('should return string values directly', () => {
            // Given a transaction with string fields
            const transaction = {
                ...createRandomTransaction(0),
                merchant: 'Starbucks Coffee',
                modifiedMerchant: '',
                category: 'Food & Dining',
            };

            // When we get display values for string fields
            const merchantResult = getDisplayValue(
                'merchant',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );
            const categoryResult = getDisplayValue(
                'category',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            // Then it should return the string values
            expect(merchantResult).toBe('Starbucks Coffee');
            expect(categoryResult).toBe('Food & Dining');
        });

        it('should return "None" for unreported reportID', () => {
            // Given a transaction with unreported reportID
            const transaction = {
                ...createRandomTransaction(0),
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };

            // When we get display value for reportID
            const result = getDisplayValue(
                'reportID',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            // Then it should return translated "None"
            expect(result).toBe('common.none');
        });

        it("should return transaction's reportName when available for reportID", () => {
            // Given a transaction with reportID and reportName
            const transaction = {
                ...createRandomTransaction(0),
                reportID: '123',
                reportName: 'Test Report Name',
            };

            // When we get display value for reportID
            const result = getDisplayValue(
                'reportID',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            // Then it should return the reportName
            expect(result).toBe('Test Report Name');
        });

        it("should return report's name when no reportName available on transaction", async () => {
            // Given a random report
            const reportID = 456;
            const report = {
                ...createRandomReport(reportID, undefined),
                reportName: 'Test Report Name',
            };

            // Store the report in Onyx
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
            await waitForBatchedUpdates();

            // Given a transaction with reportID but no reportName
            const transaction = {
                ...createRandomTransaction(0),
                reportID: report.reportID,
                reportName: undefined,
            };

            // When we get display value for reportID
            const result = getDisplayValue(
                'reportID',
                transaction,
                getTransactionDetails(transaction),
                undefined,
                translateLocal,
                convertToDisplayString,
                mockLocaleCompare,
                formatPhoneNumber,
            );

            // Then it should return the report's name from Onyx
            expect(result).toBe(report.reportName);
        });
    });

    describe('getMergeFieldUpdatedValues', () => {
        it.each([-1000, 1000])('calculates tax from the selected displayed amount %s', (amount) => {
            // Given an expense stored with the opposite sign to its displayed amount
            const transaction = {...createRandomTransaction(0), currency: CONST.CURRENCY.USD, amount: -amount};
            const mergeTransaction = {...createRandomMergeTransaction(0), taxValue: '10%'};

            // When the user selects its displayed amount during merge
            const result = getMergeFieldUpdatedValues({
                transaction,
                field: 'amount',
                fieldValue: amount,
                getCurrencyDecimals: mockGetCurrencyDecimals,
                translate: translateLocal,
                mergeTransaction,
                destinationPolicy: undefined,
            });

            // Then the tax has the selected amount's displayed sign
            expect(result.taxAmount).toBe(amount < 0 ? -91 : 91);
        });
        it('should return updated values with the field value for non-special fields', () => {
            // Given a transaction and a basic field like merchant
            const transaction = {
                ...createRandomTransaction(0),
            };
            const fieldValue = 'New Merchant Name';

            // When we get updated values for merchant field
            const result = getMergeFieldUpdatedValues({
                transaction,
                field: 'merchant',
                fieldValue,
                getCurrencyDecimals: mockGetCurrencyDecimals,
                translate: translateLocal,
                destinationPolicy: undefined,
            });

            // Then it should return an object with the field value
            expect(result).toEqual({
                merchant: 'New Merchant Name',
            });
        });

        it('should include currency when field is amount', () => {
            // Given a transaction with EUR currency
            const transaction = {
                ...createRandomTransaction(0),
                currency: CONST.CURRENCY.EUR,
            };
            const fieldValue = 2500;

            // When we get updated values for amount field
            const result = getMergeFieldUpdatedValues({
                transaction,
                field: 'amount',
                fieldValue,
                getCurrencyDecimals: mockGetCurrencyDecimals,
                translate: translateLocal,
                destinationPolicy: undefined,
            });

            // Then it should include both amount and currency
            expect(result).toEqual({
                amount: 2500,
                currency: CONST.CURRENCY.EUR,
            });
        });

        it('should include reportName when field is reportID', () => {
            // Given a transaction with a reportID and reportName
            const transaction = {
                ...createRandomTransaction(0),
                reportID: '123',
                reportName: 'Test Report',
            };
            const fieldValue = '456';

            // When we get updated values for reportID field
            const result = getMergeFieldUpdatedValues({
                transaction,
                field: 'reportID',
                fieldValue,
                getCurrencyDecimals: mockGetCurrencyDecimals,
                translate: translateLocal,
                destinationPolicy: undefined,
            });

            // Then it should include both reportID and reportName
            expect(result).toEqual({
                reportID: '456',
                reportName: 'Test Report',
            });
        });

        it('should include additional fields when merchant field is selected for distance request', () => {
            // Given a distance request transaction
            const transaction = {
                ...createRandomDistanceRequestTransaction(0),
                currency: CONST.CURRENCY.USD,
                amount: 2500,
                receipt: {receiptID: 123, source: 'receipt.jpg'},
                comment: {
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'unit123',
                        quantity: 25.5,
                    },
                    waypoints: {
                        waypoint0: {name: 'Start Location', address: '123 Start St'},
                        waypoint1: {name: 'End Location', address: '456 End Ave'},
                    },
                },
                taxCode: 'id_TAX_RATE_1',
                taxValue: '5%',
                taxName: '5%',
                taxAmount: 125,
            };
            const fieldValue = 'New Distance Merchant';

            // When we get updated values for merchant field
            const result = getMergeFieldUpdatedValues({
                transaction,
                field: 'merchant',
                fieldValue,
                getCurrencyDecimals: mockGetCurrencyDecimals,
                translate: translateLocal,
                destinationPolicy: undefined,
            });

            // Then it should include merchant plus all distance-specific fields
            expect(result).toEqual({
                merchant: 'New Distance Merchant',
                amount: -2500,
                currency: CONST.CURRENCY.USD,
                receipt: {receiptID: 123, source: 'receipt.jpg'},
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID: 'unit123',
                    quantity: 25.5,
                },
                waypoints: {
                    waypoint0: {name: 'Start Location', address: '123 Start St'},
                    waypoint1: {name: 'End Location', address: '456 End Ave'},
                },
                routes: null,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                taxCode: 'id_TAX_RATE_1',
                taxValue: '5%',
                taxName: '5%',
                taxAmount: -125,
            });
        });
    });

    describe('getMergeFieldErrorText', () => {
        it('should return specific error message for attendees field', () => {
            // Given a merge field data object for attendees field
            const mergeField = {
                field: 'attendees' as const,
                label: 'Attendees',
                options: [],
            };

            // When we get the error text for attendees field
            const result = getMergeFieldErrorText(translateLocal, mergeField);

            // Then it should return the specific attendees error message
            expect(result).toBe(translateLocal('transactionMerge.detailsPage.pleaseSelectAttendees'));
        });

        it('should return generic error message for merchant field', () => {
            // Given a merge field data object for merchant field
            const mergeField = {
                field: 'merchant' as const,
                label: 'Merchant',
                options: [],
            };

            // When we get the error text for merchant field
            const result = getMergeFieldErrorText(translateLocal, mergeField);

            // Then it should return the generic error message with lowercase field name
            expect(result).toBe(translateLocal('transactionMerge.detailsPage.pleaseSelectError', {field: 'merchant'}));
        });
    });

    describe('areTransactionsEligibleForMerge', () => {
        it('should return false when either transaction is undefined', () => {
            // Given one transaction is undefined
            const transaction = createRandomTransaction(0);

            // When we check if they are eligible for merge
            const result1 = areTransactionsEligibleForMerge(undefined, transaction);
            const result2 = areTransactionsEligibleForMerge(transaction, undefined);
            const result3 = areTransactionsEligibleForMerge(undefined, undefined);

            // Then it should return false because both transactions are required
            expect(result1).toBe(false);
            expect(result2).toBe(false);
            expect(result3).toBe(false);
        });

        it('should return false when source transaction is pending delete', () => {
            // Given transactions where source is pending delete
            const targetTransaction = {
                ...createRandomTransaction(0),
            };
            const sourceTransaction = {
                ...createRandomTransaction(1),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(targetTransaction, sourceTransaction);

            // Then it should return false because source transaction is pending delete
            expect(result).toBe(false);
        });

        it('should return true if both transactions are cash', () => {
            // Given both transactions are cash transactions
            const transaction1 = {
                ...createRandomTransaction(0),
                merchant: 'Starbucks Coffee',
                modifiedMerchant: '',
                category: 'Food & Dining',
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const transaction2 = {
                ...createRandomTransaction(1),
                merchant: 'Caribou Coffee',
                modifiedMerchant: '',
                category: 'Food & Dining',
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(transaction1, transaction2);

            // Then it should return true because both are cash transactions
            expect(result).toBe(true);
        });

        it('should return true if one transaction is cash and one is card', () => {
            // Given one cash and one card transaction
            const cashTransaction = {
                ...createRandomTransaction(0),
                merchant: 'Starbucks Coffee',
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            };
            const cardTransaction = {
                ...createRandomTransaction(1),
                merchant: 'Caribou Coffee',
                managedCard: true,
            };

            // When we check if they are eligible for merge
            const result1 = areTransactionsEligibleForMerge(cashTransaction, cardTransaction);
            const result2 = areTransactionsEligibleForMerge(cardTransaction, cashTransaction);

            // Then it should return true for both orders
            expect(result1).toBe(true);
            expect(result2).toBe(true);
        });

        it('should return false if both transactions are from a card', () => {
            // Given both transactions are card transactions
            const transaction1 = {
                ...createRandomTransaction(0),
                merchant: 'Starbucks Coffee',
                modifiedMerchant: '',
                category: 'Food & Dining',
                managedCard: true,
                comment: {},
            };
            const transaction2 = {
                ...createRandomTransaction(1),
                merchant: 'Caribou Coffee',
                modifiedMerchant: '',
                category: 'Food & Dining',
                managedCard: true,
                comment: {},
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(transaction1, transaction2);

            // Then it should return false because both are card transactions
            expect(result).toBe(false);
        });

        it('should return false if both transactions have $0 amount', () => {
            // Given both transactions have $0 amount
            const transaction1 = {
                ...createRandomTransaction(0),
                amount: 0,
            };
            const transaction2 = {
                ...createRandomTransaction(1),
                amount: 0,
            };

            // When we check if they are eligible for merge
            const result = areTransactionsEligibleForMerge(transaction1, transaction2);

            // Then it should return false because both have $0 amount
            expect(result).toBe(false);
        });

        it('should return true if only one transaction has $0 amount', () => {
            // Given one transaction has $0 amount and the other has a non-zero amount
            const zeroTransaction = {
                ...createRandomTransaction(0),
                amount: 0,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const nonZeroTransaction = {
                ...createRandomTransaction(1),
                amount: 1000,
                managedCard: false,
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };

            // When we check if they are eligible for merge
            const result1 = areTransactionsEligibleForMerge(zeroTransaction, nonZeroTransaction);
            const result2 = areTransactionsEligibleForMerge(nonZeroTransaction, zeroTransaction);

            // Then it should return true for both orders
            expect(result1).toBe(true);
            expect(result2).toBe(true);
        });

        it('should return false if per diem transaction is merged with card transaction', () => {
            // Given a per diem transaction and a card transaction
            const perDiemTransaction = {
                ...createRandomTransaction(0),
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    },
                },
            };
            const cardTransaction = {
                ...createRandomTransaction(1),
                managedCard: true,
            };

            // When we check if they are eligible for merge
            const result1 = areTransactionsEligibleForMerge(perDiemTransaction, cardTransaction);
            const result2 = areTransactionsEligibleForMerge(cardTransaction, perDiemTransaction);

            // Then it should return false for both orders
            expect(result1).toBe(false);
            expect(result2).toBe(false);
        });
    });

    describe('getRateFromMerchant', () => {
        it('should return empty string for undefined merchant', () => {
            // Given an undefined merchant
            const merchant = undefined;

            // When we get rate from merchant
            const result = getRateFromMerchant(merchant);

            // Then it should return empty string
            expect(result).toBe('');
        });

        it('should extract rate from distance merchant string', () => {
            // Given a distance merchant string with rate
            const merchant = '5.2 mi @ $0.50 / mi';

            // When we get rate from merchant
            const result = getRateFromMerchant(merchant);

            // Then it should return the rate portion
            expect(result).toBe('$0.50 / mi');
        });
    });

    describe('isFromCreditCardImport', () => {
        it('should return false for CSV-imported card transactions (bank === upload)', () => {
            // Given a CSV-imported card transaction with bank === 'upload'
            const transaction = {
                ...createRandomTransaction(0),
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD,
                cardName: 'My Card',
                cardNumber: 'XXXXX1XXXXXXXXXXXXXXX',
                cardID: 123456,
                managedCard: false,
            };

            // When we check if it is from credit card import
            // Then it should return false because CSV uploads are not treated as card imports
            expect(isFromCreditCardImport(transaction)).toBe(false);
        });

        it('should return false for CSV-imported card transactions even when transactionType is card (search snapshot)', () => {
            // Given a CSV-imported transaction that also has transactionType: 'card' from search snapshot
            const transaction = {
                ...createRandomTransaction(0),
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD,
                cardName: 'My Card',
                cardID: 123456,
                managedCard: false,
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CARD,
            };

            // When we check if it is from credit card import
            // Then it should return false because bank === 'upload' takes precedence over transactionType
            expect(isFromCreditCardImport(transaction)).toBe(false);
        });

        it('should return true for transactions with transactionType card and non-upload bank', () => {
            // Given a transaction with only transactionType 'card' from search snapshot (no other card fields)
            const transaction = {
                ...createRandomTransaction(0),
                bank: '',
                cardName: '',
                cardNumber: '',
                cardID: undefined,
                managedCard: false,
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CARD,
            };

            // When we check if it is from credit card import
            // Then it should return true
            expect(isFromCreditCardImport(transaction)).toBe(true);
        });

        it('should return false for cash transactions', () => {
            // Given a cash transaction with no other card fields
            const transaction = {
                ...createRandomTransaction(0),
                bank: '',
                cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
                cardNumber: '',
                cardID: undefined,
                managedCard: false,
            };

            // When we check if it is from credit card import
            // Then it should return false
            expect(isFromCreditCardImport(transaction)).toBe(false);
        });

        it('should return true for managed card transactions', () => {
            // Given a transaction where only managedCard is true (no other card fields)
            const transaction = {
                ...createRandomTransaction(0),
                bank: '',
                cardName: '',
                cardNumber: '',
                cardID: undefined,
                managedCard: true,
            };

            // When we check if it is from credit card import
            // Then it should return true via the managedCard branch
            expect(isFromCreditCardImport(transaction)).toBe(true);
        });

        it('should return true for transactions with cardNumber', () => {
            // Given a transaction where only cardNumber is set (no other card fields)
            const transaction = {
                ...createRandomTransaction(0),
                bank: '',
                cardName: '',
                cardNumber: 'XXXX1234',
                cardID: undefined,
                managedCard: false,
            };

            // When we check if it is from credit card import
            // Then it should return true via the cardNumber branch
            expect(isFromCreditCardImport(transaction)).toBe(true);
        });

        it('should return true for transactions with a non-upload bank', () => {
            // Given a transaction where only bank is set (no other card fields)
            const transaction = {
                ...createRandomTransaction(0),
                bank: 'some_bank_feed',
                cardName: '',
                cardNumber: '',
                cardID: undefined,
                managedCard: false,
            };

            // When we check if it is from credit card import
            // Then it should return true via the bank branch
            expect(isFromCreditCardImport(transaction)).toBe(true);
        });

        it('should return false for transactions with no card-related fields', () => {
            // Given a plain transaction with no card-related fields
            const transaction = {
                ...createRandomTransaction(0),
                bank: '',
                cardName: '',
                cardNumber: '',
                cardID: undefined,
                managedCard: false,
            };

            // When we check if it is from credit card import
            // Then it should return false
            expect(isFromCreditCardImport(transaction)).toBe(false);
        });

        it('should return false for undefined transaction', () => {
            // Given an undefined transaction
            // When we check if it is from credit card import
            // Then it should return false
            expect(isFromCreditCardImport(undefined)).toBe(false);
        });

        it('should allow merging CSV-imported card expense with managed card even when search snapshot adds transactionType card', () => {
            // Given a CSV-imported transaction with transactionType: 'card' from search snapshot and a managed card transaction
            // This is the exact regression scenario: after visiting Reports, search snapshot adds transactionType: 'card'
            const csvSnapshotTransaction = {
                ...createRandomTransaction(0),
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD,
                cardName: 'My CSV Card',
                cardNumber: 'XXXXX1XXXXXXXXXXXXXXX',
                cardID: 123456,
                managedCard: false,
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CARD,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const managedCardTransaction = {
                ...createRandomTransaction(1),
                bank: '',
                cardName: '',
                cardNumber: '',
                cardID: undefined,
                managedCard: true,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };

            // When we check if they are eligible for merge
            // Then it should still return true because bank === 'upload' takes precedence over transactionType
            expect(areTransactionsEligibleForMerge(csvSnapshotTransaction, managedCardTransaction)).toBe(true);
            expect(areTransactionsEligibleForMerge(managedCardTransaction, csvSnapshotTransaction)).toBe(true);
        });

        it('should show amount as conflict field when CSV transaction has transactionType card from search snapshot', () => {
            // Given a CSV-imported target transaction with transactionType: 'card' from search snapshot
            // This is the exact regression: after visiting Reports, amount was incorrectly auto-resolved
            const targetTransaction = {
                ...createRandomTransaction(0),
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD,
                cardName: 'My CSV Card',
                cardNumber: 'XXXXX1XXXXXXXXXXXXXXX',
                managedCard: false,
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CARD,
                amount: -685,
                currency: CONST.CURRENCY.USD,
                comment: {},
            };
            const sourceTransaction = {
                ...createRandomTransaction(1),
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD,
                cardName: 'My CSV Card',
                cardNumber: 'XXXXX1XXXXXXXXXXXXXXX',
                managedCard: false,
                amount: -1810,
                currency: CONST.CURRENCY.USD,
                comment: {},
            };

            // When we get mergeable data and conflict fields
            const {conflictFields} = getMergeableDataAndConflictFields(targetTransaction, sourceTransaction, mockLocaleCompare, translateLocal, mockGetCurrencyDecimals);

            // Then amount should still be a conflict field (not auto-resolved by transactionType: 'card')
            expect(conflictFields).toContain('amount');
        });
    });

    describe('willReportBecomeOneTransactionReportAfterMerge', () => {
        const REPORT_ID = 'R1';
        const buildTransaction = (transactionID: string, reportID: string, overrides: Partial<Transaction> = {}): Transaction => ({
            ...createRandomTransaction(0),
            transactionID,
            reportID,
            ...overrides,
        });
        const toCollection = (transactions: Transaction[]) =>
            Object.fromEntries(transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction])) as OnyxCollection<Transaction>;
        const toSearchData = (transactions: Transaction[]): SearchResults['data'] => {
            const data: SearchResults['data'] = {};
            for (const transaction of transactions) {
                data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
            }
            return data;
        };

        it('returns true when the report already holds a single expense and the source lives elsewhere', () => {
            // Given a report that only contains the target, and a source in another report
            const target = buildTransaction('target', REPORT_ID);

            // When we check if the report becomes a one-transaction report after the merge
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, 'source', toCollection([target]), undefined, [], false);

            // Then it should be true because only the target is left
            expect(result).toBe(true);
        });

        it('returns true when merging the only two expenses in a report', () => {
            // Given a report with exactly the target and the source
            const target = buildTransaction('target', REPORT_ID);
            const source = buildTransaction('source', REPORT_ID);

            // When we check after the source is merged away
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, source.transactionID, toCollection([target, source]), undefined, [], false);

            // Then it should be true because only the target remains
            expect(result).toBe(true);
        });

        it('returns false when the report still has other expenses after the merge', () => {
            // Given a report with the target, the source, and another expense
            const target = buildTransaction('target', REPORT_ID);
            const source = buildTransaction('source', REPORT_ID);
            const other = buildTransaction('other', REPORT_ID);

            // When we check after the source is merged away
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, source.transactionID, toCollection([target, source, other]), undefined, [], false);

            // Then it should be false because the target and the other expense remain
            expect(result).toBe(false);
        });

        it('counts expenses from the Search snapshot when they are missing from Onyx', () => {
            // Given a report whose expenses are only in the Search snapshot, not the Onyx collection
            const target = buildTransaction('target', REPORT_ID);
            const source = buildTransaction('source', REPORT_ID);
            const other = buildTransaction('other', REPORT_ID);

            // When we check after the source is merged away
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, source.transactionID, {}, toSearchData([target, source, other]), [], false);

            // Then it should be false because the snapshot still shows the target and the other expense
            expect(result).toBe(false);
        });

        it('dedupes expenses that appear in both Onyx and the Search snapshot', () => {
            // Given the same target and source in both sources
            const target = buildTransaction('target', REPORT_ID);
            const source = buildTransaction('source', REPORT_ID);

            // When we check after the source is merged away
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, source.transactionID, toCollection([target, source]), toSearchData([target, source]), [], false);

            // Then it should be true because the duplicated target is only counted once
            expect(result).toBe(true);
        });

        it('ignores siblings pending deletion while online', () => {
            // Given a report with the target and a sibling that is pending deletion, while online
            const target = buildTransaction('target', REPORT_ID);
            const deletingSibling = buildTransaction('deleting', REPORT_ID, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

            // When we check after the merge
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, 'source', toCollection([target, deletingSibling]), undefined, [], false);

            // Then it should be true because the deleting sibling is hidden online and doesn't count
            expect(result).toBe(true);
        });

        it('keeps siblings pending deletion while offline', () => {
            // Given the same report with a sibling pending deletion, but now offline
            const target = buildTransaction('target', REPORT_ID);
            const deletingSibling = buildTransaction('deleting', REPORT_ID, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

            // When we check after the merge while offline
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, 'source', toCollection([target, deletingSibling]), undefined, [], true);

            // Then it should be false because the Search report still shows the deleting sibling while offline
            expect(result).toBe(false);
        });

        it('lets the optimistic Onyx copy override a stale Search snapshot row', () => {
            // Given a sibling pending deletion in Onyx that still appears (without the pending state) in the stale snapshot
            const target = buildTransaction('target', REPORT_ID);
            const deletingInOnyx = buildTransaction('deleting', REPORT_ID, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            const deletingInSnapshot = buildTransaction('deleting', REPORT_ID);

            // When we check while online
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, 'source', toCollection([target, deletingInOnyx]), toSearchData([target, deletingInSnapshot]), [], false);

            // Then it should be true because the Onyx copy wins and the deleting sibling is excluded
            expect(result).toBe(true);
        });

        it('excludes a superseded pending card authorization from the count', () => {
            // Given a posted Expensify Card expense, its stale pending auth from the same chain, and the merge source
            const target = buildTransaction('posted', REPORT_ID, {bank: CONST.EXPENSIFY_CARD.BANK, parentTransactionID: 'authRoot', status: CONST.TRANSACTION.STATUS.POSTED});
            const supersededPendingAuth = buildTransaction('authPending', REPORT_ID, {
                bank: CONST.EXPENSIFY_CARD.BANK,
                parentTransactionID: 'authRoot',
                status: CONST.TRANSACTION.STATUS.PENDING,
            });
            const source = buildTransaction('source', REPORT_ID);

            // When we check after the source is merged away
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, source.transactionID, toCollection([target, supersededPendingAuth, source]), undefined, [], false);

            // Then it should be true because the superseded pending auth is hidden, leaving only the posted expense
            expect(result).toBe(true);
        });

        it('excludes an expense whose IOU action was deleted but left its transaction row behind', () => {
            // Given a report with the target and a sibling whose IOU action was deleted while its transaction row lingers in Onyx
            const target = buildTransaction('target', REPORT_ID);
            const deletedRow = buildTransaction('deletedRow', REPORT_ID);
            const buildIOUAction = (index: number, transactionID: string, isDeleted: boolean): ReportAction => ({
                ...createRandomReportAction(index),
                reportActionID: `action_${transactionID}`,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                // An empty message marks the action as a deleted comment; a populated one keeps it live.
                message: isDeleted ? [] : [{type: 'COMMENT', html: 'expense', text: 'expense'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: transactionID},
            });
            // The target keeps a live action; the sibling's action is a deleted comment (empty message).
            const reportActions = [buildIOUAction(0, 'target', false), buildIOUAction(1, 'deletedRow', true)];

            // When we check after the merge, counting exactly what the Search report renders
            const result = willReportBecomeOneTransactionReportAfterMerge(REPORT_ID, 'source', toCollection([target, deletedRow]), undefined, reportActions, false);

            // Then it should be true because the deleted expense's lingering row is not counted
            expect(result).toBe(true);
        });

        it('returns false for the unreported and split sentinel reports', () => {
            // Given a single expense in each sentinel report
            const unreported = buildTransaction('unreported', CONST.REPORT.UNREPORTED_REPORT_ID);
            const split = buildTransaction('split', CONST.REPORT.SPLIT_REPORT_ID);

            // When we check each sentinel report
            const unreportedResult = willReportBecomeOneTransactionReportAfterMerge(CONST.REPORT.UNREPORTED_REPORT_ID, 'source', toCollection([unreported]), undefined, [], false);
            const splitResult = willReportBecomeOneTransactionReportAfterMerge(CONST.REPORT.SPLIT_REPORT_ID, 'source', toCollection([split]), undefined, [], false);

            // Then both should be false because those reportIDs are shared across expenses
            expect(unreportedResult).toBe(false);
            expect(splitResult).toBe(false);
        });

        it('returns false when the reportID is undefined', () => {
            // Given no reportID
            // When we check whether the report collapses to a single expense
            const result = willReportBecomeOneTransactionReportAfterMerge(undefined, 'source', {}, undefined, [], false);

            // Then it should be false
            expect(result).toBe(false);
        });
    });
});
