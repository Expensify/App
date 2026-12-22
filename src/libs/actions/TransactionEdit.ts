import revokeOdometerImageUri from '@libs/OdometerUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {Connection, OnyxEntry} from 'react-native-onyx';

import {format} from 'date-fns';
import Onyx from 'react-native-onyx';

import {generateTransactionID} from './Transaction';

let connection: Connection | undefined;

/** Restore editor-owned data without rolling back a move that settled or changed while editing. */
function getRestoredTransaction(backupTransaction: OnyxEntry<Transaction>, currentTransaction: OnyxEntry<Transaction>, isDraft: boolean): OnyxEntry<Transaction> {
    if (isDraft || !backupTransaction || !currentTransaction) {
        return backupTransaction;
    }

    const pendingFields = {...backupTransaction.pendingFields};
    delete pendingFields.reportID;
    if (currentTransaction.pendingFields?.reportID) {
        pendingFields.reportID = currentTransaction.pendingFields.reportID;
    }

    return {...backupTransaction, reportID: currentTransaction.reportID, pendingFields};
}

/**
 * Makes a backup copy of a transaction object that can be restored when the user cancels editing a transaction.
 */
function createBackupTransaction(transaction: OnyxEntry<Transaction>, isDraft: boolean, shouldAlwaysCreateFreshBackup = false) {
    if (!transaction) {
        return;
    }

    // In Strict Mode, the backup logic useEffect is triggered twice on mount. The restore logic is delayed because we need to connect to the onyx first,
    // so it's possible that the restore logic is executed after creating the backup for the 2nd time which will completely clear the backup.
    // To avoid that, we need to cancel the pending connection.
    connection?.unsubscribe();
    const newTransaction = {
        ...transaction,
    };

    // When shouldAlwaysCreateFreshBackup is true, skip reading the existing backup entirely and directly overwrite it.
    // This avoids a race condition where connectWithoutView would fall back to reading from AsyncStorage (which may still
    // contain a stale backup from a previous session even if the cache entry was dropped), restoring corrupted data.
    if (shouldAlwaysCreateFreshBackup) {
        Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transaction.transactionID}`, newTransaction);
        return;
    }

    // We need to read the old transaction backup first before writing a new one, otherwise we might overwrite an existing backup. It does not update impact UI rendering since this function is called on page mount.
    const conn = Onyx.connectWithoutView({
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transaction.transactionID}`,
        callback: (transactionBackup) => {
            conn.unsubscribe();
            // Treat a backup missing `transactionID` as corrupted (a partial route-fetch shape can
            // leak in via Pusher) and overwrite it instead of restoring from it.
            if (transactionBackup?.transactionID) {
                // If the transactionBackup exists it means we haven't properly restored original value on unmount
                // such as on page refresh, so we will just restore the transaction from the transactionBackup here.
                // Recovery runs on mount, so read current move state here rather than using the caller's snapshot.
                const currentConn = Onyx.connectWithoutView({
                    key: `${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    callback: (currentTransaction) => {
                        currentConn.unsubscribe();
                        Onyx.set(
                            `${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                            getRestoredTransaction(transactionBackup, currentTransaction, isDraft) ?? null,
                        );
                    },
                });
                return;
            }
            // Use set so that it will always fully overwrite any backup transaction that could have existed before
            Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transaction.transactionID}`, newTransaction);
        },
    });
}

/**
 * Removes a transaction from Onyx that was only used temporary in the edit flow
 */
function removeBackupTransaction(transactionID: string | undefined): Promise<void> {
    if (!transactionID) {
        return Promise.resolve();
    }

    return Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionID}`, null);
}

function restoreOriginalTransactionFromBackup(transactionID: string | undefined, isDraft: boolean) {
    if (!transactionID) {
        return;
    }

    // We need to use connectWithoutView as this action is called during unmount, and we need to read the latest value from Onyx before we can restore it. As it is called during unmount, it does not impact UI rendering.
    connection = Onyx.connectWithoutView({
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionID}`,
        callback: (backupTransaction) => {
            connection?.unsubscribe();

            // Cancellation runs on unmount; the live move may have settled since the backup was made.
            connection = Onyx.connectWithoutView({
                key: `${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                callback: (currentTransaction) => {
                    connection?.unsubscribe();
                    Onyx.set(
                        `${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                        getRestoredTransaction(backupTransaction, currentTransaction, isDraft) ?? null,
                    );
                    removeBackupTransaction(transactionID);
                },
            });
        },
    });
}

function removeDraftTransaction(transactionID: string | undefined) {
    if (!transactionID) {
        return;
    }

    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, null);
}

function removeDraftSplitTransaction(transactionID: string | undefined) {
    if (!transactionID) {
        return;
    }

    Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`, null);
}

function getRemoveDraftTransactionsByIDsData(transactionIDs: string[] | undefined, shouldExcludeInitialTransaction = false): Record<string, null> {
    if (!transactionIDs?.length) {
        return {};
    }

    return transactionIDs.reduce(
        (acc, transactionID) => {
            if (shouldExcludeInitialTransaction && transactionID === CONST.IOU.OPTIMISTIC_TRANSACTION_ID) {
                return acc;
            }
            acc[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`] = null;
            return acc;
        },
        {} as Record<string, null>,
    );
}

function removeDraftTransactionsByIDs(transactionIDs: string[] | undefined, shouldExcludeInitialTransaction = false) {
    if (!transactionIDs?.length) {
        return;
    }
    Onyx.multiSet(getRemoveDraftTransactionsByIDsData(transactionIDs, shouldExcludeInitialTransaction));
}

function replaceDefaultDraftTransaction(transaction: OnyxEntry<Transaction>) {
    if (!transaction) {
        return;
    }

    Onyx.update([
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`,
            value: {
                ...transaction,
                transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`,
            value: null,
        },
    ]);
}

function removeTransactionReceipt(transactionID: string | undefined) {
    if (!transactionID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {receipt: null});
}

type BuildOptimisticTransactionParams = {
    initialTransaction: Partial<Transaction>;
    reportID: string;
};

function buildOptimisticTransactionAndCreateDraft({initialTransaction, reportID}: BuildOptimisticTransactionParams): Pick<Transaction, 'transactionID'> {
    const newTransactionID = generateTransactionID();
    const {currency, iouRequestType, isFromGlobalCreate, isFromFloatingActionButton} = initialTransaction ?? {};
    const newTransaction = {
        amount: 0,
        created: format(new Date(), 'yyyy-MM-dd'),
        currency,
        iouRequestType,
        reportID,
        transactionID: newTransactionID,
        isFromGlobalCreate,
        isFromFloatingActionButton,
        merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
    };
    // Use set so that it will always fully overwrite any backup transaction that could have existed before.
    // The draft is not a full Transaction yet: currency and iouRequestType can be missing from the initial transaction.
    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${newTransactionID}`, newTransaction);
    return newTransaction;
}

function removeBackupTransactionWithImageCleanup(transactionID: string | undefined, isDraft: boolean) {
    if (!transactionID) {
        return;
    }
    const backupConn = Onyx.connectWithoutView({
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionID}`,
        callback: (backupTransaction) => {
            backupConn.unsubscribe();
            const currentConn = Onyx.connectWithoutView({
                key: `${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                callback: (currentTransaction) => {
                    currentConn.unsubscribe();
                    revokeOdometerImageUri(backupTransaction?.comment?.odometerStartImage, currentTransaction?.comment?.odometerStartImage);
                    revokeOdometerImageUri(backupTransaction?.comment?.odometerEndImage, currentTransaction?.comment?.odometerEndImage);
                    removeBackupTransaction(transactionID);
                },
            });
        },
    });
}

function restoreOriginalTransactionFromBackupWithImageCleanup(transactionID: string | undefined, isDraft: boolean): Promise<void> {
    if (!transactionID) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        connection = Onyx.connectWithoutView({
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${transactionID}`,
            callback: (backupTransaction) => {
                connection?.unsubscribe();
                const currentConn = Onyx.connectWithoutView({
                    key: `${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                    callback: (currentTransaction) => {
                        currentConn.unsubscribe();
                        revokeOdometerImageUri(currentTransaction?.comment?.odometerStartImage, backupTransaction?.comment?.odometerStartImage);
                        revokeOdometerImageUri(currentTransaction?.comment?.odometerEndImage, backupTransaction?.comment?.odometerEndImage);
                        Onyx.set(
                            `${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                            getRestoredTransaction(backupTransaction, currentTransaction, isDraft) ?? null,
                        )
                            .then(() => removeBackupTransaction(transactionID))
                            .then(() => resolve())
                            .catch((error) => reject(error));
                    },
                });
            },
        });
    });
}

export {
    createBackupTransaction,
    removeBackupTransaction,
    removeBackupTransactionWithImageCleanup,
    restoreOriginalTransactionFromBackup,
    restoreOriginalTransactionFromBackupWithImageCleanup,
    removeDraftTransaction,
    removeTransactionReceipt,
    getRemoveDraftTransactionsByIDsData,
    removeDraftTransactionsByIDs,
    removeDraftSplitTransaction,
    replaceDefaultDraftTransaction,
    buildOptimisticTransactionAndCreateDraft,
};
