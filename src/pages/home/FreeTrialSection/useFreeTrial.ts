import useHasOwnedPaidPolicy from '@hooks/useHasOwnedPaidPolicy';
import useHasTeam2025Pricing from '@hooks/useHasTeam2025Pricing';
import useOnyx from '@hooks/useOnyx';
import usePolling from '@hooks/usePolling';
import useServerTime from '@hooks/useServerTime';
import useSubscriptionPlan from '@hooks/useSubscriptionPlan';

import type {DiscountInfo} from '@libs/SubscriptionUtils';
import {calculateRemainingFreeTrialDays, doesUserHavePaymentCardAdded, getEarlyDiscountInfo, isUserOnFreeTrial, shouldShowDiscountBanner} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

const DISCOUNT_TYPE = {
    HALF_OFF: 50,
    QUARTER_OFF: 25,
} as const;

type DiscountType = (typeof DISCOUNT_TYPE)[keyof typeof DISCOUNT_TYPE] | null;

function getDiscountType(showDiscount: boolean, discountInfo: DiscountInfo | null): DiscountType {
    if (!showDiscount || !discountInfo) {
        return null;
    }
    return discountInfo.discountType === DISCOUNT_TYPE.HALF_OFF ? DISCOUNT_TYPE.HALF_OFF : DISCOUNT_TYPE.QUARTER_OFF;
}

type FreeTrialState = {
    shouldShowFreeTrialSection: boolean;
    discountType: DiscountType;
    daysLeft: number;
    discountInfo: DiscountInfo | null;
};

function useFreeTrial(): FreeTrialState {
    const [firstDayFreeTrial] = useOnyx(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL);
    const [lastDayFreeTrial] = useOnyx(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL);
    const [userBillingFundID] = useOnyx(ONYXKEYS.NVP_BILLING_FUND_ID);
    const hasTeam2025Pricing = useHasTeam2025Pricing();
    const subscriptionPlan = useSubscriptionPlan();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();
    const startTime = firstDayFreeTrial ? new Date(`${firstDayFreeTrial}Z`).getTime() : NaN;
    const endTime = lastDayFreeTrial ? new Date(`${lastDayFreeTrial}Z`).getTime() : NaN;
    // Trial eligibility excludes the exact start timestamp, so refresh one millisecond after it.
    const {currentTime, refreshTime} = useServerTime(startTime + 1, endTime, CONST.DATE.SECONDS_PER_DAY * CONST.MILLISECONDS_PER_SECOND);

    const onFreeTrial = isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, currentTime);
    const hasPaymentCard = doesUserHavePaymentCardAdded(userBillingFundID);
    const showDiscount = shouldShowDiscountBanner(hasOwnedPaidPolicy, hasTeam2025Pricing, subscriptionPlan, firstDayFreeTrial, lastDayFreeTrial, userBillingFundID, currentTime);
    const daysLeft = calculateRemainingFreeTrialDays(lastDayFreeTrial, currentTime);
    const discountInfo = showDiscount ? getEarlyDiscountInfo(firstDayFreeTrial, currentTime) : null;
    usePolling(refreshTime, CONST.MILLISECONDS_PER_SECOND, showDiscount);

    if (!onFreeTrial || hasPaymentCard || !hasOwnedPaidPolicy) {
        return {shouldShowFreeTrialSection: false, discountType: null, daysLeft: 0, discountInfo: null};
    }

    return {shouldShowFreeTrialSection: true, discountType: getDiscountType(showDiscount, discountInfo), daysLeft, discountInfo};
}

export default useFreeTrial;
export type {DiscountType, FreeTrialState};
