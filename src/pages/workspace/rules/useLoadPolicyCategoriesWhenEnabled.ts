/**
 * Loads all the workspace categories when the workspace uses categories. A rule that Concierge generates keeps a
 * category only when the workspace categories contain it. Therefore the categories must load before the answer arrives.
 */
import useLoadPolicyCategories from '@hooks/useLoadPolicyCategories';
import useOnyx from '@hooks/useOnyx';

import ONYXKEYS from '@src/ONYXKEYS';

function useLoadPolicyCategoriesWhenEnabled(policyID: string) {
    const [areCategoriesEnabled = false] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: (policy) => !!policy?.areCategoriesEnabled});
    useLoadPolicyCategories(areCategoriesEnabled ? policyID : undefined);
}

export default useLoadPolicyCategoriesWhenEnabled;
