/**
 * Helpers shared by the merchant rule importers: resolving imported names to what the workspace stores, and spotting
 * imported rules the workspace already has.
 */
import CONST from '@src/CONST';
import type {Policy, PolicyCategories, PolicyVendors, Rule} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import type {ExpenseDefaultFormValues} from './ExpenseDefaultRuleUtils';

import {getDecodedCategoryName} from './CategoryUtils';
import {getExpenseDefaultFormValues, getPolicyExpenseDefaultRules} from './ExpenseDefaultRuleUtils';
import {getMatchingVendors} from './PolicyUtils';

/**
 * Serializes the importable fields of a rule so identical rules can be detected. Used to skip imported rows that
 * would recreate a rule the policy already has (e.g. the same file imported twice) as well as duplicate rows within
 * the same file.
 */
function getMerchantRuleContentKey(formValues: Partial<ExpenseDefaultFormValues>): string {
    return JSON.stringify([
        formValues.matchType ?? CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS,
        formValues.merchantToMatch?.toLowerCase() ?? '',
        // An import can't set these conditions, but a rule the policy already has can carry them, and a rule
        // that matches on more than the row does is a different rule.
        formValues.categoriesToMatch ?? [],
        formValues.tagsToMatch ?? [],
        formValues.currenciesToMatch ?? [],
        formValues.taxRatesToMatch ?? [],
        formValues.submittersToMatch ?? [],
        formValues.merchantTypesToMatch ?? [],
        formValues.dateToMatch ?? null,
        formValues.dateMatchType ?? null,
        formValues.amountToMatch ?? null,
        formValues.amountMatchType ?? null,
        formValues.hasToMatch ?? [],
        formValues.hasMatchType ?? null,
        formValues.cardsToMatch ?? [],
        formValues.reimbursableToMatch ?? null,
        formValues.billableToMatch ?? null,
        formValues.merchant ?? '',
        formValues.category ?? '',
        formValues.tag ?? '',
        formValues.comment ?? '',
        formValues.amount ?? null,
        formValues.tax ?? null,
        formValues.reimbursable ?? null,
        formValues.billable ?? null,
        formValues.vendorID ?? null,
    ]);
}

function isFailedAddition(rule: Rule): boolean {
    return rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && !isEmptyObject(rule.errors);
}

/**
 * The content keys of the policy's rules, which seed an import's duplicate check. Rules the editor can't represent have no key, and rules
 * being deleted or whose addition the server rejected don't count as existing.
 */
function getExistingMerchantRuleContentKeys(rules: OnyxCollection<Rule>, policy: OnyxEntry<Policy>): Set<string> {
    return new Set(
        getPolicyExpenseDefaultRules(rules, policy?.id, true)
            .filter(({rule}) => !isFailedAddition(rule))
            .map(({rule}) => getExpenseDefaultFormValues(rule, policy))
            .filter((formValues) => !!formValues)
            .map(getMerchantRuleContentKey),
    );
}

/**
 * Policy category names are stored HTML-encoded while imported cells are plain text, so imported cells are
 * matched against decoded names and resolved back to the stored name the rule must reference.
 */
function buildImportedCategoryLookup(policyCategories: OnyxEntry<PolicyCategories>): Map<string, string> {
    const lookup = new Map<string, string>();
    for (const category of Object.values(policyCategories ?? {})) {
        if (!category.enabled || category.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        lookup.set(getDecodedCategoryName(category.name).toLowerCase(), category.name);
    }
    return lookup;
}

/**
 * A spreadsheet author knows vendors by name, but a rule stores the active integration's external vendorID, so
 * imported cells are matched against a trimmed, case-insensitive name lookup. A name shared by more than one
 * active vendor maps to `null` so the importer treats it as ambiguous instead of guessing which one was meant.
 */
function buildImportedVendorLookup(policy: OnyxEntry<Policy>, policyVendors?: OnyxEntry<PolicyVendors>): Map<string, string | null> {
    const lookup = new Map<string, string | null>();
    for (const vendor of getMatchingVendors(policy)) {
        if (policyVendors?.[vendor.id]?.enabled === false) {
            continue;
        }
        const normalizedName = vendor.name.trim().toLowerCase();
        lookup.set(normalizedName, lookup.has(normalizedName) ? null : vendor.id);
    }
    return lookup;
}

export {buildImportedCategoryLookup, buildImportedVendorLookup, getExistingMerchantRuleContentKeys, getMerchantRuleContentKey};
