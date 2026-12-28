/**
 * Saves a violation fixer card on Next or a swipe right, then checks whether the save left the expense with a violation
 * it didn't have before, which keeps the card open. A saved expense that still needs review counts as skipped.
 */
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';

import {getReviewableViolations, hasReviewableViolations} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';
import type {ViolationFixerCardData} from './useViolationFixerCardData';

import useSaveViolationFixerDraft, {hasDraftChanges} from './useSaveViolationFixerDraft';

/** Violations only the server sets, which a local save can't add, so they never keep a card open */
const SERVER_ONLY_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.MODIFIED_AMOUNT, CONST.VIOLATIONS.MODIFIED_DATE, CONST.VIOLATIONS.RTER, CONST.VIOLATIONS.DUPLICATED_TRANSACTION]);

type SaveAndAdvanceViolationFixerCardParams = {
    transactionID: string;
    data: ViolationFixerCardData;
    draft: ViolationFixerDraft;

    /** Empties the card's draft after a save that keeps the card open */
    resetDraft: () => void;

    /** Moves past a card whose expense no longer needs review */
    onSaved: () => void;

    /** Moves past a card whose expense still needs review, so it counts as skipped */
    onSkipped: () => void;
};

function useSaveAndAdvanceViolationFixerCard({transactionID, data, draft, resetDraft, onSaved, onSkipped}: SaveAndAdvanceViolationFixerCardParams) {
    // The card that started leaving, so a second Next or Ignore can't save it again or skip the card after it. The hook stays
    // mounted from card to card, so the next card isn't leaving until it starts to.
    const leavingTransactionIDRef = useRef<string | undefined>(undefined);
    const recheckTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
    const saveDraft = useSaveViolationFixerDraft({transaction: data.transaction, expenseReport: data.expenseReport});
    // The expense's violations were fixed elsewhere (the receipt or duplicate flow, the full expense or another device), or
    // the expense was deleted, so Next moves on, saving only what the draft still holds.
    const isResolved = data.fixes.length === 0;
    const hasChanges = hasDraftChanges(draft, data.transaction);
    const canSave = isResolved || hasChanges;

    // Closing the fixer mid-save drops the recheck, so it can't advance a queue that is gone.
    useEffect(() => () => clearTimeout(recheckTimerRef.current), []);

    // Whether the card's expense still counts on Home's "Review X expenses". A deleted expense doesn't.
    const needsReview = async () => {
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
        const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
        const [expenseTransaction, expenseViolations, session] = await Onyx.multiGet([transactionKey, violationsKey, ONYXKEYS.SESSION]);
        if (!expenseTransaction) {
            return false;
        }
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseTransaction.reportID}` as const;
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
        const expenseReport = await Onyx.get(reportKey);
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(expenseReport?.policyID)}` as const;
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
        const expensePolicy = await Onyx.get(policyKey);
        return hasReviewableViolations(expenseTransaction, expenseViolations, expenseReport, expensePolicy, session);
    };

    const startLeaving = () => {
        if (leavingTransactionIDRef.current === transactionID) {
            return false;
        }
        leavingTransactionIDRef.current = transactionID;
        return true;
    };

    const stayOnCard = () => {
        leavingTransactionIDRef.current = undefined;
    };

    // Resolves to whether the card left the stack.
    const saveAndAdvance = async () => {
        if (!startLeaving()) {
            return true;
        }
        // A card whose violations were fixed elsewhere only saves the edits its draft holds.
        if (!isResolved || hasChanges) {
            try {
                const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;
                // Compared against the stored list, since the card's list leaves out violations the submitter can't fix or doesn't
                // see, so those don't count as new when they are still there after the save.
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
                    stayOnCard();
                    return false;
                }
            } catch (error) {
                // The card springs back so the user can retry or ignore it.
                Log.warn('[ViolationFixer] Saving a card failed', {
                    error: String(error),
                });
                stayOnCard();
                return false;
            }
        }
        try {
            if (await needsReview()) {
                onSkipped();
            } else {
                onSaved();
            }
            return true;
        } catch (error) {
            // The save already went out, so the card leaves as skipped rather than coming back to send it again.
            Log.warn('[ViolationFixer] Checking a saved card failed', {
                error: String(error),
            });
            onSkipped();
            return true;
        }
    };

    const ignoreAndAdvance = () => {
        if (!startLeaving()) {
            return;
        }
        // A card whose violations are already gone doesn't stay in the to-dos, so it counts as done however it leaves.
        if (isResolved) {
            onSaved();
            return;
        }
        onSkipped();
    };

    return {saveAndAdvance, ignoreAndAdvance, isResolved, canSave};
}

export default useSaveAndAdvanceViolationFixerCard;
