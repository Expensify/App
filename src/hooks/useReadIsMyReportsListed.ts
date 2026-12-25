import {isSubmitterAndApprover} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * Returns a function that reads whether the Reports section still lists My reports for the user. The role check scans every
 * workspace and its members, so the always mounted native tab bar reads it at a press rather than on every policy update.
 */
function useReadIsMyReportsListed() {
    return async () => {
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the tab bar never renders inside a Search scope, so no snapshot redirect applies here
        const [policies, session, hasFreshSearchPageData] = await Onyx.multiGet([ONYXKEYS.COLLECTION.POLICY, ONYXKEYS.SESSION, ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA]);
        // Policies from the cache or OpenApp can lack their members and wrongly show no dual role, and opening all reports then
        // would replace the remembered My reports for good, so the role counts as lost only once OpenSearchPage has returned.
        return !hasFreshSearchPageData || isSubmitterAndApprover(policies, session?.email);
    };
}

export default useReadIsMyReportsListed;
