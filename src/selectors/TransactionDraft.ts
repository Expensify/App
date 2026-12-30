import ONYXKEYS from '@src/ONYXKEYS';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

const validTransactionDraftsSelector = (drafts: OnyxCollection<Transaction>): Record<string, Transaction> =>
    Object.entries(drafts ?? {}).reduce<Record<string, Transaction>>((acc, [key, draft]) => {
        if (draft) {
            // A draft that was only ever merged into has no transactionID, so the ID comes from its key, or starting a new flow would never clear it.
            acc[key.slice(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT.length)] = draft;
        }
        return acc;
    }, {});

const validTransactionDraftIDsSelector = (drafts: OnyxCollection<Transaction>): string[] => Object.keys(validTransactionDraftsSelector(drafts));

/** Picks the receipt of one draft expense. */
const transactionDraftReceiptSelector = (draft: OnyxEntry<Transaction>) => draft?.receipt;

/** Counts the draft expenses that carry a receipt, e.g. the photos of a rapid fire session. */
const transactionDraftReceiptCountSelector = (drafts: OnyxCollection<Transaction>): number => Object.values(drafts ?? {}).filter((draft) => !!draft?.receipt?.source).length;

/** The draft fields the Scan step renders from. A captured receipt changes none of them. */
type ScanStepDraft = Pick<Transaction, 'iouRequestType' | 'amount' | 'isFromGlobalCreate'>;

/**
 * Picks the draft fields the Scan step renders from. The Scan page stays mounted under the confirmation page, and the receipt
 * is written to the draft in the same update that opens the confirmation, so subscribing to the whole draft would re-render
 * the hidden Scan page while the confirmation mounts.
 */
const scanStepDraftSelector = (draft: OnyxEntry<Transaction>): ScanStepDraft | undefined => {
    if (!draft) {
        return undefined;
    }
    return {
        iouRequestType: draft.iouRequestType,
        amount: draft.amount,
        isFromGlobalCreate: draft.isFromGlobalCreate,
    };
};

/** The draft fields the create expense page renders from and resets the draft with when the tab changes. */
type IOURequestStartDraft = Pick<Transaction, 'transactionID' | 'reportID' | 'iouRequestType' | 'isFromGlobalCreate' | 'isFromFloatingActionButton' | 'comment'>;

/**
 * Picks the draft fields the create expense page needs. It leaves out the receipt and the participants, which a scan writes in
 * the same update that opens the confirmation page on top of this one.
 */
const iouRequestStartDraftSelector = (draft: OnyxEntry<Transaction>): IOURequestStartDraft | undefined => {
    if (!draft) {
        return undefined;
    }
    return {
        transactionID: draft.transactionID,
        reportID: draft.reportID,
        iouRequestType: draft.iouRequestType,
        isFromGlobalCreate: draft.isFromGlobalCreate,
        isFromFloatingActionButton: draft.isFromFloatingActionButton,
        comment: draft.comment,
    };
};

/** The draft fields the navigation after a capture reads. */
type NavigateGlobalCreateDraft = Pick<Transaction, 'isFromGlobalCreate' | 'participants' | 'reportID'>;

const navigateGlobalCreateDraftSelector = (draft: OnyxEntry<Transaction>): NavigateGlobalCreateDraft | undefined => {
    if (!draft) {
        return undefined;
    }
    return {
        isFromGlobalCreate: draft.isFromGlobalCreate,
        participants: draft.participants,
        reportID: draft.reportID,
    };
};

export {
    validTransactionDraftsSelector,
    validTransactionDraftIDsSelector,
    transactionDraftReceiptCountSelector,
    transactionDraftReceiptSelector,
    scanStepDraftSelector,
    iouRequestStartDraftSelector,
    navigateGlobalCreateDraftSelector,
};
export type {ScanStepDraft, IOURequestStartDraft};
