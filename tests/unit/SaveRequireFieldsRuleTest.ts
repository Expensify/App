import type PolicyData from '@hooks/usePolicyData/types';

import {
    removePolicyCategoryItemizedReceiptsRequired,
    removePolicyCategoryReceiptsRequired,
    setPolicyCategoryAttendeesRequired,
    setPolicyCategoryDescriptionRequired,
    setPolicyCategoryItemizedReceiptsRequired,
    setPolicyCategoryReceiptsAndItemizedReceiptRequired,
    setPolicyCategoryReceiptsRequired,
} from '@libs/actions/Policy/Category';
import {deleteRequireFieldsRule, saveRequireFieldsRule} from '@libs/RequireFieldsRulesUtils';
import {toIndexMap} from '@libs/RuleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/RequireFieldsRuleForm';
import type {RequireFieldsRuleForm, RequireFieldsRuleSettingFieldKey} from '@src/types/form/RequireFieldsRuleForm';
import type {Policy, PolicyCategory, Rule} from '@src/types/onyx';
import type {RequireFieldActionField} from '@src/types/onyx/RequireFieldRules';

jest.mock('@libs/actions/Policy/Category');

const {REQUIRE, DO_NOT_REQUIRE} = CONST.FIELD_REQUIREMENTS_DIRECTION;
const CATEGORY_NAME = 'Travel';

const policy: Policy = {
    id: 'ABC123',
    outputCurrency: CONST.CURRENCY.USD,
    name: '',
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.CORPORATE,
    owner: '',
};

/** The whole category is one row, so a save has to leave the requirements the admin did not open alone. */
function buildPolicyData(category: PolicyCategory): PolicyData {
    return {policy, categories: {[CATEGORY_NAME]: category}, tags: {}, reports: [], transactionsAndViolations: {}};
}

/** A field requirement rule as the rules engine stores one, matching only on the category. */
function buildRule(field: RequireFieldActionField, value = true, amount?: string): Rule {
    const categoryFilter = {left: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: CATEGORY_NAME};

    return {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: policy.id,
        triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION, CONST.RULES.TRIGGERS.UPDATE_TRANSACTION]),
        actions: toIndexMap([{name: CONST.RULES.ACTIONS.REQUIRE_FIELD, field, value}]),
        filters: amount
            ? {
                  left: categoryFilter,
                  operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                  right: {left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, right: amount},
              }
            : categoryFilter,
    };
}

/** Keyed as the collection holds them, which is what the save path is handed. */
function buildRules(...rules: Rule[]): Record<string, Rule> {
    return Object.fromEntries(rules.map((rule, index) => [`${ONYXKEYS.COLLECTION.RULE}${index + 1}`, rule]));
}

function save(category: PolicyCategory, form: Partial<RequireFieldsRuleForm>, touchedFieldKeys: RequireFieldsRuleSettingFieldKey[] = [], rules: Record<string, Rule> = {}) {
    const fullForm: RequireFieldsRuleForm = {
        [INPUT_IDS.CATEGORY]: CATEGORY_NAME,
        [INPUT_IDS.DESCRIPTION_SETTING]: DO_NOT_REQUIRE,
        [INPUT_IDS.ATTENDEES_SETTING]: DO_NOT_REQUIRE,
        [INPUT_IDS.RECEIPT_SETTING]: DO_NOT_REQUIRE,
        [INPUT_IDS.ITEMIZED_RECEIPT_SETTING]: DO_NOT_REQUIRE,
        ...form,
    };

    saveRequireFieldsRule(buildPolicyData(category), fullForm, false, new Set(touchedFieldKeys), undefined, undefined, rules);
}

describe('saveRequireFieldsRule', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('writes nothing when the admin saves without changing a setting', () => {
        // Given a category already requiring a description, opened and saved as it stands
        const category: PolicyCategory = {name: CATEGORY_NAME, enabled: true};
        const rules = buildRules(buildRule(CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT));

        // When the form is saved carrying back what the rules said
        save(category, {[INPUT_IDS.DESCRIPTION_SETTING]: REQUIRE, [INPUT_IDS.ATTENDEES_SETTING]: DO_NOT_REQUIRE}, [], rules);

        // Then no command goes out, so re-saving a row cannot rewrite what it only displayed
        expect(setPolicyCategoryDescriptionRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryAttendeesRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryReceiptsRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryItemizedReceiptsRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryReceiptsAndItemizedReceiptRequired).not.toHaveBeenCalled();
    });

    it('leaves the other requirements alone when one of them changes', () => {
        // Given a category requiring both a description and attendees, which the engine stores as two rules
        const category: PolicyCategory = {name: CATEGORY_NAME, enabled: true};
        const rules = buildRules(buildRule(CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT), buildRule(CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES));

        // When only attendees is turned off
        save(category, {[INPUT_IDS.DESCRIPTION_SETTING]: REQUIRE, [INPUT_IDS.ATTENDEES_SETTING]: DO_NOT_REQUIRE}, [INPUT_IDS.ATTENDEES_SETTING], rules);

        // Then only the attendees command goes out, so the description requirement survives the save
        expect(setPolicyCategoryAttendeesRequired).toHaveBeenCalledWith(policy.id, CATEGORY_NAME, false, expect.anything(), expect.anything(), expect.anything());
        expect(setPolicyCategoryDescriptionRequired).not.toHaveBeenCalled();
    });

    it('keeps a waived receipt waived when an unrelated field changes', () => {
        // Given a category that waives receipts, which the engine stores as a requirement with value false
        const category: PolicyCategory = {name: CATEGORY_NAME, enabled: true};
        const rules = buildRules(buildRule(CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT, false));

        // When a description requirement is added without touching the receipt setting
        save(category, {[INPUT_IDS.DESCRIPTION_SETTING]: REQUIRE, [INPUT_IDS.RECEIPT_SETTING]: DO_NOT_REQUIRE}, [INPUT_IDS.DESCRIPTION_SETTING], rules);

        // Then nothing rewrites or clears the waive, which is the state the row reads back as value false
        expect(setPolicyCategoryDescriptionRequired).toHaveBeenCalled();
        expect(removePolicyCategoryReceiptsRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryReceiptsRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryReceiptsAndItemizedReceiptRequired).not.toHaveBeenCalled();
        expect(removePolicyCategoryItemizedReceiptsRequired).not.toHaveBeenCalled();
    });
});

describe('deleteRequireFieldsRule', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('clears a requirement the rules carry but the category no longer does', () => {
        // Given a category whose own settings are empty while a rule still requires a description, which is what a
        // half migrated workspace looks like
        const category: PolicyCategory = {name: CATEGORY_NAME, enabled: true};
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}1`]: buildRule(CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT)};

        // When the row is deleted
        deleteRequireFieldsRule(buildPolicyData(category), CATEGORY_NAME, false, {}, rules);

        // Then the command still goes out, so the requirement the row listed is the one that goes
        expect(setPolicyCategoryDescriptionRequired).toHaveBeenCalled();
    });

    it('still clears a requirement the category carries when no rule has arrived', () => {
        // Given a category requiring a description before its rules have loaded
        const category: PolicyCategory = {name: CATEGORY_NAME, enabled: true, areCommentsRequired: true};

        // When the row is deleted
        deleteRequireFieldsRule(buildPolicyData(category), CATEGORY_NAME, false, {}, undefined);

        // Then the delete is unchanged, rather than doing nothing because the rules collection was empty
        expect(setPolicyCategoryDescriptionRequired).toHaveBeenCalled();
    });

    it('leaves a requirement neither source carries alone', () => {
        // Given a category requiring only a description
        const category: PolicyCategory = {name: CATEGORY_NAME, enabled: true, areCommentsRequired: true};
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}1`]: buildRule(CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT)};

        // When the row is deleted
        deleteRequireFieldsRule(buildPolicyData(category), CATEGORY_NAME, false, {}, rules);

        // Then nothing goes out for the fields it never required
        expect(setPolicyCategoryAttendeesRequired).not.toHaveBeenCalled();
        expect(removePolicyCategoryReceiptsRequired).not.toHaveBeenCalled();
        expect(removePolicyCategoryItemizedReceiptsRequired).not.toHaveBeenCalled();
    });
});
