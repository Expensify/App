import getViolationFixes, {hasEditableFix, isFixResolvedByValue, VIOLATION_FIX_TYPE} from '@pages/ViolationFixer/getViolationFixes';
import type {ViolationFix} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';
import type {PolicyCategories, TransactionViolation} from '@src/types/onyx';

const NO_PERMISSIONS = {
    canRemoveHold: false,
    canMarkAsCash: false,
    canEditCategory: false,
    canEditTag: false,
};

/** A submitter on an open report, who may change the coding fields but takes no action on the expense */
const FIELD_PERMISSIONS = {...NO_PERMISSIONS, canEditCategory: true, canEditTag: true};

function violation(name: TransactionViolation['name'], data?: TransactionViolation['data']): TransactionViolation {
    return {type: CONST.VIOLATION_TYPES.VIOLATION, name, data};
}

describe('getViolationFixes', () => {
    it.each<[string, TransactionViolation, ViolationFix['type']]>([
        ['missing category', violation(CONST.VIOLATIONS.MISSING_CATEGORY), VIOLATION_FIX_TYPE.CATEGORY],
        ['category out of policy', violation(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY), VIOLATION_FIX_TYPE.CATEGORY],
        ['pending card transaction', violation(CONST.VIOLATIONS.RTER, {pendingPattern: true}), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['broken card connection', violation(CONST.VIOLATIONS.RTER, {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}), VIOLATION_FIX_TYPE.READ_ONLY],
        ['hold', violation(CONST.VIOLATIONS.HOLD), VIOLATION_FIX_TYPE.READ_ONLY],
        ['company card required', violation(CONST.VIOLATIONS.COMPANY_CARD_REQUIRED), VIOLATION_FIX_TYPE.READ_ONLY],
        ['custom rule', violation(CONST.VIOLATIONS.CUSTOM_RULES), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        // The card has no control for these yet, so the user fixes them on the full expense
        ['receipt required', violation(CONST.VIOLATIONS.RECEIPT_REQUIRED), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['duplicate', violation(CONST.VIOLATIONS.DUPLICATED_TRANSACTION, {duplicates: ['t2']}), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['missing comment', violation(CONST.VIOLATIONS.MISSING_COMMENT), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['over limit', violation(CONST.VIOLATIONS.OVER_LIMIT), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['tax out of policy', violation(CONST.VIOLATIONS.TAX_OUT_OF_POLICY), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['distance rate out of policy', violation(CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
    ])('offers the right fix for %s', (_, input, expectedType) => {
        // Given an expense with one violation
        // When the card builds its fixes
        const fixes = getViolationFixes([input], ['Tag'], FIELD_PERMISSIONS);

        // Then the card offers the control that resolves that violation
        expect(fixes).toEqual([expect.objectContaining({type: expectedType, violations: [input]})]);
    });

    it.each<[string, TransactionViolation, Partial<typeof NO_PERMISSIONS>]>([
        ['a hold the user may remove', violation(CONST.VIOLATIONS.HOLD), {canRemoveHold: true}],
        ['a broken card connection the user may mark as cash', violation(CONST.VIOLATIONS.RTER, {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}), {canMarkAsCash: true}],
    ])('sends %s to the full expense instead of showing it as admin-only', (_, input, permissions) => {
        // Given a violation the expense view lets the current user clear
        // When the card builds its fixes
        const fixes = getViolationFixes([input], ['Tag'], {...FIELD_PERMISSIONS, ...permissions});

        // Then the card offers to open the expense, where the user can clear it, instead of only skipping it
        expect(fixes).toEqual([{type: VIOLATION_FIX_TYPE.OPEN_EXPENSE, violations: [input]}]);
    });

    it.each<[string, TransactionViolation]>([
        ['missing category', violation(CONST.VIOLATIONS.MISSING_CATEGORY)],
        ['tag out of policy', violation(CONST.VIOLATIONS.TAG_OUT_OF_POLICY)],
    ])('sends %s to the full expense when the user may not change the field', (_, input) => {
        // Given a violation on a field the batched edit would leave as it is, such as on a report already forwarded
        // When the card builds its fixes
        const fixes = getViolationFixes([input], ['Tag'], NO_PERMISSIONS);

        // Then the card only offers to open the expense, rather than a control whose edit isn't saved
        expect(fixes).toEqual([{type: VIOLATION_FIX_TYPE.OPEN_EXPENSE, violations: [input]}]);
        expect(hasEditableFix(fixes)).toBe(false);
    });

    it('groups violations one control resolves into a single fix', () => {
        // Given two violations that the category picker both resolves
        const missing = violation(CONST.VIOLATIONS.MISSING_CATEGORY);
        const outOfPolicy = violation(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY);

        // When the card builds its fixes
        const fixes = getViolationFixes([missing, outOfPolicy], ['Tag'], FIELD_PERMISSIONS);

        // Then it shows one picker that lists both messages
        expect(fixes).toEqual([{type: VIOLATION_FIX_TYPE.CATEGORY, violations: [missing, outOfPolicy]}]);
    });

    it.each<[string, TransactionViolation, string[], number[]]>([
        ['an explicit tag list index', violation(CONST.VIOLATIONS.TAG_OUT_OF_POLICY, {tagListIndex: 1}), ['Region', 'Office', 'Team'], [1]],
        ['error indexes', violation(CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED, {errorIndexes: [0, 2]}), ['Region', 'Office', 'Team'], [0, 2]],
        ['the name of a missing level', violation(CONST.VIOLATIONS.MISSING_TAG, {tagName: 'Team'}), ['Region', 'Office', 'Team'], [2]],
        ['the name of an out-of-policy level', violation(CONST.VIOLATIONS.TAG_OUT_OF_POLICY, {tagName: 'Office'}), ['Region', 'Office', 'Team'], [1]],
        ['a single-level policy', violation(CONST.VIOLATIONS.MISSING_TAG), ['Tag'], [0]],
        ['every level required and no indexes', violation(CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED), ['Region', 'Office'], [0, 1]],
    ])('picks the tag lists from %s', (_, input, tagListNames, expectedIndexes) => {
        // Given a tag violation on a policy with the tag lists `tagListNames`
        // When the card builds its fixes
        const fixes = getViolationFixes([input], tagListNames, FIELD_PERMISSIONS);

        // Then it shows one tag picker per broken level
        expect(fixes.map((fix) => fix.tagListIndex)).toEqual(expectedIndexes);
        expect(fixes.every((fix) => fix.type === VIOLATION_FIX_TYPE.TAG)).toBe(true);
    });

    it('names each missing level after its own tag list', () => {
        // Given one violation for two missing levels, which the server names after the first level only
        const missingLevels = violation(CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED, {errorIndexes: [0, 1], tagName: 'Department'});

        // When the card builds its fixes
        const fixes = getViolationFixes([missingLevels], ['Department', 'Project'], FIELD_PERMISSIONS);

        // Then each level's row says which level is missing, as the full expense does
        expect(fixes.map((fix) => fix.violations.at(0)?.data?.tagName)).toEqual(['Department', 'Project']);
    });
});

describe('hasEditableFix', () => {
    it.each<[string, TransactionViolation[], boolean]>([
        ['a fix that holds an edit', [violation(CONST.VIOLATIONS.MISSING_CATEGORY), violation(CONST.VIOLATIONS.HOLD)], true],
        ['only admin-only violations', [violation(CONST.VIOLATIONS.HOLD)], false],
        ['only violations fixed on the full expense', [violation(CONST.VIOLATIONS.CUSTOM_RULES)], false],
        ['only a violation the card shows as a message', [violation(CONST.VIOLATIONS.TAG_OUT_OF_POLICY)], false],
    ])('decides whether Next can save when there is %s', (_, violations, expected) => {
        // Given an expense's fixes
        const fixes = getViolationFixes(violations, ['Tag'], FIELD_PERMISSIONS);

        // When the footer decides whether Next can save
        // Then Next is enabled only when some fix holds an edit
        expect(hasEditableFix(fixes)).toBe(expected);
    });
});

describe('isFixResolvedByValue', () => {
    const policyCategories: PolicyCategories = {
        Meals: {name: 'Meals', enabled: true},
        Old: {name: 'Old', enabled: false},
    };

    it.each<[string, TransactionViolation['name'], string | undefined, boolean]>([
        ['no category picked', CONST.VIOLATIONS.MISSING_CATEGORY, undefined, false],
        ['a category picked for a missing one', CONST.VIOLATIONS.MISSING_CATEGORY, 'Meals', true],
        ['a disabled category picked for one out of policy', CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY, 'Old', false],
        ['an enabled category picked for one out of policy', CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY, 'Meals', true],
    ])('decides the category row is fixed with %s', (_, violationName, pickedCategory, expected) => {
        // Given a category row showing a violation about the expense's category
        const fix: ViolationFix = {type: VIOLATION_FIX_TYPE.CATEGORY, violations: [violation(violationName)]};

        // When the user picks a category on the row
        const isFixed = isFixResolvedByValue(fix, pickedCategory, policyCategories);

        // Then the row stops showing the violation only for a category the workspace allows
        expect(isFixed).toBe(expected);
    });
});
