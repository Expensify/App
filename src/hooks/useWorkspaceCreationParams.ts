import ONYXKEYS from '@src/ONYXKEYS';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import Onyx from 'react-native-onyx';

import useDelegateAccountID from './useDelegateAccountID';
import useHasActiveAdminPolicies from './useHasActiveAdminPolicies';
import useHasOwnedPaidPolicy from './useHasOwnedPaidPolicy';

/** Supplies workspace creation data on demand without subscribing buttons to onboarding or Concierge updates. */
function useWorkspaceCreationParams() {
    const delegateAccountID = useDelegateAccountID();
    const hasActiveAdminPolicies = useHasActiveAdminPolicies();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();

    return async () => {
        const [conciergeReportID, onboarding, onboardingPurposeSelected] = await Onyx.multiGet([ONYXKEYS.CONCIERGE_REPORT_ID, ONYXKEYS.NVP_ONBOARDING, ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]);
        const [conciergeChat] = await Onyx.multiGet([`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`]);
        return {conciergeChat, isSelfTourViewed: hasSeenTourSelector(onboarding), onboardingPurposeSelected, delegateAccountID, hasActiveAdminPolicies, hasOwnedPaidPolicy};
    };
}

export default useWorkspaceCreationParams;
