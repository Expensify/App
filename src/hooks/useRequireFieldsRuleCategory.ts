import {getRequireFieldRuleCategories} from '@libs/RequireFieldRuleUtils';
import {isRequireFieldRule} from '@libs/RuleUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

/**
 * The category a field requirement rule applies to.
 *
 * Rules are identified by their ruleID, while the write path still goes through the per-category commands, so the
 * editor needs the category the rule names. A rule matching several categories resolves to the first, since the
 * editor can only hold one.
 */
function useRequireFieldsRuleCategory(ruleID: string | undefined): string | undefined {
    const [rule] = useOnyx(`${ONYXKEYS.COLLECTION.RULE}${ruleID}`);

    if (!ruleID || !isRequireFieldRule(rule)) {
        return undefined;
    }

    return getRequireFieldRuleCategories(rule).at(0);
}

export default useRequireFieldsRuleCategory;
