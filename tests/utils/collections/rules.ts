import {toIndexMap} from '@libs/RuleUtils';

import CONST from '@src/CONST';
import type {Rule} from '@src/types/onyx';

function buildCategoryFlagRule(policyID: string, category: string): Rule {
    const {AND, EQUAL_TO, GREATER_THAN} = CONST.SEARCH.SYNTAX_OPERATORS;
    const {AMOUNT, CATEGORY} = CONST.SEARCH.SYNTAX_FILTER_KEYS;
    const {CREATE_TRANSACTION, UPDATE_TRANSACTION} = CONST.RULES.TRIGGERS;
    return {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: policyID,
        triggers: toIndexMap([CREATE_TRANSACTION, UPDATE_TRANSACTION]),
        filters: {
            left: {left: CATEGORY, operator: EQUAL_TO, right: category},
            operator: AND,
            right: {left: AMOUNT, operator: GREATER_THAN, right: '20.00 USD'},
        },
        actions: toIndexMap([{name: CONST.RULES.ACTIONS.TRIGGER_VIOLATION}]),
    };
}

export default buildCategoryFlagRule;
