/** Reads the mirrored category limits on screens that can open without visiting Rules. */
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyCategory} from '@src/types/onyx';

import {getCategoryFlagLimitsForPolicy} from '@selectors/Rule';

import useOnyx from './useOnyx';
import useRulesPrefetch from './useRulesPrefetch';

function useCategoryFlagLimits(policyID: string) {
    const fetchStatus = useRulesPrefetch(policyID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const categoryFlagLimits = getCategoryFlagLimitsForPolicy(rules, policyID);

    return {categoryFlagLimits, ...fetchStatus};
}

/** Category links only need the one cap, even when the category has a pending rename. */
function useFlagLimitsForCategory(policyID: string, category: PolicyCategory | undefined) {
    const fetchStatus = useRulesPrefetch(policyID);
    const [categoryFlagLimits] = useOnyx(ONYXKEYS.COLLECTION.RULE, {
        selector: (rules) => (category ? getCategoryFlagLimitsForPolicy(rules, policyID, category) : undefined),
    });

    return {categoryFlagLimits, ...fetchStatus};
}

export {useFlagLimitsForCategory};
export default useCategoryFlagLimits;
