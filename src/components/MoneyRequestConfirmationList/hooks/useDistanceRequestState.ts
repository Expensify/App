import useOnyx from '@hooks/useOnyx';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePrevious from '@hooks/usePrevious';

import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getDistanceInMeters, hasRoute as hasRouteUtil} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

const mileageRateSelector = (policy: OnyxEntry<OnyxTypes.Policy>) => DistanceRequestUtils.getDefaultMileageRate(policy);
const policyDraftSelector = (draft: OnyxEntry<OnyxTypes.Policy>): OnyxEntry<Pick<OnyxTypes.Policy, 'customUnits'>> => draft && {customUnits: draft.customUnits};

type UseDistanceRequestStateParams = {
    /** Transaction being confirmed */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** Policy the IOU belongs to */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Policy ID, used to subscribe to the right policy / policy-draft Onyx keys */
    policyID: string | undefined;

    /** Destination policy when moving an expense off a track-expense */
    policyForMovingExpenses: OnyxEntry<OnyxTypes.Policy>;

    /** Whether we're moving a transaction off a track-expense flow */
    isMovingTransactionFromTrackExpense: boolean;

    /** Whether the transaction is a distance request */
    isDistanceRequest: boolean;

    /** Whether the expense sits on a workspace chat, which is what makes a workspace's commuter exclusions apply */
    isPolicyExpenseChat: boolean;

    /** Current IOU amount, used to decide whether to seed the calculated amount */
    iouAmount: number;

    /** Currency the IOU is being created in, used as a fallback when the rate has none */
    iouCurrencyCode: string;
};

/**
 * Resolves the distance-request state for the Money Request confirmation flow.
 *
 * Subscribes (via narrow Onyx selectors) to the policy / policy-draft custom units to
 * derive the default mileage rate, computes the distance, calculated amount, and
 * active currency, and reports whether the route is still pending. Returns
 * `shouldCalculateDistanceAmount`, which becomes true on first mount with a zero
 * `iouAmount` so consumers can persist the calculated amount once.
 */
function useDistanceRequestState({
    transaction,
    policy,
    policyID,
    policyForMovingExpenses,
    isMovingTransactionFromTrackExpense,
    isDistanceRequest,
    isPolicyExpenseChat,
    iouAmount,
    iouCurrencyCode,
}: UseDistanceRequestStateParams) {
    const [policyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`, {
        selector: policyDraftSelector,
    });
    const [defaultMileageRateDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`, {
        selector: mileageRateSelector,
    });
    const [defaultMileageRateReal] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        selector: mileageRateSelector,
    });

    const defaultMileageRate = defaultMileageRateDraft ?? defaultMileageRateReal;
    const defaultRate = defaultMileageRate?.customUnitRateID;

    const personalPolicy = usePersonalPolicy();

    const mileageRate = DistanceRequestUtils.getRate({
        transaction,
        policy,
        ...(isMovingTransactionFromTrackExpense && {policyForMovingExpenses}),
        isMovingTransactionFromTrackExpense,
        policyDraft,
        personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
    });
    const distanceRate = mileageRate.rate;
    const distanceUnit = mileageRate.unit;
    const calculateFromTransactionData = isMovingTransactionFromTrackExpense && distanceRate === undefined;
    const customUnit = transaction?.comment?.customUnit;
    const unit = calculateFromTransactionData ? customUnit?.distanceUnit : distanceUnit;
    const backCalculationQuantity = customUnit?.quantity;
    const rate = calculateFromTransactionData && !!backCalculationQuantity ? Math.abs(iouAmount) / backCalculationQuantity : distanceRate;
    const currency = calculateFromTransactionData ? iouCurrencyCode : (mileageRate.currency ?? CONST.CURRENCY.USD);
    const prevRate = usePrevious(rate);
    const prevUnit = usePrevious(unit);
    const prevCurrency = usePrevious(currency);

    const distance = getDistanceInMeters(transaction, unit);
    const prevDistance = usePrevious(distance);
    const amountUnit = unit ?? CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES;
    const commuterExclusionData = DistanceRequestUtils.getCommuterExclusionDisplayData(customUnit, amountUnit);
    const reimbursableDistance = commuterExclusionData?.reimbursableDistance;
    const prevReimbursableDistance = usePrevious(reimbursableDistance);
    const reimbursableDistanceInMeters = commuterExclusionData
        ? DistanceRequestUtils.convertToDistanceInMeters(commuterExclusionData.reimbursableDistance, commuterExclusionData.distanceUnit)
        : distance;
    const shouldCalculateDistanceAmount =
        isDistanceRequest &&
        (iouAmount === 0 || prevRate !== rate || prevDistance !== distance || prevCurrency !== currency || prevUnit !== unit || prevReimbursableDistance !== reimbursableDistance);

    const hasRoute = hasRouteUtil(transaction, isDistanceRequest);

    // How much of a trip the home and office method excludes is decided server-side and arrives on the route
    // response, so a route held without the matching preview has a distance and an amount that are about to
    // change. Report those as pending rather than showing figures the commute has not come off yet.
    const isCommuterExclusionPreviewPending =
        isPolicyExpenseChat &&
        policy?.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE &&
        DistanceRequestUtils.isCommuterExclusionApplicableToRequestType(transaction?.iouRequestType) &&
        hasRoute &&
        !transaction?.errorFields?.route &&
        !DistanceRequestUtils.hasCommuterExclusionPreviewForPolicy(transaction, policy);

    const isDistanceRequestWithPendingRoute = isDistanceRequest && (!hasRoute || rate === undefined || isCommuterExclusionPreviewPending) && !isMovingTransactionFromTrackExpense;

    const distanceRequestAmount = DistanceRequestUtils.getDistanceRequestAmount(reimbursableDistanceInMeters, amountUnit, rate ?? 0);

    return {
        policyDraft,
        defaultMileageRate,
        defaultRate,
        mileageRate,
        distanceRate,
        distanceUnit,
        calculateFromTransactionData,
        unit,
        rate,
        currency,
        prevRate,
        prevUnit,
        prevCurrency,
        distance,
        prevDistance,
        shouldCalculateDistanceAmount,
        hasRoute,
        isDistanceRequestWithPendingRoute,
        distanceRequestAmount,
    };
}

export default useDistanceRequestState;
