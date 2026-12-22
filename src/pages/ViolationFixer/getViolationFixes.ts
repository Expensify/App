import type {MileageRate} from '@libs/DistanceRequestUtils';
/**
 * Maps a flagged expense's violations to the fixes its violation fixer card offers. Each fix groups the violations
 * that one control resolves, so two violations on the category show one picker.
 */
import {isBrokenConnectionViolation, isPendingRTERViolation} from '@libs/TransactionUtils';
import type ViolationFixParams from '@libs/Violations/types';
import {getIsViolationFixed} from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import type {PolicyCategories, PolicyTagLists, TaxRates, TransactionViolation} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

const VIOLATION_FIX_TYPE = {
    CATEGORY: 'category',
    TAG: 'tag',
    TAX: 'tax',
    DISTANCE_RATE: 'distanceRate',
    DESCRIPTION: 'description',
    DATE: 'date',
    AMOUNT: 'amount',
    SCANNED_AMOUNT: 'scannedAmount',
    SCANNED_DATE: 'scannedDate',
    ATTENDEES: 'attendees',
    RECEIPT: 'receipt',
    DUPLICATE: 'duplicate',
    MARK_AS_CASH: 'markAsCash',
    REMOVE_HOLD: 'removeHold',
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

    /** For a duplicate fix, the other expenses this one duplicates */
    duplicateTransactionIDs?: string[];
};

const CATEGORY_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.MISSING_CATEGORY, CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY, CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]);
const TAG_VIOLATIONS = new Set<string>([
    CONST.VIOLATIONS.MISSING_TAG,
    CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
    CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED,
    CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED,
]);
const TAX_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.TAX_OUT_OF_POLICY, CONST.VIOLATIONS.TAX_REQUIRED]);
const DISTANCE_RATE_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY, CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE]);
const LIMIT_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.OVER_LIMIT, CONST.VIOLATIONS.OVER_CATEGORY_LIMIT, CONST.VIOLATIONS.PER_DAY_LIMIT, CONST.VIOLATIONS.OVER_TRIP_LIMIT]);
const RECEIPT_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.RECEIPT_REQUIRED, CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED, CONST.VIOLATIONS.CASH_EXPENSE_WITH_NO_RECEIPT]);

/** Violations the submitter can't resolve, so they can only skip the card. A hold or broken card connection the user may clear is the exception. */
const READ_ONLY_VIOLATIONS = new Set<string>([CONST.VIOLATIONS.HOLD, CONST.VIOLATIONS.COMPANY_CARD_REQUIRED, CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT]);

/** The fix types the card offers a control for. The rest only explain the violation. */
const EDITABLE_FIX_TYPES = new Set<ViolationFixType>([
    VIOLATION_FIX_TYPE.CATEGORY,
    VIOLATION_FIX_TYPE.TAG,
    VIOLATION_FIX_TYPE.TAX,
    VIOLATION_FIX_TYPE.DISTANCE_RATE,
    VIOLATION_FIX_TYPE.DESCRIPTION,
    VIOLATION_FIX_TYPE.DATE,
    VIOLATION_FIX_TYPE.AMOUNT,
    VIOLATION_FIX_TYPE.SCANNED_AMOUNT,
    VIOLATION_FIX_TYPE.SCANNED_DATE,
    VIOLATION_FIX_TYPE.ATTENDEES,
    VIOLATION_FIX_TYPE.RECEIPT,
    VIOLATION_FIX_TYPE.DUPLICATE,
    VIOLATION_FIX_TYPE.MARK_AS_CASH,
    VIOLATION_FIX_TYPE.REMOVE_HOLD,
]);

/**
 * Fix types that share a field with another, so they group under it. An expense over a limit whose amount also differs
 * from the scan gets one amount field, and the same goes for the date.
 */
const SHARED_FIELD_FIX_TYPES: Partial<Record<ViolationFixType, ViolationFixType>> = {
    [VIOLATION_FIX_TYPE.SCANNED_AMOUNT]: VIOLATION_FIX_TYPE.AMOUNT,
    [VIOLATION_FIX_TYPE.SCANNED_DATE]: VIOLATION_FIX_TYPE.DATE,
};

/** Violations that a picked value only fixes when the policy allows it: enabled, and for a distance rate, valid on the expense's date */
const POLICY_CHECKED_VIOLATIONS = new Set<string>([
    CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY,
    CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
    CONST.VIOLATIONS.TAX_OUT_OF_POLICY,
    CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
    CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
]);

/** What the current user may do to the expense, decided by the same rules as the full expense's actions */
type ViolationFixPermissions = {
    canRemoveHold: boolean;

    /** Whether the user may mark the expense as cash to clear a broken card connection */
    canMarkAsCash: boolean;

    /** Whether the user may pick another rate for the expense, which only a distance expense has */
    canPickDistanceRate: boolean;

    canEditAmount: boolean;

    /** Whether the user may pick a tax rate. A distance expense takes its tax from its rate. */
    canPickTax: boolean;

    /** Whether the user may delete a tax the workspace no longer allows, which a distance expense allows too */
    canDeleteTax: boolean;

    canEditCategory: boolean;
    canEditTag: boolean;
    canEditDescription: boolean;

    /** Whether the user may change the date, which fixes a date in the future, too old or edited away from the scan */
    canEditDate: boolean;

    canEditAttendees: boolean;
    canEditReceipt: boolean;
};

type PolicyLists = {
    policyCategories?: PolicyCategories;
    policyTagLists?: PolicyTagLists;
    policyTaxRates?: TaxRates;
    mileageRates?: Record<string, MileageRate>;

    /** The expense's date, which a distance rate must be valid on */
    expenseDate?: string;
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

function getFixType(
    violation: TransactionViolation,
    {
        canRemoveHold,
        canMarkAsCash,
        canPickDistanceRate,
        canEditAmount,
        canPickTax,
        canDeleteTax,
        canEditCategory,
        canEditDescription,
        canEditDate,
        canEditAttendees,
        canEditReceipt,
    }: ViolationFixPermissions,
): ViolationFixType {
    const {name} = violation;
    // A field the user may not change is fixed on the full expense, since the save would leave it as it is.
    if (CATEGORY_VIOLATIONS.has(name)) {
        return canEditCategory ? VIOLATION_FIX_TYPE.CATEGORY : VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    // A tax the workspace no longer allows can be deleted even where no rate can be picked.
    if (TAX_VIOLATIONS.has(name) && (canPickTax || (name === CONST.VIOLATIONS.TAX_OUT_OF_POLICY && canDeleteTax))) {
        return VIOLATION_FIX_TYPE.TAX;
    }
    // A per diem rate is out of policy the same way, but only a distance expense has a rate list to pick from.
    if (DISTANCE_RATE_VIOLATIONS.has(name) && canPickDistanceRate) {
        return VIOLATION_FIX_TYPE.DISTANCE_RATE;
    }
    if (name === CONST.VIOLATIONS.MISSING_COMMENT) {
        return canEditDescription ? VIOLATION_FIX_TYPE.DESCRIPTION : VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    if (name === CONST.VIOLATIONS.FUTURE_DATE || name === CONST.VIOLATIONS.MAX_AGE) {
        return canEditDate ? VIOLATION_FIX_TYPE.DATE : VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    // Without an editable amount the card still takes a reason for the limit.
    if (LIMIT_VIOLATIONS.has(name)) {
        return VIOLATION_FIX_TYPE.AMOUNT;
    }
    if (name === CONST.VIOLATIONS.MODIFIED_AMOUNT) {
        return violation.data?.type === CONST.MODIFIED_AMOUNT_VIOLATION_DATA.SMARTSCAN && canEditAmount ? VIOLATION_FIX_TYPE.SCANNED_AMOUNT : VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    if (name === CONST.VIOLATIONS.MODIFIED_DATE) {
        return canEditDate ? VIOLATION_FIX_TYPE.SCANNED_DATE : VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    // Adding attendees splits the amount across more people, which brings it under a per-person limit.
    if (name === CONST.VIOLATIONS.MISSING_ATTENDEES || name === CONST.VIOLATIONS.OVER_LIMIT_ATTENDEE) {
        return canEditAttendees ? VIOLATION_FIX_TYPE.ATTENDEES : VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    if (RECEIPT_VIOLATIONS.has(name)) {
        return canEditReceipt ? VIOLATION_FIX_TYPE.RECEIPT : VIOLATION_FIX_TYPE.OPEN_EXPENSE;
    }
    if (name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION) {
        return VIOLATION_FIX_TYPE.DUPLICATE;
    }
    if (isPendingRTERViolation(violation) || (isBrokenConnectionViolation(violation) && canMarkAsCash)) {
        return VIOLATION_FIX_TYPE.MARK_AS_CASH;
    }
    if (name === CONST.VIOLATIONS.HOLD && canRemoveHold) {
        return VIOLATION_FIX_TYPE.REMOVE_HOLD;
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
        addToFix(
            SHARED_FIELD_FIX_TYPES[type] ?? type,
            () => ({
                type,
                violations: [],
                ...(type === VIOLATION_FIX_TYPE.DUPLICATE && {duplicateTransactionIDs: violation.data?.duplicates ?? []}),
            }),
            violation,
        );
    }

    return [...fixesByKey.values()];
}

/** Whether a card offers a control for any of its fixes. A card with only read-only or open-the-expense fixes can only be skipped. */
function hasEditableFix(fixes: ViolationFix[]): boolean {
    return fixes.some((fix) => EDITABLE_FIX_TYPES.has(fix.type));
}

/**
 * Whether the value picked on a category, tag, tax or distance rate row fixes every violation the row shows, so the
 * row can stop showing them. An empty value fixes none, and an out-of-policy violation also needs the policy to allow it.
 */
function isFixResolvedByValue(fix: ViolationFix, value: string | undefined, policyLists: PolicyLists): boolean {
    if (!value) {
        return false;
    }
    // A row only holds violations of its own field, so only the validator for that field reads the value.
    const params: ViolationFixParams = {
        category: value,
        tag: value,
        taxCode: value,
        policyCategories: policyLists.policyCategories,
        policyTagLists: policyLists.policyTagLists,
        policyTaxRates: policyLists.policyTaxRates,
        isMissingAttendees: false,
        mileageRate: policyLists.mileageRates?.[value],
        expenseDate: policyLists.expenseDate,
    };
    return fix.violations.every((violation) => !POLICY_CHECKED_VIOLATIONS.has(violation.name) || getIsViolationFixed(`${CONST.VIOLATIONS_PREFIX}${violation.name}`, params));
}

export default getViolationFixes;
export {hasEditableFix, isFixResolvedByValue, VIOLATION_FIX_TYPE};
export type {ViolationFix};
