import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasServerReachedTrialStart from '@hooks/useHasServerReachedTrialStart';
import useHasTeam2025Pricing from '@hooks/useHasTeam2025Pricing';
import useOnyx from '@hooks/useOnyx';
import useSubscriptionPlan from '@hooks/useSubscriptionPlan';

import type {DiscountInfo} from '@libs/SubscriptionUtils';
import {calculateRemainingFreeTrialDays, doesUserHavePaymentCardAdded, getEarlyDiscountInfo, isUserOnFreeTrial, shouldShowDiscountBanner} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {createOwnedPaidPoliciesCountsSelector} from '@src/selectors/Policy';

import {useEffect, useState} from 'react';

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
    const {accountID} = useCurrentUserPersonalDetails();
    const [ownedPaidPoliciesCounts] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createOwnedPaidPoliciesCountsSelector(accountID)});
    const hasOwnedPaidPolicy = !!ownedPaidPoliciesCounts?.active;
    const hasServerReachedTrialStart = useHasServerReachedTrialStart();

    const onFreeTrial = isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, hasServerReachedTrialStart);
    const hasPaymentCard = doesUserHavePaymentCardAdded(userBillingFundID);
    const showDiscount = shouldShowDiscountBanner(
        hasOwnedPaidPolicy,
        hasTeam2025Pricing,
        subscriptionPlan,
        firstDayFreeTrial,
        lastDayFreeTrial,
        userBillingFundID,
        hasServerReachedTrialStart,
    );
    const daysLeft = calculateRemainingFreeTrialDays(firstDayFreeTrial, lastDayFreeTrial);

    const [discountInfo, setDiscountInfo] = useState<DiscountInfo | null>(() => (showDiscount ? getEarlyDiscountInfo(firstDayFreeTrial) : null));

    useEffect(() => {
        if (!showDiscount) {
            return;
        }

        const intervalID = setInterval(() => {
            setDiscountInfo(getEarlyDiscountInfo(firstDayFreeTrial));
        }, CONST.MILLISECONDS_PER_SECOND);

        return () => {
            clearInterval(intervalID);
            setDiscountInfo(null);
        };
    }, [firstDayFreeTrial, showDiscount]);

    if (!onFreeTrial || hasPaymentCard || !hasOwnedPaidPolicy) {
        return {shouldShowFreeTrialSection: false, discountType: null, daysLeft: 0, discountInfo: null};
    }

    return {shouldShowFreeTrialSection: true, discountType: getDiscountType(showDiscount, discountInfo), daysLeft, discountInfo};
}

export default useFreeTrial;
export type {DiscountType, FreeTrialState};
