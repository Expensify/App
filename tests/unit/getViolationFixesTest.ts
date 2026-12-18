import getViolationFixes, {hasEditableFix, VIOLATION_FIX_TYPE} from '@pages/ViolationFixer/getViolationFixes';
import type {ViolationFix} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';
import type {TransactionViolation} from '@src/types/onyx';

const NO_PERMISSIONS = {canRemoveHold: false, canMarkAsCash: false};

function violation(name: TransactionViolation['name'], data?: TransactionViolation['data']): TransactionViolation {
    return {type: CONST.VIOLATION_TYPES.VIOLATION, name, data};
}

describe('getViolationFixes', () => {
    it.each<[string, TransactionViolation, ViolationFix['type']]>([
        ['missing category', violation(CONST.VIOLATIONS.MISSING_CATEGORY), VIOLATION_FIX_TYPE.CATEGORY],
        ['category out of policy', violation(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY), VIOLATION_FIX_TYPE.CATEGORY],
        ['tax out of policy', violation(CONST.VIOLATIONS.TAX_OUT_OF_POLICY), VIOLATION_FIX_TYPE.TAX],
        ['missing comment', violation(CONST.VIOLATIONS.MISSING_COMMENT), VIOLATION_FIX_TYPE.DESCRIPTION],
        ['future date', violation(CONST.VIOLATIONS.FUTURE_DATE), VIOLATION_FIX_TYPE.DATE],
        ['over limit', violation(CONST.VIOLATIONS.OVER_LIMIT), VIOLATION_FIX_TYPE.AMOUNT],
        ['over category limit', violation(CONST.VIOLATIONS.OVER_CATEGORY_LIMIT), VIOLATION_FIX_TYPE.AMOUNT],
        ['amount edited away from the scan', violation(CONST.VIOLATIONS.MODIFIED_AMOUNT, {type: CONST.MODIFIED_AMOUNT_VIOLATION_DATA.SMARTSCAN}), VIOLATION_FIX_TYPE.SCANNED_AMOUNT],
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
    ])('offers the right fix for %s', (_, input, expectedType) => {
        // Given an expense with one violation
        // When the card builds its fixes
        const fixes = getViolationFixes([input], ['Tag'], NO_PERMISSIONS);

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
    ])('offers a control for %s', (_, input, permissions, expectedType) => {
        // Given a violation the expense view lets the current user clear
        // When the card builds its fixes
        const fixes = getViolationFixes([input], ['Tag'], {...NO_PERMISSIONS, ...permissions});

        // Then the card offers the same action instead of only skipping it
        expect(fixes).toEqual([expect.objectContaining({type: expectedType, violations: [input]})]);
        expect(hasEditableFix(fixes)).toBe(true);
    });

    it('groups violations one control resolves into a single fix', () => {
        // Given two violations that the category picker both resolves
        const missing = violation(CONST.VIOLATIONS.MISSING_CATEGORY);
        const outOfPolicy = violation(CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY);

        // When the card builds its fixes
        const fixes = getViolationFixes([missing, outOfPolicy], ['Tag'], NO_PERMISSIONS);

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
        const fixes = getViolationFixes([input], tagListNames, NO_PERMISSIONS);

        // Then it shows one tag picker per broken level
        expect(fixes.map((fix) => fix.tagListIndex)).toEqual(expectedIndexes);
        expect(fixes.every((fix) => fix.type === VIOLATION_FIX_TYPE.TAG)).toBe(true);
    });

    it('carries the duplicate IDs on the duplicate fix', () => {
        // Given an expense that duplicates two others
        const duplicate = violation(CONST.VIOLATIONS.DUPLICATED_TRANSACTION, {duplicates: ['t2', 't3']});

        // When the card builds its fixes
        const fixes = getViolationFixes([duplicate], ['Tag'], NO_PERMISSIONS);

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
        const fixes = getViolationFixes(violations, ['Tag'], NO_PERMISSIONS);

        // When the footer decides whether Next can save
        // Then Next is enabled only when some fix holds an edit
        expect(hasEditableFix(fixes)).toBe(expected);
    });
});
