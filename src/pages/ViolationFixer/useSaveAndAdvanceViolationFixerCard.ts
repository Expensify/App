/**
 * Saves a violation fixer card on Next or a swipe right, then checks whether the save left the expense with a violation
 * it didn't have before, which keeps the card open. Once the card leaves, the other expenses of its duplicate that the
 * save settled leave the stack with it.
 */
import Log from '@libs/Log';

import {getReviewableViolations, hasReviewableViolations} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';
import type {ViolationFixerCardData} from './useViolationFixerCardData';

import {VIOLATION_FIX_TYPE} from './getViolationFixes';
import useSaveViolationFixerDraft, {hasDraftChanges} from './useSaveViolationFixerDraft';

/** Violations only the server sets, which a local save can't add, so they never keep a card open */
const SERVER_ONLY_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.MODIFIED_AMOUNT, CONST.VIOLATIONS.MODIFIED_DATE, CONST.VIOLATIONS.RTER, CONST.VIOLATIONS.DUPLICATED_TRANSACTION]);

type SaveAndAdvanceViolationFixerCardParams = {
    transactionID: string;
    data: ViolationFixerCardData;
    draft: ViolationFixerDraft;

    /** Empties the card's draft after a save that keeps the card open */
    resetDraft: () => void;

    /** Moves past the card once it is saved, dropping the given expenses from the cards still to come */
    onSaved: (settledTransactionIDs: string[]) => void;
};

function useSaveAndAdvanceViolationFixerCard({transactionID, data, draft, resetDraft, onSaved}: SaveAndAdvanceViolationFixerCardParams) {
    const [isSaving, setIsSaving] = useState(false);
    const recheckTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
    const duplicateTransactionIDs = data.fixes.find((fix) => fix.type === VIOLATION_FIX_TYPE.DUPLICATE)?.duplicateTransactionIDs ?? [];
    // Kept after the duplicate is resolved, which takes it off the card's fixes, so its other expenses can leave the stack too.
    const [cardDuplicateTransactionIDs, setCardDuplicateTransactionIDs] = useState(duplicateTransactionIDs);
    if (duplicateTransactionIDs.length > 0 && duplicateTransactionIDs.join() !== cardDuplicateTransactionIDs.join()) {
        setCardDuplicateTransactionIDs(duplicateTransactionIDs);
    }
    const saveDraft = useSaveViolationFixerDraft({
        transaction: data.transaction,
        expenseReport: data.expenseReport,
        transactionThreadReport: data.transactionThreadReport,
        duplicateTransactionIDs,
        ensureTransactionThreadReportID: data.ensureThread,
    });
    // The expense's violations were fixed elsewhere (the receipt or duplicate flow, or the full expense), so Next only moves on.
    const isResolved = !!data.transaction && data.fixes.length === 0;
    const canSave = isResolved || hasDraftChanges(draft, data.transaction);

    // Closing the fixer mid-save drops the recheck, so it can't advance a queue that is gone.
    useEffect(() => () => clearTimeout(recheckTimerRef.current), []);

    // The other expenses of this card's duplicate leave the stack with it once nothing on them needs review: a merge
    // deletes them, and "Keep all" clears their duplicate violation too.
    const getSettledDuplicateTransactionIDs = async () => {
        const session = await Onyx.get(ONYXKEYS.SESSION);
        const settledTransactionIDs = await Promise.all(
            cardDuplicateTransactionIDs.map(async (duplicateTransactionID) => {
                const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${duplicateTransactionID}` as const;
                const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateTransactionID}` as const;
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
                const [duplicateTransaction, duplicateViolations] = await Onyx.multiGet([transactionKey, violationsKey]);
                if (!duplicateTransaction) {
                    return duplicateTransactionID;
                }
                const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${duplicateTransaction.reportID}` as const;
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
                const duplicateReport = await Onyx.get(reportKey);
                const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${duplicateReport?.policyID}` as const;
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
                const duplicatePolicy = await Onyx.get(policyKey);
                return hasReviewableViolations(duplicateTransaction, duplicateViolations, duplicateReport, duplicatePolicy, session) ? undefined : duplicateTransactionID;
            }),
        );
        return settledTransactionIDs.filter((transactionIDToDrop) => transactionIDToDrop !== undefined);
    };

    // Resolves to whether the card left the stack.
    const saveAndAdvance = async () => {
        // A card whose violations were fixed elsewhere has nothing to save.
        if (!isResolved) {
            setIsSaving(true);
            try {
                const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;
                // Compared against the stored list rather than the card's, which leaves out violations the submitter can't fix
                // or doesn't see, so those don't count as new when they are still there after the save.
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
                const previousViolations = await Onyx.get(violationsKey);
                const previousNames = new Set((previousViolations ?? []).map((violation) => violation.name));
                await saveDraft(draft);
                // The save writes its optimistic violations in a later tick, so give it time to land before reading them.
                await new Promise<void>((resolve) => {
                    recheckTimerRef.current = setTimeout(resolve, CONST.VIOLATION_FIXER.RECHECK_DELAY_MS);
                });
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
                const violations = await Onyx.get(violationsKey);
                const addedViolations = (violations ?? []).filter((violation) => !previousNames.has(violation.name));
                const hasNewViolation = getReviewableViolations(addedViolations, data.expenseReport).some(
                    (violation) => violation.type === CONST.VIOLATION_TYPES.VIOLATION && !SERVER_ONLY_VIOLATIONS.has(violation.name),
                );
                if (hasNewViolation) {
                    // The save sent everything in the draft, so the card starts over rather than sending it again on the next Next.
                    resetDraft();
                    return false;
                }
            } catch (error) {
                // The card springs back so the user can retry or ignore it.
                Log.warn('[ViolationFixer] Saving a card failed', {
                    error: String(error),
                });
                return false;
            } finally {
                setIsSaving(false);
            }
        }
        onSaved(await getSettledDuplicateTransactionIDs());
        return true;
    };

    return {saveAndAdvance, isSaving, isResolved, canSave};
}

export default useSaveAndAdvanceViolationFixerCard;
