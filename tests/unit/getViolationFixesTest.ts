import getViolationFixes, {hasEditableFix, isFixResolvedByValue, VIOLATION_FIX_TYPE} from '@pages/ViolationFixer/getViolationFixes';
import type {ViolationFix} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';
import type {PolicyCategories, TransactionViolation} from '@src/types/onyx';

const NO_PERMISSIONS = {
    canRemoveHold: false,
    canMarkAsCash: false,
    canPickDistanceRate: false,
    canEditAmount: false,
    canPickTax: false,
    canDeleteTax: false,
    canEditCategory: false,
    canEditTag: false,
    canEditDescription: false,
    canEditDate: false,
    canEditAttendees: false,
    canEditReceipt: false,
};

/** A submitter on an open report, who may change the coding fields but takes no action on the expense */
const FIELD_PERMISSIONS = {...NO_PERMISSIONS, canEditCategory: true, canEditTag: true, canEditDescription: true, canEditDate: true, canEditAttendees: true, canEditReceipt: true};

function violation(name: TransactionViolation['name'], data?: TransactionViolation['data']): TransactionViolation {
    return {type: CONST.VIOLATION_TYPES.VIOLATION, name, data};
}

describe('getViolationFixes', () => {
    it.each<[string, TransactionViolation, ViolationFix['type']]>([
        ['missing category', violation(CONST.VIOLATIONS.MISSING_CATEGORY), VIOLATION_FIX_TYPE.CATEGORY],
        ['category out of policy', violation(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY), VIOLATION_FIX_TYPE.CATEGORY],
        ['tax out of policy the user may not change', violation(CONST.VIOLATIONS.TAX_OUT_OF_POLICY), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['missing tax the user may not pick', violation(CONST.VIOLATIONS.TAX_REQUIRED), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['missing comment', violation(CONST.VIOLATIONS.MISSING_COMMENT), VIOLATION_FIX_TYPE.DESCRIPTION],
        ['future date', violation(CONST.VIOLATIONS.FUTURE_DATE), VIOLATION_FIX_TYPE.DATE],
        ['over limit', violation(CONST.VIOLATIONS.OVER_LIMIT), VIOLATION_FIX_TYPE.AMOUNT],
        ['over category limit', violation(CONST.VIOLATIONS.OVER_CATEGORY_LIMIT), VIOLATION_FIX_TYPE.AMOUNT],
        [
            'amount edited away from the scan, which the user may not change',
            violation(CONST.VIOLATIONS.MODIFIED_AMOUNT, {type: CONST.MODIFIED_AMOUNT_VIOLATION_DATA.SMARTSCAN}),
            VIOLATION_FIX_TYPE.OPEN_EXPENSE,
        ],
        ['amount edited away from the card charge', violation(CONST.VIOLATIONS.MODIFIED_AMOUNT, {type: CONST.MODIFIED_AMOUNT_VIOLATION_DATA.CARD}), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['date edited away from the scan', violation(CONST.VIOLATIONS.MODIFIED_DATE), VIOLATION_FIX_TYPE.SCANNED_DATE],
        ['missing attendees', violation(CONST.VIOLATIONS.MISSING_ATTENDEES), VIOLATION_FIX_TYPE.ATTENDEES],
        ['over the per-person limit', violation(CONST.VIOLATIONS.OVER_LIMIT_ATTENDEE), VIOLATION_FIX_TYPE.ATTENDEES],
        ['receipt required', violation(CONST.VIOLATIONS.RECEIPT_REQUIRED), VIOLATION_FIX_TYPE.RECEIPT],
        ['pending card transaction', violation(CONST.VIOLATIONS.RTER, {pendingPattern: true}), VIOLATION_FIX_TYPE.MARK_AS_CASH],
        ['broken card connection', violation(CONST.VIOLATIONS.RTER, {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}), VIOLATION_FIX_TYPE.READ_ONLY],
        ['hold', violation(CONST.VIOLATIONS.HOLD), VIOLATION_FIX_TYPE.READ_ONLY],
        ['too old', violation(CONST.VIOLATIONS.MAX_AGE), VIOLATION_FIX_TYPE.DATE],
        ['custom rule', violation(CONST.VIOLATIONS.CUSTOM_RULES), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
        ['per diem rate out of policy', violation(CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY), VIOLATION_FIX_TYPE.OPEN_EXPENSE],
    ])('offers the right fix for %s', (_, input, expectedType) => {
        // Given an expense with one violation
        // When the card builds its fixes
        const fixes = getViolationFixes([input], ['Tag'], FIELD_PERMISSIONS);

        // Then the card offers the control that resolves that violation
        expect(fixes).toEqual([expect.objectContaining({type: expectedType, violations: [input]})]);
    });

    it.each<[string, TransactionViolation, Partial<typeof NO_PERMISSIONS>, ViolationFix['type']]>([
        ['a hold the user may remove', violation(CONST.VIOLATIONS.HOLD), {canRemoveHold: true}, VIOLATION_FIX_TYPE.REMOVE_HOLD],
        [
            'a broken card connection the user may mark as cash',
            violation(CONST.VIOLATIONS.RTER, {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}),
            {canMarkAsCash: true},
            VIOLATION_FIX_TYPE.MARK_AS_CASH,
        ],
        ['a distance rate the workspace no longer allows', violation(CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY), {canPickDistanceRate: true}, VIOLATION_FIX_TYPE.DISTANCE_RATE],
        ['a distance rate not valid on the expense date', violation(CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE), {canPickDistanceRate: true}, VIOLATION_FIX_TYPE.DISTANCE_RATE],
        ['a tax rate the user may pick', violation(CONST.VIOLATIONS.TAX_REQUIRED), {canPickTax: true}, VIOLATION_FIX_TYPE.TAX],
        ['an out-of-policy tax a distance expense may only delete', violation(CONST.VIOLATIONS.TAX_OUT_OF_POLICY), {canDeleteTax: true}, VIOLATION_FIX_TYPE.TAX],
        [
            'an amount edited away from the scan the user may change',
            violation(CONST.VIOLATIONS.MODIFIED_AMOUNT, {type: CONST.MODIFIED_AMOUNT_VIOLATION_DATA.SMARTSCAN}),
            {canEditAmount: true},
            VIOLATION_FIX_TYPE.SCANNED_AMOUNT,
        ],
    ])('offers a control for %s', (_, input, permissions, expectedType) => {
        // Given a violation the expense view lets the current user clear
        // When the card builds its fixes
        const fixes = getViolationFixes([input], ['Tag'], {...FIELD_PERMISSIONS, ...permissions});

        // Then the card offers the same action instead of only skipping it
        expect(fixes).toEqual([expect.objectContaining({type: expectedType, violations: [input]})]);
        expect(hasEditableFix(fixes)).toBe(true);
    });

    it.each<[string, TransactionViolation]>([
        ['missing category', violation(CONST.VIOLATIONS.MISSING_CATEGORY)],
        ['tag out of policy', violation(CONST.VIOLATIONS.TAG_OUT_OF_POLICY)],
        ['missing comment', violation(CONST.VIOLATIONS.MISSING_COMMENT)],
        ['future date', violation(CONST.VIOLATIONS.FUTURE_DATE)],
        ['date edited away from the scan', violation(CONST.VIOLATIONS.MODIFIED_DATE)],
        ['missing attendees', violation(CONST.VIOLATIONS.MISSING_ATTENDEES)],
        ['receipt required', violation(CONST.VIOLATIONS.RECEIPT_REQUIRED)],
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

    it('carries the duplicate IDs on the duplicate fix', () => {
        // Given an expense that duplicates two others
        const duplicate = violation(CONST.VIOLATIONS.DUPLICATED_TRANSACTION, {duplicates: ['t2', 't3']});

        // When the card builds its fixes
        const fixes = getViolationFixes([duplicate], ['Tag'], FIELD_PERMISSIONS);

        // Then the duplicate fix can show both other expenses
        expect(fixes).toEqual([{type: VIOLATION_FIX_TYPE.DUPLICATE, duplicateTransactionIDs: ['t2', 't3'], violations: [duplicate]}]);
    });
});

describe('hasEditableFix', () => {
    it.each<[string, TransactionViolation[], boolean]>([
        ['a fix that holds an edit', [violation(CONST.VIOLATIONS.MISSING_CATEGORY), violation(CONST.VIOLATIONS.HOLD)], true],
        ['only admin-only violations', [violation(CONST.VIOLATIONS.HOLD)], false],
        ['only violations fixed on the full expense', [violation(CONST.VIOLATIONS.CUSTOM_RULES)], false],
    ])('decides whether Next can save when there is %s', (_, violations, expected) => {
        // Given an expense's fixes
        const fixes = getViolationFixes(violations, ['Tag'], FIELD_PERMISSIONS);

        // When the footer decides whether Next can save
        // Then Next is enabled only when some fix holds an edit
        expect(hasEditableFix(fixes)).toBe(expected);
    });
});

describe('isFixResolvedByValue for a category', () => {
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
        const isFixed = isFixResolvedByValue(fix, pickedCategory, {policyCategories});

        // Then the row stops showing the violation only for a category the workspace allows
        expect(isFixed).toBe(expected);
    });
});

describe('isFixResolvedByValue for a distance rate', () => {
    const mileageRates = {
        current: {customUnitRateID: 'current', unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, rate: 70, enabled: true, startDate: '2026-01-01'},
        disabled: {customUnitRateID: 'disabled', unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, rate: 50, enabled: false},
    };

    it.each<[string, TransactionViolation['name'], string | undefined, boolean]>([
        ['no rate picked', CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY, undefined, false],
        ['a disabled rate picked', CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY, 'disabled', false],
        ['an enabled rate picked', CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY, 'current', true],
        ['a rate valid on the expense date picked', CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE, 'current', true],
    ])('decides the rate row is fixed with %s', (_, violationName, pickedRateID, expected) => {
        // Given a rate row showing a violation about the expense's rate
        const fix: ViolationFix = {type: VIOLATION_FIX_TYPE.DISTANCE_RATE, violations: [violation(violationName)]};

        // When the user picks a rate on the row
        const isFixed = isFixResolvedByValue(fix, pickedRateID, {mileageRates, expenseDate: '2026-06-01'});

        // Then the row stops showing the violation only for a rate the workspace allows on the expense's date
        expect(isFixed).toBe(expected);
    });
});
