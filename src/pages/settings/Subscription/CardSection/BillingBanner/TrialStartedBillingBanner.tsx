import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';

import {calculateRemainingFreeTrialDays, doesUserHavePaymentCardAdded} from '@libs/SubscriptionUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import BillingBanner from './BillingBanner';

function TrialStartedBillingBanner() {
    const {translate} = useLocalize();
    const [userBillingFundID] = useOnyx(ONYXKEYS.NVP_BILLING_FUND_ID);
    const daysLeft = useOnyxState((state) => calculateRemainingFreeTrialDays(state[ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL], state[ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]));
    const illustrations = useMemoizedLazyIllustrations(['TreasureChest']);
    const subtitle = !doesUserHavePaymentCardAdded(userBillingFundID) ? translate('subscription.billingBanner.trialStarted.subtitle') : '';
    return (
        <BillingBanner
            title={translate('subscription.billingBanner.trialStarted.title', {count: daysLeft})}
            subtitle={subtitle}
            icon={illustrations.TreasureChest}
        />
    );
}

export default TrialStartedBillingBanner;
