/**
 * Maps a flagged expense's violations to the fixes its violation fixer card offers. Each fix groups the violations
 * that one control resolves, so two violations on the category show one picker.
 */
import {isBrokenConnectionViolation, isPendingRTERViolation} from '@libs/TransactionUtils';
import type ViolationFixParams from '@libs/Violations/types';
import {getIsViolationFixed} from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import type {PolicyCategories, TransactionViolation} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

const VIOLATION_FIX_TYPE = {
    CATEGORY: 'category',
    TAG: 'tag',
    READ_ONLY: 'readOnly',
    OPEN_EXPENSE: 'openExpense',
} as const;

type ViolationFixType = ValueOf<typeof VIOLATION_FIX_TYPE>;

type ViolationFix = {
    type: ViolationFixType;

    /** The violations this fix resolves, shown as messages above its control */
    violations: TransactionViolation[];

    /** For a tag fix, the tag list (level) it picks for */
    tagListIndex?: number;
};

const CATEGORY_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.MISSING_CATEGORY, CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY, CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]);
const TAG_VIOLATIONS = new Set<string>([
    CONST.VIOLATIONS.MISSING_TAG,
    CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
    CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED,
    CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED,
]);

/** Violations the submitter can't resolve, so they can only skip the card. A hold or broken card connection the user may clear is the exception. */
const READ_ONLY_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.HOLD, CONST.VIOLATIONS.COMPANY_CARD_REQUIRED, CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT]);

/** The fix types the card offers a control for. The rest only explain the violation. */
const EDITABLE_FIX_TYPES = new Set<ViolationFixType>([VIOLATION_FIX_TYPE.CATEGORY]);

/** What the current user may do to the expense, decided by the same rules as the full expense's actions */
type ViolationFixPermissions = {
    canRemoveHold: boolean;

    /** Whether the user may mark the expense as cash to clear a broken card connection */
    canMarkAsCash: boolean;

    canEditCategory: boolean;
    canEditTag: boolean;
};

/**
 * The tag lists a tag violation points at, by index or by the list's name, as on the full expense. A violation that
 * names neither refers to every level, or the only one.
 */
function getTagListIndexes(violation: TransactionViolation, tagListNames: string[]): number[] {
    if (violation.data?.tagListIndex !== undefined) {
        return [violation.data.tagListIndex];
    }
    if (violation.data?.errorIndexes && violation.data.errorIndexes.length > 0) {
        return violation.data.errorIndexes;
    }
    const namedIndex = violation.data?.tagName ? tagListNames.indexOf(violation.data.tagName) : -1;
    if (namedIndex !== -1) {
        return [namedIndex];
    }
    if (violation.name === CONST.VIOLATIONS.MISSING_TAG || tagListNames.length <= 1) {
        return [0];
    }
    return tagListNames.map((_, index) => index);
}

function getFixType(violation: TransactionViolation, {canRemoveHold, canMarkAsCash, canEditCategory}: ViolationFixPermissions): ViolationFixType {
    const {name} = violation;
    // A field the user may not change is fixed on the full expense, since the save would leave it as it is.
    if (CATEGORY_VIOLATIONS.has(name)) {
        return canEditCategory ? VIOLATION_FIX_TYPE.CATEGORY : VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    // Marking the expense as cash and removing the hold are done on the full expense, so only an admin-only one is read-only.
    if (isPendingRTERViolation(violation) || (isBrokenConnectionViolation(violation) && canMarkAsCash) || (name === CONST.VIOLATIONS.HOLD && canRemoveHold)) {
        return VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    if (READ_ONLY_VIOLATIONS.has(name) || isBrokenConnectionViolation(violation)) {
        return VIOLATION_FIX_TYPE.READ_ONLY;
    }
    return VIOLATION_FIX_TYPE.OPEN_EXPENSE;
}

/**
 * Builds the fixes for one expense, in the order its violations came in. `violations` must already be the ones the
 * submitter is asked to review, and `tagListNames` are the names of the expense's policy's tag lists, in order.
 */
function getViolationFixes(violations: TransactionViolation[], tagListNames: string[], permissions: ViolationFixPermissions): ViolationFix[] {
    // A Map keeps the order keys were first added, which is the order the card lists its fixes.
    const fixesByKey = new Map<string, ViolationFix>();

    const addToFix = (key: string, createFix: () => ViolationFix, violation: TransactionViolation) => {
        const fix = fixesByKey.get(key) ?? createFix();
        fix.violations.push(violation);
        fixesByKey.set(key, fix);
    };

    for (const violation of violations) {
        if (TAG_VIOLATIONS.has(violation.name) && permissions.canEditTag) {
            for (const tagListIndex of getTagListIndexes(violation, tagListNames)) {
                // The server names only the first missing level, so each level's row gets its own name, as on the full expense.
                const levelViolation =
                    violation.name === CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED && Array.isArray(violation.data?.errorIndexes)
                        ? {...violation, data: {...violation.data, tagName: tagListNames.at(tagListIndex)}}
                        : violation;
                addToFix(`${VIOLATION_FIX_TYPE.TAG}_${tagListIndex}`, () => ({type: VIOLATION_FIX_TYPE.TAG, tagListIndex, violations: []}), levelViolation);
            }
            continue;
        }
        const type = getFixType(violation, permissions);
        addToFix(type, () => ({type, violations: []}), violation);
    }

    return [...fixesByKey.values()];
}

/** Whether a card offers a control for any of its fixes. A card with only read-only or open-the-expense fixes can only be skipped. */
function hasEditableFix(fixes: ViolationFix[]): boolean {
    return fixes.some((fix) => EDITABLE_FIX_TYPES.has(fix.type));
}

/**
 * Whether the category picked on the category row fixes every violation the row shows, so the row can stop showing
 * them. An empty category fixes none, and a category out of policy also needs the workspace to allow the new one.
 */
function isFixResolvedByValue(fix: ViolationFix, category: string | undefined, policyCategories: PolicyCategories | undefined): boolean {
    if (!category) {
        return false;
    }
    // Only the category validator runs, so the fields of the other validators stay empty.
    const params: ViolationFixParams = {category, tag: '', taxCode: undefined, policyCategories, policyTagLists: undefined, policyTaxRates: undefined, isMissingAttendees: false};
    return fix.violations.every((violation) => violation.name !== CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY || getIsViolationFixed(`${CONST.VIOLATIONS_PREFIX}${violation.name}`, params));
}

export default getViolationFixes;
export {hasEditableFix, isFixResolvedByValue, VIOLATION_FIX_TYPE};
export type {ViolationFix};
