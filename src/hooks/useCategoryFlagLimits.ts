/** Reads the mirrored category limits on screens that can open without visiting Rules. */
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyCategory} from '@src/types/onyx';

import {createCategoryFlagLimitsSelector, getCategoryFlagLimitsForPolicy} from '@selectors/Rule';

import useOnyx from './useOnyx';
import useRulesPrefetch from './useRulesPrefetch';

function useCategoryFlagLimits(policyID: string) {
    const fetchStatus = useRulesPrefetch(policyID);
    const [categoryFlagLimits] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: createCategoryFlagLimitsSelector(policyID)});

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
