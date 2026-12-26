/**
 * Saves the date of a saved expense, from wherever it is edited, and loads the backend's commuter exclusion preview a
 * new date can need when the calendar opens. Both the date page and the inline picker on the expense view go through
 * here, so an edit in either leaves the expense in the same state.
 */
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getDistanceRateCustomUnitRate} from '@libs/PolicyUtils';
import {isCurrentUserSubmitter, isExpenseReport} from '@libs/ReportUtils';
import {isDistanceRequest} from '@libs/TransactionUtils';

import {updateMoneyRequestDate} from '@userActions/IOU/UpdateMoneyRequest';
import {getCommuterExclusionPreview} from '@userActions/Transaction';

import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import type {DuplicateTransactionsAndViolations} from './useDuplicateTransactionsAndViolations';
import type {MoneyRequestUpdateParams} from './useMoneyRequestUpdateParams';

import useDistanceRateOriginalPolicy from './useDistanceRateOriginalPolicy';
import useNetwork from './useNetwork';
import usePersonalPolicy from './usePersonalPolicy';
import usePolicy from './usePolicy';
import usePolicyForMovingExpenses from './usePolicyForMovingExpenses';

type UseUpdateTransactionDateParams = {
    /** Saved expense being written to */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** What the write needs to recompute the expense's violations, read once by the caller */
    updateParams: MoneyRequestUpdateParams;

    /** The expense's duplicates, whose violations a new date can change, read once by the caller */
    duplicates: DuplicateTransactionsAndViolations;

    /** Whether the expense is tracked rather than reported, which takes its distance rates from the workspace for moving expenses */
    isTrackExpense: boolean;
};

type UseUpdateTransactionDateResult = {
    /** Saves `created`, a `yyyy-MM-dd` date, to the expense */
    updateDate: (created: string) => Promise<void>;

    /**
     * Reads how much of the expense's trip is its owner's commute when the calendar opens, so a new date that makes the
     * workspace exclude the commute takes it off right away. Pass it as the date picker's `onPickerVisibilityChange`.
     */
    loadCommuterExclusionPreviewWhenCalendarOpens: (isCalendarVisible: boolean) => void;
};

function useUpdateTransactionDate({transaction, updateParams: allUpdateParams, duplicates, isTrackExpense}: UseUpdateTransactionDateParams): UseUpdateTransactionDateResult {
    const transactionID = transaction?.transactionID;
    const {policy, violations, readSaveOnlyParams, ...updateParams} = allUpdateParams;
    const {isOffline} = useNetwork();
    const personalPolicy = usePersonalPolicy();
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();
    const policyForTrackExpense = usePolicy(isTrackExpense ? policyForMovingExpensesID : undefined);
    const effectivePolicy = isTrackExpense ? policyForTrackExpense : policy;
    const customUnitRateID = isDistanceRequest(transaction) ? transaction?.comment?.customUnit?.customUnitRateID : undefined;
    const shouldLookupDistancePolicy = !!customUnitRateID && !getDistanceRateCustomUnitRate(effectivePolicy, customUnitRateID);
    const distanceOriginalPolicy = useDistanceRateOriginalPolicy(customUnitRateID, shouldLookupDistancePolicy);

    const updateDate = async (created: string) => {
        if (!transactionID) {
            return;
        }
        const {policyTagList, ...saveOnlyParams} = await readSaveOnlyParams();
        updateMoneyRequestDate({
            ...updateParams,
            ...saveOnlyParams,
            transactionID,
            transaction,
            transactions: duplicates.duplicateTransactions,
            transactionViolations: duplicates.duplicateTransactionViolations,
            value: created,
            policy: effectivePolicy,
            policyForTrackExpense,
            policyTags: policyTagList,
            isOffline,
            distanceOriginalPolicy,
            personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
        });
    };

    const loadCommuterExclusionPreviewWhenCalendarOpens = (isCalendarVisible: boolean) => {
        const {parentReport, currentUserAccountIDParam} = updateParams;
        // The backend only reprices the commute of the owner's expenses on expense reports, since it measures the trip
        // from the owner's own home. Offline, a date that needs the preview waits for the backend instead.
        if (
            !isCalendarVisible ||
            !transactionID ||
            isOffline ||
            !isExpenseReport(parentReport) ||
            !isCurrentUserSubmitter(parentReport, currentUserAccountIDParam) ||
            !DistanceRequestUtils.shouldLoadCommuterExclusionPreviewForNewDate(transaction, effectivePolicy)
        ) {
            return;
        }
        getCommuterExclusionPreview(transactionID);
    };

    return {updateDate, loadCommuterExclusionPreviewWhenCalendarOpens};
}

export default useUpdateTransactionDate;
