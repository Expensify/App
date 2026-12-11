import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ONYXKEYS from '@src/ONYXKEYS';

import {hasSeenTourSelector} from '@selectors/Onboarding';

import useDelegateAccountID from './useDelegateAccountID';
import useHasActiveAdminPolicies from './useHasActiveAdminPolicies';
import useHasOwnedPaidPolicy from './useHasOwnedPaidPolicy';
import useOnyx from './useOnyx';

/** Shares subscribed workspace creation values across tracked-expense entry points. */
function useWorkspaceCreationParams() {
    const delegateAccountID = useDelegateAccountID();
    const hasActiveAdminPolicies = useHasActiveAdminPolicies();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();

    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(conciergeReportID)}`);
    const [isSelfTourViewed] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [onboardingPurposeSelected] = useOnyx(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED);
    return {conciergeChat, isSelfTourViewed, onboardingPurposeSelected, delegateAccountID, hasActiveAdminPolicies, hasOwnedPaidPolicy};
}

export default useWorkspaceCreationParams;
