/**
 * Helpers that turn a rule that Concierge generated from a description into the draft of a rule editor.
 */
import CONST from '@src/CONST';
import type {PolicyCategories, PolicyCategory} from '@src/types/onyx';
import type {GeneratedRuleType, GeneratedRuleValues} from '@src/types/onyx/GeneratedRule';

import type {CategoryFlagLimits} from '@selectors/Rule';
import type {OnyxEntry} from 'react-native-onyx';

import {getDecodedCategoryName} from './CategoryUtils';
import {hasFlagForReviewRuleForLegacyWrite} from './FlagForReviewRulesUtils';
import {categoryHasAnyRequireFieldsRule} from './RequireFieldsRulesUtils';

const GENERATED_RULE_TYPES = new Set<string>(Object.values(CONST.GENERATED_RULE.RULE_TYPE));

/** The values and the rule type that open the editor of a generated rule */
type GeneratedRuleDraft = {
    values: GeneratedRuleValues;
    ruleType: GeneratedRuleType;
};

/**
 * Why a generated rule cannot open its editor. `unsupported` is a rule type that the editor did not ask for, or that
 * this app version does not know. `CATEGORY_HAS_RULE` is a category that already has this kind of rule.
 */
type GeneratedRuleDraftError = typeof CONST.GENERATED_RULE.STATE.UNSUPPORTED | typeof CONST.GENERATED_RULE.DRAFT_ERROR.CATEGORY_HAS_RULE;

type GeneratedRuleDraftResult = {draft: GeneratedRuleDraft; error?: undefined} | {draft?: undefined; error: GeneratedRuleDraftError};

type GeneratedRuleDraftOptions = {
    policyCategories: OnyxEntry<PolicyCategories>;

    /** The rule type of the editor that asks for the rule. Without it, any known rule type is accepted. */
    ruleType?: GeneratedRuleType;

    /** Whether a new rule of the generated rule type can use the category */
    isCategoryEligible?: (category: PolicyCategory, generatedRuleType: GeneratedRuleType) => boolean;
};

/** Replaces the generated categories with the workspace's own spelling of them, and drops any the workspace has no enabled category for */
function getValuesWithPolicyCategories(values: GeneratedRuleValues, policyCategories: OnyxEntry<PolicyCategories>): GeneratedRuleValues {
    const {category, categoriesToMatch, ...rest} = values;
    // Decode each enabled category once instead of once per generated category. The first match wins, like Array.find.
    const policyCategoryNameByDecodedName = new Map<string, string>();
    for (const candidate of Object.values(policyCategories ?? {})) {
        if (!candidate.enabled) {
            continue;
        }
        const decodedName = getDecodedCategoryName(candidate.name);
        if (!policyCategoryNameByDecodedName.has(decodedName)) {
            policyCategoryNameByDecodedName.set(decodedName, candidate.name);
        }
    }
    const findPolicyCategoryName = (categoryName: string) => policyCategoryNameByDecodedName.get(getDecodedCategoryName(categoryName));
    const policyCategoryName = category ? findPolicyCategoryName(category) : undefined;
    return {
        ...rest,
        ...(policyCategoryName ? {category: policyCategoryName} : {}),
        ...(categoriesToMatch ? {categoriesToMatch: categoriesToMatch.flatMap((categoryName) => findPolicyCategoryName(categoryName) ?? [])} : {}),
    };
}

/** Returns whether a new rule of the generated rule type can use the category */
function isCategoryEligibleForGeneratedRule(category: PolicyCategory, generatedRuleType: GeneratedRuleType, categoryFlagLimits?: CategoryFlagLimits): boolean {
    switch (generatedRuleType) {
        case CONST.GENERATED_RULE.RULE_TYPE.REQUIRE_FIELDS:
            return !categoryHasAnyRequireFieldsRule(category);
        case CONST.GENERATED_RULE.RULE_TYPE.FLAG_FOR_REVIEW:
            return !hasFlagForReviewRuleForLegacyWrite(category, categoryFlagLimits);
        default:
            return true;
    }
}

/** Returns the draft that opens the editor of a generated rule, or the reason that the generated rule cannot open it */
function getGeneratedRuleDraft(
    generatedRuleType: GeneratedRuleType | undefined,
    generatedRuleValues: GeneratedRuleValues | undefined,
    {policyCategories, ruleType, isCategoryEligible}: GeneratedRuleDraftOptions,
): GeneratedRuleDraftResult {
    // Concierge picks the rule type itself. It can answer with a rule type other than `ruleType`, or with a rule type
    // that this app version does not know.
    const canApplyRuleType = ruleType ? generatedRuleType === ruleType : GENERATED_RULE_TYPES.has(generatedRuleType ?? '');
    if (!generatedRuleType || !canApplyRuleType) {
        return {error: CONST.GENERATED_RULE.STATE.UNSUPPORTED};
    }
    const values = getValuesWithPolicyCategories(generatedRuleValues ?? {}, policyCategories);
    const hasCategoryWithRule = [values.category, ...(values.categoriesToMatch ?? [])].some((categoryName) => {
        const policyCategory = categoryName ? policyCategories?.[categoryName] : undefined;
        return !!policyCategory && !!isCategoryEligible && !isCategoryEligible(policyCategory, generatedRuleType);
    });
    if (hasCategoryWithRule) {
        return {error: CONST.GENERATED_RULE.DRAFT_ERROR.CATEGORY_HAS_RULE};
    }
    return {draft: {values, ruleType: generatedRuleType}};
}

/** Returns whether the draft keeps every category that Concierge generated */
function doesDraftKeepGeneratedCategories(generatedRuleValues: GeneratedRuleValues | undefined, draftValues: GeneratedRuleValues): boolean {
    const isCategoryKept = !generatedRuleValues?.category || !!draftValues.category;
    return isCategoryKept && (generatedRuleValues?.categoriesToMatch?.length ?? 0) === (draftValues.categoriesToMatch?.length ?? 0);
}

export {doesDraftKeepGeneratedCategories, getGeneratedRuleDraft, isCategoryEligibleForGeneratedRule};
export type {GeneratedRuleDraft};
