import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {getRequireFieldsTableData} from '@libs/RequireFieldsRulesUtils';
import {toIndexMap} from '@libs/RuleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Rule} from '@src/types/onyx';
import type {RequireFieldRule} from '@src/types/onyx/RequireFieldRules';
import type {RuleFilterNode} from '@src/types/onyx/RuleFilters';

const {TRIGGERS: TRIGGER, ACTIONS: ACTION} = CONST.RULES;
const {FIELD} = CONST.RULES.REQUIRE_FIELD;
const {EQUAL_TO, AND, GREATER_THAN_OR_EQUAL_TO} = CONST.SEARCH.SYNTAX_OPERATORS;
const CATEGORY = CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY;
const AMOUNT = CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT;

const POLICY_ID = 'ABC123';

const policy: Policy = {
    id: POLICY_ID,
    outputCurrency: CONST.CURRENCY.USD,
    name: '',
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.CORPORATE,
    owner: '',
};

/** Stands in for the real translate, returning the key so assertions name the string the row shows. */
const translate: LocaleContextProps['translate'] = (path, ...parameters): string => (parameters.length > 0 ? `${path}:${String(parameters.at(0))}` : path);
const convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'] = (amount) => `$${((amount ?? 0) / 100).toFixed(2)}`;
const localeCompare: LocaleContextProps['localeCompare'] = (first, second) => first.localeCompare(second);

function buildRule(field: RequireFieldRule['actions'][string]['field'], categoryName: string, amount?: string, value?: boolean): Rule {
    const categoryFilter: RuleFilterNode = {left: CATEGORY, operator: EQUAL_TO, right: categoryName};

    return {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: POLICY_ID,
        triggers: toIndexMap([TRIGGER.CREATE_TRANSACTION, TRIGGER.UPDATE_TRANSACTION]),
        filters: amount ? {left: categoryFilter, operator: AND, right: {left: AMOUNT, operator: GREATER_THAN_OR_EQUAL_TO, right: amount}} : categoryFilter,
        actions: toIndexMap([{name: ACTION.REQUIRE_FIELD, field, ...(value === undefined ? {} : {value})}]),
    };
}

function buildTableData(rules: Record<string, Rule>, isOffline = false) {
    return getRequireFieldsTableData({
        policy,
        rules,
        translate,
        convertToDisplayString,
        localeCompare,
        isOffline,
        onNavigate: () => {},
    });
}

describe('getRequireFieldsTableData', () => {
    it('gives each rule its own row, keyed by ruleID', () => {
        // Given two rules on the same category, which is how the engine stores two requirements for it
        const rules = {
            [`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.COMMENT, 'Car'),
            [`${ONYXKEYS.COLLECTION.RULE}rule2`]: buildRule(FIELD.ATTENDEES, 'Car'),
        };

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then both rules are listed separately rather than collapsed into one row per category
        expect(tableData).toHaveLength(2);
        expect(tableData.map((item) => item.ruleID).sort()).toEqual(['rule1', 'rule2']);
        expect(tableData.map((item) => item.keyForList).sort()).toEqual(['rule1', 'rule2']);
    });

    it('describes a receipt rule with the threshold its filters carry', () => {
        // Given a receipt requirement that only applies from $25 upwards
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.RECEIPT, 'Car', '25.00 USD')};

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then the row names the threshold read off the rule, not off the category settings
        expect(tableData.at(0)?.ruleDescription).toContain('requireReceiptOver:$25.00');
    });

    it('describes a receipt rule with no threshold as applying always', () => {
        // Given a receipt requirement with no amount comparison, so every expense needs a receipt
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.RECEIPT, 'Car')};

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then the row uses the unconditional wording
        expect(tableData.at(0)?.ruleDescription).toContain('requireReceipt');
        expect(tableData.at(0)?.ruleDescription).not.toContain('Over');
    });

    it('describes a waived receipt rule as not requiring a receipt', () => {
        // Given a receipt rule the category opts out of, which the engine carries as value false on the action
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.RECEIPT, 'Car', undefined, false)};

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then the row says the receipt is waived rather than required, which is the opposite of what the field alone says
        expect(tableData.at(0)?.ruleDescription).toContain('doNotRequireReceipt');
    });

    it('describes a waived itemized receipt rule as not requiring one', () => {
        // Given an itemized receipt rule the category opts out of
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.ITEMIZED_RECEIPT, 'Car', undefined, false)};

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then the row uses the waive wording
        expect(tableData.at(0)?.ruleDescription).toContain('doNotRequireItemizedReceipt');
    });

    it('reads a rule carrying value true as a requirement', () => {
        // Given a receipt rule that spells out that it requires the field
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.RECEIPT, 'Car', undefined, true)};

        // When the table data is built
        // Then it reads the same as a rule written before the engine carried the value at all
        expect(buildTableData(rules).at(0)?.ruleDescription).toContain('requireReceipt');
    });

    it('drops a waived rule on a field that has nothing to waive', () => {
        // Given a description rule carrying value false, which no workspace-wide requirement makes meaningful
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.COMMENT, 'Car', undefined, false)};

        // When the table data is built
        // Then it contributes no row, rather than a row claiming a description is required
        expect(buildTableData(rules)).toHaveLength(0);
    });

    it('reads the condition off the rule filters', () => {
        // Given a rule matching the Car category
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.COMMENT, 'Car')};

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then the condition column names that category
        expect(tableData.at(0)?.conditionText).toBe('workspace.rules.requireFieldsTable.conditionCategoryIs:Car');
    });

    it('leaves out rules belonging to another policy', () => {
        // Given a rule belonging to a different workspace
        const otherPolicyRule = {...buildRule(FIELD.COMMENT, 'Car'), scopeID: 'OTHER'};
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: otherPolicyRule};

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then it contributes no row
        expect(tableData).toHaveLength(0);
    });

    it('hides a rule pending delete while online and keeps it while offline', () => {
        // Given a rule deleted while the delete is still in flight
        const pendingDeleteRule = {...buildRule(FIELD.COMMENT, 'Car'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: pendingDeleteRule};

        // When the table data is built online and offline
        // Then the row is dropped online, because the delete has reached the server, and kept offline so it stays visible
        expect(buildTableData(rules)).toHaveLength(0);
        expect(buildTableData(rules, true)).toHaveLength(1);
    });
});
