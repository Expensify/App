import type {Policy} from '@src/types/onyx';
import type {SageAccountingBusiness} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

/** Businesses the workspace can sync with. Sage only lets active businesses sync, so the backend marks the others ineligible. */
function getEligibleSageAccountingBusinesses(policy: OnyxEntry<Policy>): SageAccountingBusiness[] {
    return (policy?.connections?.sageAccounting?.data?.businesses ?? []).filter((business) => business.isEligible !== false);
}

export default getEligibleSageAccountingBusinesses;
