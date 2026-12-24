/**
 * Saves a violation fixer card on Next or a swipe right, then checks whether the save left the expense with a violation
 * it didn't have before, which keeps the card open. A saved expense that still needs review, such as one over a limit
 * that only got a reason, counts as skipped. Once the card leaves, saved or ignored, the other expenses of its duplicate
 * that are settled leave the stack with it.
 */
import useLocalize from '@hooks/useLocalize';

import {getInlineDescriptionErrorMessage} from '@libs/isValidMoneyRequestDescription';
import Log from '@libs/Log';

import {getReviewableViolations, hasReviewableViolations} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';
import type {ViolationFixerCardData} from './useViolationFixerCardData';

import {VIOLATION_FIX_TYPE} from './getViolationFixes';
import useSaveViolationFixerDraft, {getDraftDescription, hasDraftChanges, isDraftAmountValid} from './useSaveViolationFixerDraft';

/** Violations only the server sets, which a local save can't add, so they never keep a card open */
const SERVER_ONLY_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.MODIFIED_AMOUNT, CONST.VIOLATIONS.MODIFIED_DATE, CONST.VIOLATIONS.RTER, CONST.VIOLATIONS.DUPLICATED_TRANSACTION]);

type SaveAndAdvanceViolationFixerCardParams = {
    transactionID: string;
    data: ViolationFixerCardData;
    draft: ViolationFixerDraft;

    /** Empties the card's draft after a save that keeps the card open */
    resetDraft: () => void;

    /**
     * Moves past a card whose expense no longer needs review. The settled expenses leave the cards still to come, and the
     * passed over ones still to come move behind the next card.
     */
    onSaved: (settledTransactionIDs: string[], passedOverTransactionIDs: string[]) => void;

    /**
     * Moves past a card whose expense still needs review, so it counts as skipped. The settled expenses leave the cards still
     * to come, and the passed over ones still to come move behind the next card.
     */
    onSkipped: (settledTransactionIDs: string[], passedOverTransactionIDs: string[]) => void;
};

function useSaveAndAdvanceViolationFixerCard({transactionID, data, draft, resetDraft, onSaved, onSkipped}: SaveAndAdvanceViolationFixerCardParams) {
    const {translate} = useLocalize();
    // The card that started leaving, so a second Next or Ignore can't save it again or skip the card after it. The hook stays
    // mounted from card to card, so the next card isn't leaving until it starts to.
    const leavingTransactionIDRef = useRef<string | undefined>(undefined);
    const recheckTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
    const duplicateTransactionIDs = data.fixes.find((fix) => fix.type === VIOLATION_FIX_TYPE.DUPLICATE)?.duplicateTransactionIDs ?? [];
    // Kept after the duplicate is resolved, which takes it off the card's fixes, so its other expenses can leave the stack too.
    // They belong to the card they were kept for, so the next card starts from its own.
    const [cardDuplicates, setCardDuplicates] = useState({transactionID, duplicateTransactionIDs});
    const cardDuplicateTransactionIDs = cardDuplicates.transactionID === transactionID ? cardDuplicates.duplicateTransactionIDs : duplicateTransactionIDs;
    if (duplicateTransactionIDs.length > 0 && (cardDuplicates.transactionID !== transactionID || duplicateTransactionIDs.join() !== cardDuplicates.duplicateTransactionIDs.join())) {
        setCardDuplicates({transactionID, duplicateTransactionIDs});
    }
    // "Keep all" settles the duplicate's other expenses with this card, so the stack leaves them out of the card behind it.
    const passedOverTransactionIDs = draft.shouldKeepAllDuplicates ? cardDuplicateTransactionIDs : [];
    const saveDraft = useSaveViolationFixerDraft({
        transaction: data.transaction,
        expenseReport: data.expenseReport,
        transactionThreadReport: data.transactionThreadReport,
        iouAction: data.iouAction,
        duplicateTransactionIDs,
        ensureTransactionThreadReportID: data.ensureThread,
    });
    // The expense's violations were fixed elsewhere (the receipt or duplicate flow, the full expense or another device), or
    // the expense was deleted, so Next moves on, saving only what the draft still holds.
    const isResolved = data.fixes.length === 0;
    const hasChanges = hasDraftChanges(draft, data.transaction);
    // A description or amount the expense's own fields wouldn't save keeps the card until it is fixed. The field shows why.
    const draftDescription = getDraftDescription(draft);
    const hasDescriptionError = !!draftDescription && !!getInlineDescriptionErrorMessage(translate, draftDescription);
    const hasAmountError = !isDraftAmountValid(draft, data.expenseReport);
    const canSave = (isResolved || hasChanges) && !hasDescriptionError && !hasAmountError;

    // Closing the fixer mid-save drops the recheck, so it can't advance a queue that is gone.
    useEffect(() => () => clearTimeout(recheckTimerRef.current), []);

    // Whether an expense still counts on Home's "Review X expenses". A deleted expense doesn't.
    const needsReview = async (expenseTransactionID: string) => {
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${expenseTransactionID}` as const;
        const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${expenseTransactionID}` as const;
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
        const [expenseTransaction, expenseViolations, session] = await Onyx.multiGet([transactionKey, violationsKey, ONYXKEYS.SESSION]);
        if (!expenseTransaction) {
            return false;
        }
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseTransaction.reportID}` as const;
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
        const expenseReport = await Onyx.get(reportKey);
        // All policies, since a distance rate from another workspace is checked against the one that has it.
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
        const policies = await Onyx.get(ONYXKEYS.COLLECTION.POLICY);
        const expensePolicy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${expenseReport?.policyID}`];
        return hasReviewableViolations(expenseTransaction, expenseViolations, expenseReport, expensePolicy, session, policies);
    };

    // The other expenses of this card's duplicate leave the stack with it once nothing on them needs review: a merge
    // deletes them, and "Keep all" clears their duplicate violation too. A merge can leave this card with other
    // violations, so a skipped card drops them as well.
    const getSettledDuplicateTransactionIDs = async () => {
        const duplicatesNeedingReview = await Promise.all(cardDuplicateTransactionIDs.map(needsReview));
        return cardDuplicateTransactionIDs.filter((duplicateTransactionID, index) => !duplicatesNeedingReview.at(index));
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
                // Compared against the stored list, since the card's leaves out violations the submitter can't fix or doesn't
                // see, so those don't count as new when they are still there after the save. The card's own count too: it
                // checks the distance rate itself, and the save stores the rate violation it finds.
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
                const previousViolations = await Onyx.get(violationsKey);
                const previousNames = new Set([...(previousViolations ?? []), ...data.fixes.flatMap((fix) => fix.violations)].map((violation) => violation.name));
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
            const [settledTransactionIDs, isStillFlagged] = await Promise.all([getSettledDuplicateTransactionIDs(), needsReview(transactionID)]);
            if (isStillFlagged) {
                onSkipped(settledTransactionIDs, passedOverTransactionIDs);
            } else {
                onSaved(settledTransactionIDs, passedOverTransactionIDs);
            }
            return true;
        } catch (error) {
            // The save already went out, so the card leaves as skipped rather than coming back to send it again.
            Log.warn('[ViolationFixer] Checking a saved card failed', {
                error: String(error),
            });
            onSkipped([], passedOverTransactionIDs);
            return true;
        }
    };

    const ignoreAndAdvance = async () => {
        if (!startLeaving()) {
            return;
        }
        const settledTransactionIDs = await getSettledDuplicateTransactionIDs();
        // A card whose violations are already gone doesn't stay in the to-dos, so it counts as done however it leaves.
        if (isResolved) {
            onSaved(settledTransactionIDs, passedOverTransactionIDs);
            return;
        }
        onSkipped(settledTransactionIDs, passedOverTransactionIDs);
    };

    return {saveAndAdvance, ignoreAndAdvance, isResolved, canSave, passedOverTransactionIDs};
}

export default useSaveAndAdvanceViolationFixerCard;
