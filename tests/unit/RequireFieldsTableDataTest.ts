import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {getCategoryRequireFieldRules} from '@libs/RequireFieldRuleUtils';
import {getRequireFieldsCategoryFromRules, getRequireFieldsTableData} from '@libs/RequireFieldsRulesUtils';
import {toIndexMap} from '@libs/RuleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, Rule} from '@src/types/onyx';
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

/** The rows only cover categories the workspace still has turned on, so every rule under test needs one. */
const policyCategories: PolicyCategories = {
    Car: {name: 'Car', enabled: true},
    Meals: {name: 'Meals', enabled: true},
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
        policyCategories,
        rules,
        translate,
        convertToDisplayString,
        localeCompare,
        isOffline,
        onNavigate: () => {},
    });
}

describe('getRequireFieldsTableData', () => {
    it("collapses a category's rules into one row keyed by category", () => {
        // Given two rules on the same category, which is how the engine stores two requirements for it
        const rules = {
            [`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.COMMENT, 'Car'),
            [`${ONYXKEYS.COLLECTION.RULE}rule2`]: buildRule(FIELD.ATTENDEES, 'Car'),
        };

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then the category reads as one setting, and the row carries the key the write path needs
        expect(tableData).toHaveLength(1);
        expect(tableData.at(0)?.keyForList).toBe('Car');
        expect(tableData.at(0)?.ruleDescription).toContain('requireDescription');
        expect(tableData.at(0)?.ruleDescription).toContain('requireAttendees');
    });

    it('gives each category its own row', () => {
        // Given one rule on each of two categories
        const rules = {
            [`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.COMMENT, 'Car'),
            [`${ONYXKEYS.COLLECTION.RULE}rule2`]: buildRule(FIELD.COMMENT, 'Meals'),
        };

        // When the table data is built
        const tableData = buildTableData(rules);

        // Then grouping keeps them apart rather than merging unrelated categories
        expect(tableData.map((item) => item.keyForList)).toEqual(['Car', 'Meals']);
    });

    it("orders a row's requirements by field rather than by rule", () => {
        // Given an attendees rule stored ahead of a description rule on the same category
        const rules = {
            [`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.ATTENDEES, 'Car'),
            [`${ONYXKEYS.COLLECTION.RULE}rule2`]: buildRule(FIELD.COMMENT, 'Car'),
        };

        // When the table data is built
        const summary = buildTableData(rules).at(0)?.ruleDescription ?? '';

        // Then the row reads in field order, so collection order cannot reshuffle what an admin sees
        expect(summary.indexOf('requireDescription')).toBeLessThan(summary.indexOf('requireAttendees'));
    });

    it('leaves out a rule on a category the workspace has turned off', () => {
        // Given a rule on a category that is no longer enabled
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildRule(FIELD.COMMENT, 'Disabled')};

        // When the table data is built
        // Then it contributes no row, since the per-category command has nothing to write back to
        expect(buildTableData(rules)).toHaveLength(0);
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

    it('stops describing one cleared requirement while the rest of the row stays', () => {
        // Given a category requiring a description and attendees, with the description cleared while offline
        const rules = {
            [`${ONYXKEYS.COLLECTION.RULE}rule1`]: {...buildRule(FIELD.COMMENT, 'Car'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            [`${ONYXKEYS.COLLECTION.RULE}rule2`]: buildRule(FIELD.ATTENDEES, 'Car'),
        };

        // When the table data is built offline, where the delete is still queued
        const tableData = buildTableData(rules, true);

        // Then the row keeps its remaining requirement and drops the cleared one, rather than claiming it still applies
        expect(tableData.at(0)?.ruleDescription).toContain('requireAttendees');
        expect(tableData.at(0)?.ruleDescription).not.toContain('requireDescription');
        expect(tableData.at(0)?.pendingAction).toBeUndefined();
    });

    it('describes what is leaving when every requirement of a row is cleared', () => {
        // Given a category whose only two requirements are both cleared while offline
        const rules = {
            [`${ONYXKEYS.COLLECTION.RULE}rule1`]: {...buildRule(FIELD.COMMENT, 'Car'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            [`${ONYXKEYS.COLLECTION.RULE}rule2`]: {...buildRule(FIELD.ATTENDEES, 'Car'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        };

        // When the table data is built offline
        const tableData = buildTableData(rules, true);

        // Then the row still spells out both, so the strikethrough the pending delete draws has something to strike out
        expect(tableData.at(0)?.ruleDescription).toContain('requireDescription');
        expect(tableData.at(0)?.ruleDescription).toContain('requireAttendees');
        expect(tableData.at(0)?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    });

    it('hides a rule pending delete while online and keeps it while offline', () => {
        // Given a rule deleted while the delete is still in flight
        const pendingDeleteRule = {...buildRule(FIELD.COMMENT, 'Car'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: pendingDeleteRule};

        // When the table data is built online and offline
        // Then the row is dropped online, because the delete has reached the server, and kept offline so it stays visible
        expect(buildTableData(rules)).toHaveLength(0);
        expect(buildTableData(rules, true)).toHaveLength(1);
        expect(buildTableData(rules, true).at(0)?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    });
});

describe('getRequireFieldsCategoryFromRules', () => {
    const car = policyCategories.Car;

    /** Narrows through the same reader the editor uses, so the fixtures cannot drift from what it is handed. */
    function project(rules: Rule[]) {
        const collection = Object.fromEntries(rules.map((rule, index) => [`${ONYXKEYS.COLLECTION.RULE}${index + 1}`, rule]));

        return getRequireFieldsCategoryFromRules(car, getCategoryRequireFieldRules(collection, POLICY_ID, 'Car'));
    }

    it('reads each requirement into the field the editor opens on', () => {
        // Given a category requiring a description and a receipt from $25
        const projected = project([buildRule(FIELD.COMMENT, 'Car'), buildRule(FIELD.RECEIPT, 'Car', '25.00 USD')]);

        // Then both requirements show, and the fields no rule names stay unset so they read as the workspace default
        expect(projected?.areCommentsRequired).toBe(true);
        expect(projected?.maxAmountNoReceipt).toBe(2500);
        expect(projected?.areAttendeesRequired).toBe(false);
        expect(projected?.maxAmountNoItemizedReceipt).toBeNull();
    });

    it('reads a waived receipt the category object never carried', () => {
        // Given a backfilled waiver, which is the case the category object can be missing
        const projected = project([buildRule(FIELD.RECEIPT, 'Car', undefined, false)]);

        // Then the editor opens on the waive, so an admin can tell it apart from the workspace default and clear it
        expect(projected?.maxAmountNoReceipt).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
    });

    it('reads a requirement with no threshold as starting at the first cent', () => {
        // Given a receipt requirement that names no amount
        const projected = project([buildRule(FIELD.RECEIPT, 'Car')]);

        // Then it starts at zero rather than reading as absent
        expect(projected?.maxAmountNoReceipt).toBe(0);
    });

    it('drops a requirement whose rule is on its way out', () => {
        // Given a category clearing its description while keeping its attendees requirement
        const leaving = {...buildRule(FIELD.COMMENT, 'Car'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        const projected = project([leaving, buildRule(FIELD.ATTENDEES, 'Car')]);

        // Then the editor opens without it, rather than offering to clear something already being cleared
        expect(projected?.areCommentsRequired).toBe(false);
        expect(projected?.areAttendeesRequired).toBe(true);
    });

    it('ignores what the category object still says about these fields', () => {
        // Given a category object holding a requirement that no rule backs
        const projected = getRequireFieldsCategoryFromRules({...car, areCommentsRequired: true}, []);

        // Then the rules decide, so the list and the editor cannot disagree
        expect(projected?.areCommentsRequired).toBe(false);
    });
});
