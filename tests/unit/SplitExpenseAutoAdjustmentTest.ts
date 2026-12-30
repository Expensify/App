import {
    addSplitExpenseField,
    evenlyDistributeSplitExpenseAmounts,
    removeSplitExpenseField,
    resetSplitExpensesByDateRange,
    updateSplitExpenseAmountField,
} from '@libs/actions/IOU/SplitExpenseItems';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Transaction} from '@src/types/onyx';
import type {SplitExpense} from '@src/types/onyx/IOU';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {getCurrencyDecimalsLocal, getCurrencySymbolLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/**
 * Tests for the split expense auto-adjustment feature.
 * When splitting an expense:
 * - Unedited splits auto-adjust to sum to 100%/total amount
 * - Manually edited splits are "locked" and preserved
 * - Adding a new split redistributes among unedited splits
 */
describe('Split Expense Auto-Adjustment', () => {
    const ORIGINAL_TRANSACTION_ID = 'originalTx123';
    const REPORT_ID = 'report123';
    const CURRENCY = 'USD';
    const TOTAL_AMOUNT = 1000; // $10.00 in cents

    // Helper to create a mock draft transaction
    const createMockDraftTransaction = (splitExpenses: SplitExpense[], amount = TOTAL_AMOUNT): Transaction =>
        createMock<Transaction>({
            transactionID: ORIGINAL_TRANSACTION_ID,
            reportID: REPORT_ID,
            amount,
            currency: CURRENCY,
            comment: {
                originalTransactionID: ORIGINAL_TRANSACTION_ID,
                splitExpenses,
            },
        });

    // Helper to create a split expense
    const createSplitExpense = (transactionID: string, amount: number, isManuallyEdited = false, taxValue?: string): SplitExpense => ({
        transactionID,
        amount,
        created: '2024-01-01',
        isManuallyEdited,
        taxValue,
    });

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('addSplitExpenseField', () => {
        it('should redistribute evenly when adding a split to 2 unedited splits', async () => {
            // Setup: 2 splits at $5/$5 (50/50)
            const initialSplits = [createSplitExpense('split1', 500, false), createSplitExpense('split2', 500, false)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Add a third split
            addSplitExpenseField(mockTransaction, mockTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Verify: Should be 3 splits at ~$3.33/$3.33/$3.34 (33/33/34%)
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.length).toBe(3);

            // Total should equal original amount
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);

            // All splits should be unedited
            expect(splitExpenses.every((split) => !split.isManuallyEdited)).toBe(true);
        });

        it('should preserve edited splits when adding a new split', async () => {
            // Setup: 2 splits - one edited at $3, one unedited at $7
            const initialSplits = [
                createSplitExpense('split1', 300, true), // Edited/locked
                createSplitExpense('split2', 700, false), // Unedited
            ];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Add a new split
            addSplitExpenseField(mockTransaction, mockTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Verify: 3 splits
            // Split 1: locked at 300
            // New split + Split 2: share remaining 700 -> 350 each
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.length).toBe(3);

            // Verify split 1 is still 300 and marked as edited
            const split1 = splitExpenses.find((s) => s.transactionID === 'split1');
            expect(split1?.amount).toBe(300);
            expect(split1?.isManuallyEdited).toBe(true);

            // Verify total matches
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);
        });

        it('should redistribute unedited splits when manual edits exist and totals do not match', async () => {
            // Setup: Total $10.00, edited split at $3.00, unedited split at $3.00 (sum != total)
            const initialSplits = [createSplitExpense('split1', 300, true), createSplitExpense('split2', 300, false)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Add a new split
            addSplitExpenseField(mockTransaction, mockTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.length).toBe(3);

            const editedSplit = splitExpenses.find((split) => split.transactionID === 'split1');
            expect(editedSplit?.amount).toBe(300);
            expect(editedSplit?.isManuallyEdited).toBe(true);

            const uneditedAmounts = splitExpenses
                .filter((split) => !split.isManuallyEdited)
                .map((split) => split.amount)
                .sort((a, b) => a - b);
            expect(uneditedAmounts).toEqual([350, 350]);

            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);
        });

        it('should clear split date range when adding a split', async () => {
            const originalTransactionID = ORIGINAL_TRANSACTION_ID;
            const transactionID = 'currentTx456';
            const initialSplits = [createSplitExpense('split1', 1000, false)];

            const draftTransaction = createMock<Transaction>({
                transactionID,
                reportID: REPORT_ID,
                amount: TOTAL_AMOUNT,
                currency: CURRENCY,
                comment: {
                    originalTransactionID,
                    splitExpenses: initialSplits,
                    splitsStartDate: '2024-01-01',
                    splitsEndDate: '2024-01-03',
                },
            });

            const transaction = createMock<Transaction>({
                transactionID,
                reportID: REPORT_ID,
                amount: TOTAL_AMOUNT,
                currency: CURRENCY,
                comment: {
                    comment: 'Test comment',
                    splitExpenses: [],
                    attendees: [],
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                },
            });

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, draftTransaction);
            await waitForBatchedUpdates();

            addSplitExpenseField(transaction, draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            const updatedDraft = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(updatedDraft?.comment?.splitsStartDate).toBeUndefined();
            expect(updatedDraft?.comment?.splitsEndDate).toBeUndefined();
            expect(updatedDraft?.comment?.splitExpenses?.length).toBe(2);
        });

        it('should keep new split at 0 when manual edits exist and sum matches total', async () => {
            // Setup: Total -$10.00, splits already sum to -$10.00
            const total = -1000;
            const initialSplits = [
                createSplitExpense('split1', -500, true), // -$5.00 (edited)
                createSplitExpense('split2', -500, true), // -$5.00 (edited)
            ];

            const mockTransaction = createMockDraftTransaction(initialSplits, total);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Add new split
            addSplitExpenseField(mockTransaction, mockTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Verify: New split should stay at 0 (not redistributed)
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.length).toBe(3);

            // Original splits unchanged
            expect(splitExpenses.at(0)?.amount).toBe(-500);
            expect(splitExpenses.at(1)?.amount).toBe(-500);

            // New split is 0, not redistributed
            expect(splitExpenses.at(2)?.amount).toBe(0);
            expect(splitExpenses.at(2)?.isManuallyEdited).toBe(false);

            // Total should be -$10.00 + $0 = -$10.00 (unchanged)
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(-1000);
        });

        it('should redistribute when no manual edits exist', async () => {
            // Setup: Total -$10.00, splits sum to -$8.00 (don't match)
            const total = -1000; // -$10.00
            const initialSplits = [
                createSplitExpense('split1', -500, false), // -$5.00 (unedited)
                createSplitExpense('split2', -500, false), // -$5.00 (unedited)
            ];

            const mockTransaction = createMockDraftTransaction(initialSplits, total);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Add new split
            addSplitExpenseField(mockTransaction, mockTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Verify: All unedited splits should be redistributed
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.length).toBe(3);

            // Should redistribute evenly (splits sum to total, but NO manual edits)
            const amounts = splitExpenses.map((s) => s.amount).sort((a, b) => a - b);
            expect(amounts).toEqual([-334, -333, -333]); // -$3.34, -$3.33, -$3.33

            // Total matches -$10.00
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(-1000);
        });
    });

    describe('removeSplitExpenseField', () => {
        it('should redistribute evenly when removing a split from 3 unedited splits', async () => {
            // Setup: 3 splits at ~$3.33/$3.33/$3.34
            const initialSplits = [createSplitExpense('split1', 333, false), createSplitExpense('split2', 333, false), createSplitExpense('split3', 334, false)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Remove split 3
            removeSplitExpenseField(mockTransaction, undefined, 'split3', getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Verify: Should be 2 splits at $5/$5 (50/50)
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.length).toBe(2);
            expect(splitExpenses.find((s) => s.transactionID === 'split3')).toBeUndefined();

            // Each remaining split should be 500
            expect(splitExpenses.every((s) => s.amount === 500)).toBe(true);

            // Total should equal original amount
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);
        });

        it('should preserve edited splits and redistribute remaining to unedited when removing', async () => {
            // Setup: 3 splits:
            // split1: 300 (edited/locked)
            // split2: 350 (unedited)
            // split3: 350 (unedited)
            // Total: 1000
            const initialSplits = [createSplitExpense('split1', 300, true), createSplitExpense('split2', 350, false), createSplitExpense('split3', 350, false)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Remove split 3
            removeSplitExpenseField(mockTransaction, undefined, 'split3', getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Verify: 2 splits
            // split1 preserved at 300
            // split2 takes remaining 700 (1000 - 300)
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.length).toBe(2);

            const split1 = splitExpenses.find((s) => s.transactionID === 'split1');
            const split2 = splitExpenses.find((s) => s.transactionID === 'split2');

            expect(split1?.amount).toBe(300);
            expect(split1?.isManuallyEdited).toBe(true);

            expect(split2?.amount).toBe(700);
            expect(split2?.isManuallyEdited).toBe(false);

            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);
        });

        it('should handle removing a manually edited split', async () => {
            // Setup: 3 splits:
            // split1: 300 (edited/locked)
            // split2: 350 (unedited)
            // split3: 350 (unedited)
            const initialSplits = [createSplitExpense('split1', 300, true), createSplitExpense('split2', 350, false), createSplitExpense('split3', 350, false)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Remove split 1 (the edited one)
            removeSplitExpenseField(mockTransaction, undefined, 'split1', getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Verify: 2 unedited splits remain
            // They should redistribute the full 1000 -> 500 each
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.length).toBe(2);
            expect(splitExpenses.find((s) => s.transactionID === 'split1')).toBeUndefined();

            expect(splitExpenses.every((s) => s.amount === 500)).toBe(true);

            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);
        });
    });

    describe('updateSplitExpenseAmountField', () => {
        it('should mark edited split and redistribute remaining to unedited splits', async () => {
            // Setup: 3 unedited splits at $3.33/$3.33/$3.34
            const initialSplits = [createSplitExpense('split1', 333, false), createSplitExpense('split2', 333, false), createSplitExpense('split3', 334, false)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Edit split1 to $3.00
            updateSplitExpenseAmountField(
                mockTransaction,
                await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mockTransaction?.comment?.originalTransactionID}`),
                'split1',
                300,
                undefined,
                false,
                undefined,
                getCurrencySymbolLocal,
                getCurrencyDecimalsLocal,
            );
            await waitForBatchedUpdates();

            // Verify
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];

            // Edited split should be locked at $3
            const editedSplit = splitExpenses.find((s) => s.transactionID === 'split1');
            expect(editedSplit?.amount).toBe(300);
            expect(editedSplit?.isManuallyEdited).toBe(true);

            // Remaining $7 should be split between 2 unedited splits
            const uneditedSplits = splitExpenses.filter((s) => !s.isManuallyEdited);
            expect(uneditedSplits.length).toBe(2);
            const uneditedTotal = uneditedSplits.reduce((sum, s) => sum + s.amount, 0);
            expect(uneditedTotal).toBe(700);

            // Total should equal original amount
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);
        });

        it('should not redistribute when all splits are manually edited', async () => {
            // Setup: 2 manually edited splits
            const initialSplits = [createSplitExpense('split1', 400, true), createSplitExpense('split2', 600, true)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Edit split1 to $5.00
            updateSplitExpenseAmountField(
                mockTransaction,
                await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mockTransaction?.comment?.originalTransactionID}`),
                'split1',
                500,
                undefined,
                false,
                undefined,
                getCurrencySymbolLocal,
                getCurrencyDecimalsLocal,
            );
            await waitForBatchedUpdates();

            // Verify: split2 should remain unchanged
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];

            expect(splitExpenses.find((s) => s.transactionID === 'split1')?.amount).toBe(500);
            expect(splitExpenses.find((s) => s.transactionID === 'split2')?.amount).toBe(600);

            // Note: Total now exceeds original amount (user error case)
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(1100);
        });

        it('should recalculate the edited split tax amount from its own tax rate', async () => {
            // Each split has its own 10% tax rate; editing a split's amount must recompute its tax from that rate.
            const initialSplits = [createSplitExpense('split1', 500, false, '10%'), createSplitExpense('split2', 500, false, '10%')];
            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`,
                createMock<Transaction>({transactionID: ORIGINAL_TRANSACTION_ID, amount: TOTAL_AMOUNT, currency: CURRENCY, taxAmount: 0}),
            );
            await waitForBatchedUpdates();

            // Action: Edit split1 to $3.00
            updateSplitExpenseAmountField(
                mockTransaction,
                await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mockTransaction?.comment?.originalTransactionID}`),
                'split1',
                300,
                undefined,
                false,
                undefined,
                getCurrencySymbolLocal,
                getCurrencyDecimalsLocal,
            );
            await waitForBatchedUpdates();

            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];

            // Edited split's tax is computed from its own 10% rate on the new $3 amount (not from the 0 original tax)
            const editedSplit = splitExpenses.find((s) => s.transactionID === 'split1');
            expect(editedSplit?.amount).toBe(300);
            expect(editedSplit?.taxAmount).toBeGreaterThan(0);
        });

        it('should ignore NaN amount and preserve existing split values', async () => {
            // Setup: 2 unedited splits at $5/$5
            const initialSplits = [createSplitExpense('split1', 500, false), createSplitExpense('split2', 500, false)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Try to update with NaN amount (simulates user entering just "-")
            updateSplitExpenseAmountField(
                mockTransaction,
                await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mockTransaction?.comment?.originalTransactionID}`),
                'split1',
                NaN,
                undefined,
                false,
                undefined,
                getCurrencySymbolLocal,
                getCurrencyDecimalsLocal,
            );
            await waitForBatchedUpdates();

            // Verify: Splits should remain unchanged
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            expect(splitExpenses.find((s) => s.transactionID === 'split1')?.amount).toBe(500);
            expect(splitExpenses.find((s) => s.transactionID === 'split2')?.amount).toBe(500);

            // Total should still equal original amount
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);
        });
    });

    describe('evenlyDistributeSplitExpenseAmounts', () => {
        it('should reset isManuallyEdited and distribute evenly', async () => {
            // Setup: 3 splits with some manually edited
            const initialSplits = [createSplitExpense('split1', 300, true), createSplitExpense('split2', 400, true), createSplitExpense('split3', 300, false)];

            const mockTransaction = createMockDraftTransaction(initialSplits);

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Make splits even
            evenlyDistributeSplitExpenseAmounts(mockTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Verify
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];

            // All splits should now be unedited
            expect(splitExpenses.every((split) => !split.isManuallyEdited)).toBe(true);

            // Total should equal original amount
            const totalAmount = splitExpenses.reduce((sum, split) => sum + split.amount, 0);
            expect(totalAmount).toBe(TOTAL_AMOUNT);

            // Should be distributed as $3.33/$3.33/$3.34
            const amounts = splitExpenses.map((s) => s.amount).sort((a, b) => a - b);
            expect(amounts).toEqual([333, 333, 334]);
        });

        it('should recalculate each split tax amount from its own tax rate when distributing evenly', async () => {
            // Regression: original expense uses a 0% tax rate, but each split has its own rate (5% / 10%).
            // "Make splits even" is not the initial split state, so it must recompute each split's tax from its
            // own rate applied to the new amount, not from the (zero) original tax amount.
            const initialSplits = [createSplitExpense('split1', 300, true, '5%'), createSplitExpense('split2', 700, true, '10%')];
            const mockTransaction = createMockDraftTransaction(initialSplits);
            // Original expense has a 0% tax rate -> taxAmount 0
            const originalTransaction = createMock<Transaction>({transactionID: ORIGINAL_TRANSACTION_ID, amount: TOTAL_AMOUNT, currency: CURRENCY, taxAmount: 0});

            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, mockTransaction);
            await waitForBatchedUpdates();

            // Action: Make splits even ($5/$5)
            evenlyDistributeSplitExpenseAmounts(mockTransaction, originalTransaction, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];

            // Tax must be computed from each split's own rate applied to its new $5 amount (not $0)
            const split1Tax = splitExpenses.find((s) => s.transactionID === 'split1')?.taxAmount ?? 0;
            const split2Tax = splitExpenses.find((s) => s.transactionID === 'split2')?.taxAmount ?? 0;
            expect(split1Tax).toBeGreaterThan(0);
            expect(split2Tax).toBeGreaterThan(0);
            // The 10% split's tax must exceed the 5% split's tax for the same $5 amount
            expect(split2Tax).toBeGreaterThan(split1Tax);
        });
    });

    /**
     * Tax on a distance expense is only reclaimable on part of the mileage amount - the rate's "Tax reclaimable on"
     * value, stored as `taxClaimablePercentage`. Every split path has to apply it, or a split's tax comes out above
     * the parent expense's. A 25% rate on $10.00 gives $2.00 on the whole amount and exactly $1.00 on half of it.
     */
    describe('distance tax is computed on the reclaimable part of the amount', () => {
        const RATE_ID = 'rate_1';
        const TAX_CODE = 'idDefault';
        const TAX_VALUE = '25%';

        // The rate's tax is still live and still 25%, so the split inherits it rather than being resolved fresh.
        const distancePolicy = (taxClaimablePercentage: number): Policy =>
            createMock<Policy>({
                id: 'policy1',
                tax: {trackingEnabled: true},
                taxRates: {
                    name: 'Tax',
                    defaultExternalID: TAX_CODE,
                    foreignTaxDefault: TAX_CODE,
                    defaultValue: TAX_VALUE,
                    taxes: {[TAX_CODE]: {name: 'Tax Rate 1', value: TAX_VALUE}},
                },
                customUnits: {
                    distance: {
                        customUnitID: 'distance',
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, taxEnabled: true},
                        rates: {
                            [RATE_ID]: {
                                customUnitRateID: RATE_ID,
                                name: 'Custom rate',
                                rate: 100,
                                enabled: true,
                                currency: CURRENCY,
                                attributes: {taxRateExternalID: TAX_CODE, taxClaimablePercentage},
                            },
                        },
                    },
                },
            });

        const distanceTransaction = (amount: number) =>
            createMock<Transaction>({
                transactionID: ORIGINAL_TRANSACTION_ID,
                reportID: REPORT_ID,
                amount,
                currency: CURRENCY,
                taxCode: TAX_CODE,
                taxValue: TAX_VALUE,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: RATE_ID, quantity: 20}},
            });

        const distanceSplit = (transactionID: string, amount: number, quantity: number): SplitExpense => ({
            transactionID,
            amount,
            created: '2024-01-01',
            isManuallyEdited: false,
            taxValue: TAX_VALUE,
            customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: RATE_ID, quantity},
        });

        const readSplits = async () => {
            const draftTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            return draftTransaction?.comment?.splitExpenses ?? [];
        };

        it.each([
            ['fully reclaimable', 1, 200],
            ['half reclaimable', 0.5, 100],
        ])('scales each split tax by the rate when distributing evenly (%s)', async (_label, taxClaimablePercentage, expectedTaxAmount) => {
            // Given a $20 distance expense on a 25% tax rate, split into two uneven $5/$15 halves
            const draft = createMockDraftTransaction([distanceSplit('split1', 500, 5), distanceSplit('split2', 1500, 15)], 2000);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, draft);
            await waitForBatchedUpdates();

            // When the user makes the splits even, so each one is $10
            evenlyDistributeSplitExpenseAmounts(draft, distanceTransaction(2000), distancePolicy(taxClaimablePercentage), false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Then each split's tax is 25% of the reclaimable part of its $10, not of the whole $10
            const splitExpenses = await readSplits();
            expect(splitExpenses.map((split) => split.taxAmount)).toEqual([expectedTaxAmount, expectedTaxAmount]);
        });

        it('scales the edited split tax by the rate when its amount is typed in', async () => {
            // Given a $20 distance expense on a 25% tax rate whose rate is half reclaimable, split in two
            const draft = createMockDraftTransaction([distanceSplit('split1', 1500, 15), distanceSplit('split2', 500, 5)], 2000);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, draft);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`, distanceTransaction(2000));
            await waitForBatchedUpdates();

            // When the user types $10 into the first split
            updateSplitExpenseAmountField(
                draft,
                await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${draft?.comment?.originalTransactionID}`),
                'split1',
                1000,
                distancePolicy(0.5),
                false,
                undefined,
                getCurrencySymbolLocal,
                getCurrencyDecimalsLocal,
            );
            await waitForBatchedUpdates();

            // Then its tax is 25% of half the $10, and the untouched split keeps its own tax
            const splitExpenses = await readSplits();
            expect(splitExpenses.find((split) => split.transactionID === 'split1')?.taxAmount).toBe(100);
            expect(splitExpenses.find((split) => split.transactionID === 'split2')?.amount).toBe(500);
        });

        it('uses the distance original transaction it is given, even when that transaction is not stored in Onyx', async () => {
            // Given a $20 distance expense split in two, whose original transaction only the caller has
            const draft = createMockDraftTransaction([distanceSplit('split1', 1500, 15), distanceSplit('split2', 500, 5)], 2000);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, draft);
            await waitForBatchedUpdates();

            // When the user types $10 into the first split
            updateSplitExpenseAmountField(draft, distanceTransaction(2000), 'split1', 1000, distancePolicy(0.5), false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();

            // Then the edit is treated as a distance split: its tax follows the rate and the other split is not evened out
            const splitExpenses = await readSplits();
            expect(splitExpenses.find((split) => split.transactionID === 'split1')?.taxAmount).toBe(100);
            expect(splitExpenses.find((split) => split.transactionID === 'split2')?.amount).toBe(500);
        });

        it('scales each split tax by the rate when splitting over a date range', async () => {
            // Given a $20 distance expense on a 25% tax rate whose rate is half reclaimable
            const transaction = distanceTransaction(2000);
            const draft = createMockDraftTransaction([], 2000);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, draft);
            await waitForBatchedUpdates();

            // When the user splits it across two days, so each day gets $10
            resetSplitExpensesByDateRange({
                transaction,
                draftTransaction: draft,
                transactionReport: undefined,
                startDate: '2024-01-01',
                endDate: '2024-01-02',
                policy: distancePolicy(0.5),
                isSelfDMSplit: false,
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            await waitForBatchedUpdates();

            // Then each day's tax is 25% of half its $10, so the two together match the parent's tax rather than doubling it
            const splitExpenses = await readSplits();
            expect(splitExpenses).toHaveLength(2);
            expect(splitExpenses.map((split) => split.taxAmount)).toEqual([100, 100]);
        });
    });
});
