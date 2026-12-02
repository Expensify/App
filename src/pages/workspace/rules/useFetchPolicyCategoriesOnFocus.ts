/**
 * Loads the workspace categories when the screen gets focus or the app reconnects. A rule that Concierge generates
 * keeps a category only when the workspace categories contain it. Therefore the categories must load before the answer
 * arrives.
 */
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import {openPolicyCategoriesPage} from '@libs/actions/Policy/Category';

import ONYXKEYS from '@src/ONYXKEYS';

import {useFocusEffect} from '@react-navigation/native';

function useFetchPolicyCategoriesOnFocus(policyID: string) {
    const [areCategoriesEnabled = false] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: (policy) => !!policy?.areCategoriesEnabled});
    const [hasPolicyCategories = false] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {selector: (policyCategories) => !!policyCategories});

    const fetchPolicyCategories = () => {
        if (!areCategoriesEnabled || hasPolicyCategories) {
            return;
        }
        openPolicyCategoriesPage(policyID);
    };

    useNetwork({onReconnect: fetchPolicyCategories});

    useFocusEffect(() => {
        fetchPolicyCategories();
    });
}

export default useFetchPolicyCategoriesOnFocus;
