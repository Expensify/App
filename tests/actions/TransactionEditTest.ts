import OnyxUpdateManager from '@libs/actions/OnyxUpdateManager';
import {
    createBackupTransaction,
    removeDraftTransactionsByIDs,
    restoreOriginalTransactionFromBackup,
    restoreOriginalTransactionFromBackupWithImageCleanup,
} from '@libs/actions/TransactionEdit';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import * as SequentialQueue from '@src/libs/Network/SequentialQueue';
import ONYXKEYS from '@src/ONYXKEYS';
import {validTransactionDraftIDsSelector, validTransactionDraftsSelector} from '@src/selectors/TransactionDraft';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

OnyxUpdateManager();
describe('actions/TransactionEdit', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        initOnyxDerivedValues();
        await waitForBatchedUpdates();
    });

    beforeEach(async () => {
        global.fetch = TestHelper.getGlobalFetchMock();
        SequentialQueue.resetQueue();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    describe('Transaction backup', () => {
        it.each(['cancel', 'image cleanup', 'recovery'])('preserves settled move state during %s', async (restorePath) => {
            // Given a distance editor backup captured while a report move was pending
            const transaction = {...createRandomTransaction(17), reportID: 'B', pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}};
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
            const backupKey = `${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transaction.transactionID}` as const;
            await Onyx.set(transactionKey, transaction);
            createBackupTransaction(transaction, false);
            await waitForBatchedUpdates();

            // When the move settles and the user cancels unsaved edits, or recovers the editor after a refresh
            await Onyx.merge(transactionKey, {pendingFields: {reportID: null}, amount: 999});
            await waitForBatchedUpdates();
            const currentTransaction = await getOnyxValue(transactionKey);
            if (restorePath === 'recovery') {
                createBackupTransaction(transaction, false, false, () => currentTransaction);
            } else if (restorePath === 'image cleanup') {
                await restoreOriginalTransactionFromBackupWithImageCleanup(transaction.transactionID, false);
            } else {
                restoreOriginalTransactionFromBackup(transaction.transactionID, false, () => currentTransaction);
            }
            await waitForBatchedUpdates();

            // Then only editable data rolls back, and no stale pending key survives Onyx.set
            const restored = await getOnyxValue(transactionKey);
            expect(restored?.reportID).toBe('B');
            expect(Object.keys(restored?.pendingFields ?? {})).not.toContain('reportID');
            expect(restored?.amount).toBe(transaction.amount);
            if (restorePath !== 'recovery') {
                expect(await getOnyxValue(backupKey)).toBeUndefined();
            }
        });

        it('preserves a newer queued report move without keeping unsaved distance edits', async () => {
            // Given an editor backup from before another move was queued
            const transaction = {...createRandomTransaction(17), reportID: 'B', pendingFields: {}};
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
            await Onyx.set(transactionKey, transaction);
            createBackupTransaction(transaction, false);
            await waitForBatchedUpdates();
            await Onyx.merge(transactionKey, {reportID: 'C', pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}, amount: 999});
            await waitForBatchedUpdates();
            const currentTransaction = await getOnyxValue(transactionKey);

            // When cancelling the editor
            restoreOriginalTransactionFromBackup(transaction.transactionID, false, () => currentTransaction);
            await waitForBatchedUpdates();

            // Then the live report and pending marker stay together while the editable amount is restored
            const restored = await getOnyxValue(transactionKey);
            expect(restored?.reportID).toBe('C');
            expect(restored?.pendingFields?.reportID).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(restored?.amount).toBe(transaction.amount);
        });

        describe('createBackupTransaction', () => {
            const transactionOriginal = createRandomTransaction(1);

            it('should create a backup transaction when none exists', async () => {
                const transaction = {...transactionOriginal, amount: 100};
                const isDraft = false;

                createBackupTransaction(transaction, isDraft);

                await waitForBatchedUpdates();

                const backup = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transaction.transactionID}`);

                expect(backup).toEqual(transaction);
            });

            it('should restore the transaction from backup if one exists', async () => {
                const transaction = {...transactionOriginal, amount: 100};
                const transactionBackup = {...transactionOriginal, amount: 200};
                const isDraft = true;

                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transaction.transactionID}`, transactionBackup);
                await waitForBatchedUpdates();

                createBackupTransaction(transaction, isDraft);
                await waitForBatchedUpdates();

                const transactionDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`);

                expect(transactionDraft).not.toBeUndefined();
                expect(transactionDraft?.amount).toBe(transactionBackup.amount);
            });

            it('should handle null transaction gracefully', async () => {
                createBackupTransaction(undefined, false);
                await waitForBatchedUpdates();

                const backups = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}`);

                // Onyx resolves a registered collection with no members to the frozen `{}` once init has run.
                expect(backups).toEqual({});
            });
        });

        describe('restoreOriginalTransactionFromBackup', () => {
            const transactionOriginal = createRandomTransaction(1);

            it('should restore the original transaction from backup', async () => {
                const transactionBackup = {...transactionOriginal, amount: 200};
                const isDraft = false;

                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionOriginal.transactionID}`, transactionBackup);
                await waitForBatchedUpdates();

                restoreOriginalTransactionFromBackup(transactionOriginal.transactionID, isDraft);
                await waitForBatchedUpdates();

                const restoredTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionOriginal.transactionID}`);
                const backupTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionOriginal.transactionID}`);

                expect(restoredTransaction).not.toBeUndefined();
                expect(restoredTransaction?.amount).toBe(transactionBackup.amount);
                expect(backupTransaction).toBeUndefined();
            });

            it('should restore the draft transaction from backup', async () => {
                const transactionBackup = {...transactionOriginal, amount: 300};
                const isDraft = true;

                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionOriginal.transactionID}`, transactionBackup);
                await waitForBatchedUpdates();

                restoreOriginalTransactionFromBackup(transactionOriginal.transactionID, isDraft);
                await waitForBatchedUpdates();

                const restoredDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionOriginal.transactionID}`);
                const backupTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionOriginal.transactionID}`);

                expect(restoredDraftTransaction).not.toBeUndefined();
                expect(restoredDraftTransaction?.amount).toBe(transactionBackup.amount);
                expect(backupTransaction).toBeUndefined();
            });

            it('should handle missing backup gracefully', async () => {
                const isDraft = false;

                restoreOriginalTransactionFromBackup(transactionOriginal.transactionID, isDraft);
                await waitForBatchedUpdates();

                const restoredTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionOriginal.transactionID}`);

                expect(restoredTransaction).toBeUndefined();
            });

            it('should handle null transactionID gracefully', async () => {
                restoreOriginalTransactionFromBackup(undefined, false);
                await waitForBatchedUpdates();

                const transactions = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}`);

                // Onyx resolves a registered collection with no members to the frozen `{}` once init has run.
                expect(transactions).toEqual({});
            });
        });

        describe('restoreOriginalTransactionFromBackupWithImageCleanup', () => {
            const transactionOriginal = createRandomTransaction(1);

            it('should restore the transaction from backup and remove the backup', async () => {
                const transactionBackup = {...transactionOriginal, amount: 200};
                const isDraft = false;

                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionOriginal.transactionID}`, {...transactionOriginal, amount: 100});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionOriginal.transactionID}`, transactionBackup);
                await waitForBatchedUpdates();

                await restoreOriginalTransactionFromBackupWithImageCleanup(transactionOriginal.transactionID, isDraft);
                await waitForBatchedUpdates();

                const restoredTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionOriginal.transactionID}`);
                const backupTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionOriginal.transactionID}`);

                expect(restoredTransaction).not.toBeNull();
                expect(restoredTransaction?.amount).toBe(transactionBackup.amount);
                expect(backupTransaction).toBeUndefined();
            });

            // Regression guard for the duplicate edit-from-confirmation backup effect: the first restore
            // removes the backup, so a second restore reads a missing backup and nulls the transaction.
            // This is why the cleanup must run exactly once (see IOURequestStepDistanceOdometer)
            it('should null the transaction on a second restore after the backup is gone', async () => {
                const transactionBackup = {...transactionOriginal, amount: 200};
                const isDraft = false;

                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionOriginal.transactionID}`, {...transactionOriginal, amount: 100});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionOriginal.transactionID}`, transactionBackup);
                await waitForBatchedUpdates();

                // First restore: transaction is restored from backup, backup is removed
                await restoreOriginalTransactionFromBackupWithImageCleanup(transactionOriginal.transactionID, isDraft);
                await waitForBatchedUpdates();

                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionOriginal.transactionID}`)).not.toBeNull();
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionOriginal.transactionID}`)).toBeUndefined();

                // Second restore: backup is gone, so the transaction is wiped
                await restoreOriginalTransactionFromBackupWithImageCleanup(transactionOriginal.transactionID, isDraft);
                await waitForBatchedUpdates();

                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionOriginal.transactionID}`)).toBeUndefined();
            });
        });
    });

    describe('removeDraftTransactionsByIDs', () => {
        it.each([false, true])('removes incomplete drafts selected by collection key with optimistic exclusion %s', async (shouldExcludeInitialTransaction) => {
            // Given a leftover draft containing only split shares and a new optimistic draft
            const partialDraftID = '123';
            const participantAccountID = 1;
            const partialDraftKey = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${partialDraftID}` as const;
            const optimisticDraftKey = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}` as const;
            const optimisticTransaction = {...createRandomTransaction(4), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            await Onyx.merge(partialDraftKey, {splitShares: {[participantAccountID]: {amount: 100}}});
            await Onyx.set(optimisticDraftKey, optimisticTransaction);
            await waitForBatchedUpdates();

            // When a new flow cleans up the IDs selected from the stored drafts
            const drafts = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT);
            const draftIDs = validTransactionDraftIDsSelector(drafts);
            expect(draftIDs).toEqual(expect.arrayContaining([partialDraftID, CONST.IOU.OPTIMISTIC_TRANSACTION_ID]));
            removeDraftTransactionsByIDs(draftIDs, shouldExcludeInitialTransaction);
            await waitForBatchedUpdates();

            // Then incomplete drafts are removed without changing the optimistic draft exclusion
            expect(await getOnyxValue(partialDraftKey)).toBeUndefined();
            expect(await getOnyxValue(optimisticDraftKey)).toEqual(shouldExcludeInitialTransaction ? optimisticTransaction : undefined);
        });

        it('removes incomplete drafts selected by the keys of the drafts map', async () => {
            // Given a leftover draft containing only split shares, so it has no transactionID
            const partialDraftID = '123';
            const participantAccountID = 1;
            const partialDraftKey = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${partialDraftID}` as const;
            await Onyx.merge(partialDraftKey, {splitShares: {[participantAccountID]: {amount: 100}}});
            await waitForBatchedUpdates();

            // When a flow that reads the drafts map, such as More > Add expense on a report, cleans up the IDs it is keyed by
            const drafts = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT);
            const draftIDs = Object.keys(validTransactionDraftsSelector(drafts));
            expect(draftIDs).toEqual([partialDraftID]);
            removeDraftTransactionsByIDs(draftIDs);
            await waitForBatchedUpdates();

            // Then the leftover draft is removed
            expect(await getOnyxValue(partialDraftKey)).toBeUndefined();
        });

        it('should remove draft transactions for the given IDs', async () => {
            const transaction1 = createRandomTransaction(1);
            const transaction2 = createRandomTransaction(2);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`, transaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction2.transactionID}`, transaction2);
            await waitForBatchedUpdates();

            removeDraftTransactionsByIDs([transaction1.transactionID, transaction2.transactionID]);
            await waitForBatchedUpdates();

            const draft1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`);
            const draft2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction2.transactionID}`);

            expect(draft1).toBeUndefined();
            expect(draft2).toBeUndefined();
        });

        it('should only remove specified draft transactions and leave others intact', async () => {
            const transaction1 = createRandomTransaction(1);
            const transaction2 = createRandomTransaction(2);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`, transaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction2.transactionID}`, transaction2);
            await waitForBatchedUpdates();

            removeDraftTransactionsByIDs([transaction1.transactionID]);
            await waitForBatchedUpdates();

            const draft1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`);
            const draft2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction2.transactionID}`);

            expect(draft1).toBeUndefined();
            expect(draft2).toBeDefined();
        });

        it('should do nothing when given an empty array', async () => {
            const transaction1 = createRandomTransaction(1);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`, transaction1);
            await waitForBatchedUpdates();

            removeDraftTransactionsByIDs([]);
            await waitForBatchedUpdates();

            const draft1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`);
            expect(draft1).toBeDefined();
        });

        it('should do nothing when given undefined', async () => {
            const transaction1 = createRandomTransaction(1);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`, transaction1);
            await waitForBatchedUpdates();

            removeDraftTransactionsByIDs(undefined);
            await waitForBatchedUpdates();

            const draft1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`);
            expect(draft1).toBeDefined();
        });

        it('should exclude the initial optimistic transaction when shouldExcludeInitialTransaction is true', async () => {
            const transaction1 = createRandomTransaction(3);
            const optimisticTransaction = {
                ...createRandomTransaction(4),
                transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`, transaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, optimisticTransaction);
            await waitForBatchedUpdates();

            removeDraftTransactionsByIDs([transaction1.transactionID, CONST.IOU.OPTIMISTIC_TRANSACTION_ID], true);
            await waitForBatchedUpdates();

            const draft1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`);
            const optimisticDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);

            expect(draft1).toBeUndefined();
            expect(optimisticDraft).toBeDefined();
        });

        it('should remove all transactions including optimistic when shouldExcludeInitialTransaction is false', async () => {
            const transaction1 = createRandomTransaction(3);
            const optimisticTransaction = {
                ...createRandomTransaction(4),
                transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`, transaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, optimisticTransaction);
            await waitForBatchedUpdates();

            removeDraftTransactionsByIDs([transaction1.transactionID, CONST.IOU.OPTIMISTIC_TRANSACTION_ID], false);
            await waitForBatchedUpdates();

            const draft1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction1.transactionID}`);
            const optimisticDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);

            expect(draft1).toBeUndefined();
            expect(optimisticDraft).toBeUndefined();
        });
    });
});
