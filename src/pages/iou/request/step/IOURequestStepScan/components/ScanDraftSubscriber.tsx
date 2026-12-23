import useOnyx from '@hooks/useOnyx';
import useOptimisticDraftTransactions from '@hooks/useOptimisticDraftTransactions';

import type {ScanTransactionKey} from '@pages/iou/request/step/IOURequestStepScan/utils/getScanStepTransactionKey';
import useScanFileReadabilityCheck from '@pages/iou/request/step/IOURequestStepScan/utils/useScanFileReadabilityCheck';

import ONYXKEYS from '@src/ONYXKEYS';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';
import type Transaction from '@src/types/onyx/Transaction';

import type {RefObject} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import {useLayoutEffect} from 'react';

import {useMultiScanActions} from './MultiScanContext';

/*
 * Keeps the expense drafts the Scan step needs when a receipt is captured, without re-rendering the camera when they change.
 *
 * The Scan step stays mounted under the confirmation page, and a capture writes the receipt to the draft in the same update
 * that opens the confirmation page. A camera component that subscribed to the drafts itself would re-render while the
 * confirmation page mounts. This component subscribes instead, renders nothing, and publishes the latest drafts through a ref
 * that the capture handlers read when they run, the same pattern NavigateGlobalCreateSubscriber uses.
 *
 * It also runs the file readability check once on mount: when a scanned file can no longer be read, it turns multi-scan off
 * and clears the scanned receipts.
 */

type ScanDraftSnapshot = {
    /** The expense the Scan step works on */
    transaction: OnyxEntry<Transaction>;

    /** The expenses of the current scan session: every draft during a multi-scan, otherwise just the expense above */
    transactions: Transaction[];

    /** IDs of all expense drafts, cleared before a new single scan */
    draftTransactionIDs: string[] | undefined;
};

type ScanDraftSubscriberProps = {
    /** Onyx key of the expense the Scan step works on */
    transactionKey: ScanTransactionKey;

    /** Receives the latest drafts after every change */
    snapshotRef: RefObject<ScanDraftSnapshot>;
};

const EMPTY_SCAN_DRAFT_SNAPSHOT: ScanDraftSnapshot = {transaction: undefined, transactions: [], draftTransactionIDs: undefined};

/** Publishes the latest expense drafts of the Scan step through a ref, so the camera doesn't re-render when they change. */
function ScanDraftSubscriber({transactionKey, snapshotRef}: ScanDraftSubscriberProps) {
    const [transaction] = useOnyx(transactionKey);
    const [draftTransactionIDs] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {selector: validTransactionDraftIDsSelector});
    const [transactions] = useOptimisticDraftTransactions(transaction);
    const {disableMultiScan} = useMultiScanActions();

    useScanFileReadabilityCheck(transactions, draftTransactionIDs ?? [], disableMultiScan);

    useLayoutEffect(() => {
        // A layout effect updates the ref at commit, so a capture right after a draft write reads the new drafts
        // eslint-disable-next-line no-param-reassign -- publishes the drafts through the ref so the camera does not re-render when they change
        snapshotRef.current = {transaction, transactions, draftTransactionIDs};
    });

    return null;
}

ScanDraftSubscriber.displayName = 'ScanDraftSubscriber';

export default ScanDraftSubscriber;
export {EMPTY_SCAN_DRAFT_SNAPSHOT};
export type {ScanDraftSnapshot};
