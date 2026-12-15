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
import {saveRequireFieldsRule} from '@libs/RequireFieldsRulesUtils';

import CONST from '@src/CONST';
import INPUT_IDS from '@src/types/form/RequireFieldsRuleForm';
import type {RequireFieldsRuleForm, RequireFieldsRuleSettingFieldKey} from '@src/types/form/RequireFieldsRuleForm';
import type {Policy, PolicyCategory} from '@src/types/onyx';

jest.mock('@libs/actions/Policy/Category');

const {REQUIRE, DO_NOT_REQUIRE} = CONST.FIELD_REQUIREMENTS_DIRECTION;
const CATEGORY_NAME = 'Travel';

const policy = {
    id: 'ABC123',
    outputCurrency: CONST.CURRENCY.USD,
    name: '',
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.CORPORATE,
    owner: '',
} as Policy;

/** The whole category is one row, so a save has to leave the requirements the admin did not open alone. */
function buildPolicyData(category: PolicyCategory): PolicyData {
    return {policy, categories: {[CATEGORY_NAME]: category}, tags: {}, reports: [], transactionsAndViolations: {}};
}

function save(category: PolicyCategory, form: Partial<RequireFieldsRuleForm>, touchedFieldKeys: RequireFieldsRuleSettingFieldKey[] = []) {
    const fullForm: RequireFieldsRuleForm = {
        [INPUT_IDS.CATEGORY]: CATEGORY_NAME,
        [INPUT_IDS.DESCRIPTION_SETTING]: DO_NOT_REQUIRE,
        [INPUT_IDS.ATTENDEES_SETTING]: DO_NOT_REQUIRE,
        [INPUT_IDS.RECEIPT_SETTING]: DO_NOT_REQUIRE,
        [INPUT_IDS.ITEMIZED_RECEIPT_SETTING]: DO_NOT_REQUIRE,
        ...form,
    };

    saveRequireFieldsRule(buildPolicyData(category), fullForm, false, new Set(touchedFieldKeys));
}

describe('saveRequireFieldsRule', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('writes nothing when the admin saves without changing a setting', () => {
        // Given a category already requiring a description, opened and saved as it stands
        const category: PolicyCategory = {name: CATEGORY_NAME, enabled: true, areCommentsRequired: true};

        // When the form is saved carrying the category's own settings back
        save(category, {[INPUT_IDS.DESCRIPTION_SETTING]: REQUIRE, [INPUT_IDS.ATTENDEES_SETTING]: DO_NOT_REQUIRE});

        // Then no command goes out, so re-saving a row cannot rewrite what it only displayed
        expect(setPolicyCategoryDescriptionRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryAttendeesRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryReceiptsRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryItemizedReceiptsRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryReceiptsAndItemizedReceiptRequired).not.toHaveBeenCalled();
    });

    it('leaves the other requirements alone when one of them changes', () => {
        // Given a category requiring both a description and attendees, which the engine stores as two rules
        const category: PolicyCategory = {name: CATEGORY_NAME, enabled: true, areCommentsRequired: true, areAttendeesRequired: true};

        // When only attendees is turned off
        save(category, {[INPUT_IDS.DESCRIPTION_SETTING]: REQUIRE, [INPUT_IDS.ATTENDEES_SETTING]: DO_NOT_REQUIRE}, [INPUT_IDS.ATTENDEES_SETTING]);

        // Then only the attendees command goes out, so the description requirement survives the save
        expect(setPolicyCategoryAttendeesRequired).toHaveBeenCalledWith(policy.id, CATEGORY_NAME, false, expect.anything(), expect.anything(), undefined);
        expect(setPolicyCategoryDescriptionRequired).not.toHaveBeenCalled();
    });

    it('keeps a waived receipt waived when an unrelated field changes', () => {
        // Given a category that waives receipts, which the legacy command stores as the disabled sentinel
        const category: PolicyCategory = {
            name: CATEGORY_NAME,
            enabled: true,
            maxAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
        };

        // When a description requirement is added without touching the receipt setting
        save(category, {[INPUT_IDS.DESCRIPTION_SETTING]: REQUIRE, [INPUT_IDS.RECEIPT_SETTING]: DO_NOT_REQUIRE}, [INPUT_IDS.DESCRIPTION_SETTING]);

        // Then nothing rewrites or clears the waive, which is the state the row reads back as value false
        expect(setPolicyCategoryDescriptionRequired).toHaveBeenCalled();
        expect(removePolicyCategoryReceiptsRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryReceiptsRequired).not.toHaveBeenCalled();
        expect(setPolicyCategoryReceiptsAndItemizedReceiptRequired).not.toHaveBeenCalled();
        expect(removePolicyCategoryItemizedReceiptsRequired).not.toHaveBeenCalled();
    });
});
