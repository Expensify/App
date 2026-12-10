/** Reprices distance expenses for flows that change their workspace, without using rates from unrelated policies. */
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {Policy, Rule, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import type {CommuterExclusionCustomUnitUpdate} from './DistanceRequestUtils';

import DistanceRequestUtils from './DistanceRequestUtils';
import {toLocaleDigit} from './LocaleDigitUtils';
import {translateLocal} from './Localize';
import {roundToTwoDecimalPlaces} from './NumberUtils';
import {isTaxTrackingEnabled} from './PolicyUtils/tax';
import {
    getAmount,
    getCurrency,
    getDistanceInMeters,
    getDistanceRateTaxUpdates,
    getMerchant,
    hasAppliedCommuterExclusion,
    isDistanceRequest,
    isFetchingWaypointsFromServer,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
} from './TransactionUtils';

type DistancePolicyChangeParams = {
    transaction: Transaction;
    policy: Policy;
    sourcePolicy: OnyxEntry<Policy>;
    policies: OnyxCollection<Policy>;
    rules: OnyxCollection<Rule>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    isExpenseReport: boolean;
};

/** The result for an expense the policy change leaves as it is. */
function getUnchangedResult(transaction: Transaction) {
    const commuterExclusionUpdate: CommuterExclusionCustomUnitUpdate = {};
    return {updatedTransaction: transaction, isFallback: false, isRepriced: false, repricedTransaction: undefined, commuterExclusionUpdate};
}

function getDistanceTransactionForPolicyChange({transaction, policy, sourcePolicy, policies, rules, getCurrencyDecimals, getCurrencySymbol, isExpenseReport}: DistancePolicyChangeParams) {
    if (!isDistanceRequest(transaction)) {
        return getUnchangedResult(transaction);
    }
    const currentRateID = transaction.comment?.customUnit?.customUnitRateID;
    // A P2P expense saved without a unit is priced in the default unit of the currency it was created in, which the app doesn't know.
    // Repricing it here would read the distance in the wrong unit, so the expense waits for the server's response.
    if (currentRateID === CONST.CUSTOM_UNITS.FAKE_P2P_ID && !transaction.comment?.customUnit?.distanceUnit) {
        return getUnchangedResult(transaction);
    }
    const currentRate =
        currentRateID && currentRateID !== CONST.CUSTOM_UNITS.FAKE_P2P_ID
            ? DistanceRequestUtils.getRateByCustomUnitRateIDAcrossPolicies({customUnitRateID: currentRateID, policy: sourcePolicy, policies})
            : undefined;
    const selection = DistanceRequestUtils.getRateForPolicyChange({transaction, policy, currentRate});
    const selectedRate = selection?.rate;
    if (!selectedRate?.customUnitRateID) {
        return getUnchangedResult(transaction);
    }
    const isRateChanged = selectedRate.customUnitRateID !== currentRateID;
    const updatedTransaction: Transaction = {
        ...transaction,
        comment: {...transaction.comment, customUnit: {...transaction.comment?.customUnit, customUnitRateID: selectedRate.customUnitRateID, defaultP2PRate: undefined}},
    };
    // Legacy expenses without a stored unit must not have their quantity converted from an assumed unit.
    const existingDistanceUnit = transaction.comment?.customUnit?.distanceUnit;
    const newDistanceUnit = DistanceRequestUtils.getUpdatedDistanceUnit({transaction: updatedTransaction, policy});
    if (isRateChanged && updatedTransaction.comment?.customUnit) {
        updatedTransaction.comment.customUnit.distanceUnit = newDistanceUnit;
        if (existingDistanceUnit && newDistanceUnit !== existingDistanceUnit && !isOdometerDistanceRequest(transaction)) {
            const conversionFactor = existingDistanceUnit === CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES ? CONST.CUSTOM_UNITS.MILES_TO_KILOMETERS : CONST.CUSTOM_UNITS.KILOMETERS_TO_MILES;
            updatedTransaction.comment.customUnit.quantity = roundToTwoDecimalPlaces((transaction.comment?.customUnit?.quantity ?? 0) * conversionFactor);

            // A home and office destination keeps the saved exclusion, so its distances move to the new unit too
            const {commuterExclusion, reimbursableDistance} = updatedTransaction.comment.customUnit;
            if (typeof commuterExclusion === 'number') {
                updatedTransaction.comment.customUnit.commuterExclusion = roundToTwoDecimalPlaces(commuterExclusion * conversionFactor);
            }
            if (typeof reimbursableDistance === 'number') {
                updatedTransaction.comment.customUnit.reimbursableDistance = roundToTwoDecimalPlaces(reimbursableDistance * conversionFactor);
            }
        }
    }

    // The destination's commuter exclusion replaces the one the expense has. Only the server can match a trip against
    // the owner's home and office, so a policy that excludes commutes that way keeps the saved exclusion until it responds.
    const isHomeAndOfficeDestination = policy.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE;
    const commuterExclusionUpdate: CommuterExclusionCustomUnitUpdate = isHomeAndOfficeDestination
        ? {}
        : DistanceRequestUtils.getCommuterExclusionCustomUnitUpdate(updatedTransaction.comment?.customUnit, undefined, policy, transaction.iouRequestType);
    const previousCustomUnit = transaction.comment?.customUnit;
    const mergedCustomUnit = {...updatedTransaction.comment?.customUnit, ...commuterExclusionUpdate};
    // Onyx needs null to remove a cleared field, but the transaction built here leaves it out
    const updatedCustomUnit = {
        ...mergedCustomUnit,
        commuterExclusion: mergedCustomUnit.commuterExclusion ?? undefined,
        reimbursableDistance: mergedCustomUnit.reimbursableDistance ?? undefined,
        commuterExclusionType: mergedCustomUnit.commuterExclusionType ?? undefined,
        commuterExclusionMethod: mergedCustomUnit.commuterExclusionMethod ?? undefined,
    };
    const isCommuterExclusionChanged =
        updatedCustomUnit.commuterExclusion !== previousCustomUnit?.commuterExclusion ||
        updatedCustomUnit.reimbursableDistance !== previousCustomUnit?.reimbursableDistance ||
        updatedCustomUnit.commuterExclusionType !== previousCustomUnit?.commuterExclusionType ||
        updatedCustomUnit.commuterExclusionMethod !== previousCustomUnit?.commuterExclusionMethod;
    if (!isRateChanged && !isCommuterExclusionChanged) {
        return getUnchangedResult(transaction);
    }
    updatedTransaction.comment = {...updatedTransaction.comment, customUnit: updatedCustomUnit};
    const reimbursableDistance = updatedTransaction.comment?.customUnit?.reimbursableDistance;

    // An expense whose fallback rate has the same value as its current rate keeps its price, even outside the rate's date range.
    const isFallback = !selection?.isEquivalentRate;
    // A matching rate keeps the price unless the exclusion changes the distance the expense reimburses
    const isRepriced = isFallback || reimbursableDistance !== previousCustomUnit?.reimbursableDistance;
    if (isRepriced) {
        // A new price that rounds to zero keeps the current rate, and the price isn't known until the waypoints have a distance.
        if (isFetchingWaypointsFromServer(transaction)) {
            return getUnchangedResult(transaction);
        }
        const {unit, rate} = selectedRate;
        // A commuter exclusion takes its distance out of what the expense reimburses
        const distanceInMeters =
            typeof reimbursableDistance === 'number' ? DistanceRequestUtils.convertToDistanceInMeters(reimbursableDistance, unit) : getDistanceInMeters(updatedTransaction, unit);
        const calculatedAmount = DistanceRequestUtils.getDistanceRequestAmount(distanceInMeters, unit, rate ?? 0);
        // The expense stays on its rate when the new price rounds to zero, unless a commuter exclusion covers the whole distance.
        if (!calculatedAmount && !hasAppliedCommuterExclusion(updatedTransaction)) {
            return getUnchangedResult(transaction);
        }
        // Expense reports store amounts with the opposite sign, and a repriced credit stays a credit.
        const isCredit = isExpenseReport && getAmount(transaction, true) < 0;
        const shouldStoreNegative = isExpenseReport && !isCredit;
        const updatedAmount = shouldStoreNegative ? -calculatedAmount : calculatedAmount;
        const updatedCurrency = selectedRate.currency ?? CONST.CURRENCY.USD;
        const updatedMerchant = DistanceRequestUtils.getDistanceMerchant(
            true,
            distanceInMeters,
            unit,
            rate,
            updatedCurrency,
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- Action utilities lack React locale context.
            translateLocal,
            (digit) => toLocaleDigit(IntlStore.getCurrentLocale(), digit),
            getCurrencySymbol,
            // The merchant stays blank for a zero distance unless the zero is real, like a manual distance or a commuter exclusion that covers the whole trip
            isManualDistanceRequest(transaction) || typeof reimbursableDistance === 'number',
        );
        updatedTransaction.amount = updatedAmount;
        updatedTransaction.modifiedAmount = updatedAmount;
        updatedTransaction.modifiedCurrency = updatedCurrency;
        updatedTransaction.modifiedMerchant = updatedMerchant;
        if (isTaxTrackingEnabled(true, policy, true)) {
            const {taxCode, taxValue, taxAmount} = getDistanceRateTaxUpdates(policy, updatedTransaction, selectedRate.customUnitRateID, rules, getCurrencyDecimals);
            updatedTransaction.taxCode = taxCode;
            updatedTransaction.taxValue = taxValue;
            updatedTransaction.taxAmount = shouldStoreNegative ? -taxAmount : taxAmount;
        }
    }
    // A repriced expense with unchanged effective values gets a report message but no expense message.
    const repricedTransaction =
        isRepriced &&
        (getAmount(updatedTransaction, true) !== getAmount(transaction, true) ||
            getMerchant(updatedTransaction) !== getMerchant(transaction) ||
            getCurrency(updatedTransaction) !== getCurrency(transaction))
            ? updatedTransaction
            : undefined;
    return {updatedTransaction, isFallback, isRepriced, repricedTransaction, commuterExclusionUpdate};
}

export default getDistanceTransactionForPolicyChange;
