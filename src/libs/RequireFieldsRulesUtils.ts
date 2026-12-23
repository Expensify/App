import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {TableData} from '@components/Table';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type PolicyData from '@hooks/usePolicyData/types';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {RequireFieldsRuleForm, RequireFieldsRuleSettingFieldKey} from '@src/types/form/RequireFieldsRuleForm';
import INPUT_IDS from '@src/types/form/RequireFieldsRuleForm';
import type {Policy, PolicyCategories, PolicyCategory} from '@src/types/onyx';
import type {GeneratedRuleValues} from '@src/types/onyx/GeneratedRule';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type {RequireFieldAction, RequireFieldActionField} from '@src/types/onyx/RequireFieldRules';
import type Rule from '@src/types/onyx/Rule';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {OnboardingTaskCompletionOnyxData} from './actions/Task';
import type {RequireFieldsPendingFieldKey} from './PolicyRulesUtils';
import type {RequireFieldRuleWithID} from './RequireFieldRuleUtils';

import {
    removePolicyCategoryItemizedReceiptsRequired,
    removePolicyCategoryReceiptsRequired,
    setPolicyCategoryAttendeesRequired,
    setPolicyCategoryDescriptionRequired,
    setPolicyCategoryItemizedReceiptsRequired,
    setPolicyCategoryReceiptsAndItemizedReceiptRequired,
    setPolicyCategoryReceiptsRequired,
} from './actions/Policy/Category';
import {setDraftRequireFieldsRule} from './actions/User';
import {getDecodedCategoryName} from './CategoryUtils';
import {
    isPendingDeleteOrUpdate,
    isWaiveReceiptThreshold,
    hasExplicitAmountLimit as hasExplicitReceiptThreshold,
    isDescriptionRequiredForCategory,
    isAttendeesRequiredForCategory,
    isReceiptRequireOverrideForCategory,
    isItemizedReceiptRequireOverrideForCategory,
    isReceiptWaivedForCategory,
    isItemizedReceiptWaivedForCategory,
    categoryHasAnyRequireFieldsRule,
} from './PolicyRulesUtils';
import {
    getCategoryRequireFieldRules,
    getRequireFieldRuleActions,
    getRequireFieldRuleAmountThreshold,
    getRequireFieldRuleCategoryGroups,
    getRequireFieldRuleFields,
} from './RequireFieldRuleUtils';

const REQUIRE_FIELDS_SETTING_FIELD_KEYS = [INPUT_IDS.DESCRIPTION_SETTING, INPUT_IDS.ATTENDEES_SETTING, INPUT_IDS.RECEIPT_SETTING, INPUT_IDS.ITEMIZED_RECEIPT_SETTING] as const;

type RequireFieldsRuleType = DeepValueOf<typeof CONST.REQUIRE_FIELDS_RULE_TYPES>;
type FieldRequirementsDirection = DeepValueOf<typeof CONST.FIELD_REQUIREMENTS_DIRECTION>;

type RequireFieldsTableItem = TableData & {
    ruleID: string;
    categoryName: string;
    typeLabel: string;
    conditionText: string;
    ruleDescription: string;
    searchTokens: string[];
    pendingAction?: PendingAction;
    action: () => void;
};

function getDescriptionSettingFromCategory(category: PolicyCategory | undefined): FieldRequirementsDirection {
    if (!category) {
        return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
    }

    return isDescriptionRequiredForCategory(category) ? CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE : CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
}

function getAttendeesSettingFromCategory(category: PolicyCategory | undefined): FieldRequirementsDirection {
    if (!category) {
        return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
    }

    return isAttendeesRequiredForCategory(category) ? CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE : CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
}

function getReceiptSettingFromCategory(category: PolicyCategory | undefined): FieldRequirementsDirection {
    if (!category) {
        return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
    }

    if (isReceiptRequireOverrideForCategory(category)) {
        return CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE;
    }

    return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
}

function getItemizedReceiptSettingFromCategory(category: PolicyCategory | undefined): FieldRequirementsDirection {
    if (!category) {
        return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
    }

    if (isItemizedReceiptRequireOverrideForCategory(category)) {
        return CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE;
    }

    return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
}

function getRequireFieldsFormFromCategory(category: PolicyCategory | undefined): Partial<RequireFieldsRuleForm> {
    return {
        [INPUT_IDS.DESCRIPTION_SETTING]: getDescriptionSettingFromCategory(category),
        [INPUT_IDS.ATTENDEES_SETTING]: getAttendeesSettingFromCategory(category),
        [INPUT_IDS.RECEIPT_SETTING]: getReceiptSettingFromCategory(category),
        [INPUT_IDS.ITEMIZED_RECEIPT_SETTING]: getItemizedReceiptSettingFromCategory(category),
    };
}

function getEffectiveRequireFieldsRuleForm(category: PolicyCategory | undefined, form: Partial<RequireFieldsRuleForm>): RequireFieldsRuleForm {
    const categoryForm = getRequireFieldsFormFromCategory(category);

    return {
        [INPUT_IDS.CATEGORY]: form[INPUT_IDS.CATEGORY] ?? '',
        [INPUT_IDS.DESCRIPTION_SETTING]: form[INPUT_IDS.DESCRIPTION_SETTING] ?? categoryForm[INPUT_IDS.DESCRIPTION_SETTING] ?? CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE,
        [INPUT_IDS.ATTENDEES_SETTING]: form[INPUT_IDS.ATTENDEES_SETTING] ?? categoryForm[INPUT_IDS.ATTENDEES_SETTING] ?? CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE,
        [INPUT_IDS.RECEIPT_SETTING]: form[INPUT_IDS.RECEIPT_SETTING] ?? categoryForm[INPUT_IDS.RECEIPT_SETTING] ?? CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE,
        [INPUT_IDS.ITEMIZED_RECEIPT_SETTING]:
            form[INPUT_IDS.ITEMIZED_RECEIPT_SETTING] ?? categoryForm[INPUT_IDS.ITEMIZED_RECEIPT_SETTING] ?? CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE,
    };
}

function hasExplicitReceiptWaiveIntentForCategory(
    category: PolicyCategory | undefined,
    setting: FieldRequirementsDirection,
    wasFieldTouched: boolean,
    isWaived: (category: PolicyCategory) => boolean,
): boolean {
    if (!wasFieldTouched || setting !== CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE) {
        return false;
    }

    // Category may not be loaded yet for a newly selected name; still treat as waive intent.
    if (!category) {
        return true;
    }

    // Already waived — selecting Don't require again is a no-op.
    return !isWaived(category);
}

function hasReceiptSettingsChanged(
    category: PolicyCategory | undefined,
    effectiveForm: RequireFieldsRuleForm,
    initialForm: Partial<RequireFieldsRuleForm>,
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>,
): boolean {
    if (hasClearedRequireFieldsSetting(category, INPUT_IDS.RECEIPT_SETTING, clearedFields) || hasClearedRequireFieldsSetting(category, INPUT_IDS.ITEMIZED_RECEIPT_SETTING, clearedFields)) {
        return true;
    }

    if (!clearedFields?.has(INPUT_IDS.RECEIPT_SETTING) && effectiveForm[INPUT_IDS.RECEIPT_SETTING] !== initialForm[INPUT_IDS.RECEIPT_SETTING]) {
        return true;
    }

    if (!clearedFields?.has(INPUT_IDS.ITEMIZED_RECEIPT_SETTING) && effectiveForm[INPUT_IDS.ITEMIZED_RECEIPT_SETTING] !== initialForm[INPUT_IDS.ITEMIZED_RECEIPT_SETTING]) {
        return true;
    }

    return (
        hasExplicitReceiptWaiveIntentForCategory(category, effectiveForm[INPUT_IDS.RECEIPT_SETTING], !!touchedFields?.has(INPUT_IDS.RECEIPT_SETTING), isReceiptWaivedForCategory) ||
        hasExplicitReceiptWaiveIntentForCategory(
            category,
            effectiveForm[INPUT_IDS.ITEMIZED_RECEIPT_SETTING],
            !!touchedFields?.has(INPUT_IDS.ITEMIZED_RECEIPT_SETTING),
            isItemizedReceiptWaivedForCategory,
        )
    );
}

function hasClearedRequireFieldsSetting(category: PolicyCategory | undefined, fieldKey: RequireFieldsRuleSettingFieldKey, clearedFields?: Set<RequireFieldsRuleSettingFieldKey>): boolean {
    return !!clearedFields?.has(fieldKey) && getActiveFieldRequirementsDirection(category, fieldKey) !== undefined;
}

function hasRequireFieldsRuleChanges(
    category: PolicyCategory | undefined,
    effectiveForm: RequireFieldsRuleForm,
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>,
): boolean {
    const initialForm = getRequireFieldsFormFromCategory(category);
    const settingFieldKeys = [INPUT_IDS.DESCRIPTION_SETTING, INPUT_IDS.ATTENDEES_SETTING, INPUT_IDS.RECEIPT_SETTING, INPUT_IDS.ITEMIZED_RECEIPT_SETTING] as const;

    if (settingFieldKeys.some((fieldKey) => hasClearedRequireFieldsSetting(category, fieldKey, clearedFields))) {
        return true;
    }

    // Compare against the category snapshot so Require → Don't require is always a real edit.
    // (Do not key this off touchedFields alone — a seeded edit form already holds the prior Require value.)
    if (!clearedFields?.has(INPUT_IDS.DESCRIPTION_SETTING) && effectiveForm[INPUT_IDS.DESCRIPTION_SETTING] !== initialForm[INPUT_IDS.DESCRIPTION_SETTING]) {
        return true;
    }

    if (!clearedFields?.has(INPUT_IDS.ATTENDEES_SETTING) && effectiveForm[INPUT_IDS.ATTENDEES_SETTING] !== initialForm[INPUT_IDS.ATTENDEES_SETTING]) {
        return true;
    }

    return hasReceiptSettingsChanged(category, effectiveForm, initialForm, touchedFields, clearedFields);
}

type ReceiptOverrideTarget = number | undefined;

function getReceiptOverrideTarget(currentValue: number | null | undefined, setting: FieldRequirementsDirection): ReceiptOverrideTarget {
    if (setting === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE) {
        if (isWaiveReceiptThreshold(currentValue) || !hasExplicitReceiptThreshold(currentValue)) {
            return 0;
        }

        return undefined;
    }

    if (!isWaiveReceiptThreshold(currentValue)) {
        return CONST.DISABLED_MAX_EXPENSE_VALUE;
    }

    return undefined;
}

function isReceiptOverrideValue(value: ReceiptOverrideTarget): value is number {
    return typeof value === 'number';
}

function shouldApplyReceiptFieldSetting(
    fieldKey: typeof INPUT_IDS.RECEIPT_SETTING | typeof INPUT_IDS.ITEMIZED_RECEIPT_SETTING,
    category: PolicyCategory | undefined,
    effectiveForm: RequireFieldsRuleForm,
    initialForm: Partial<RequireFieldsRuleForm>,
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>,
): boolean {
    if (clearedFields?.has(fieldKey)) {
        return false;
    }

    const setting = effectiveForm[fieldKey];
    const initialSetting = initialForm[fieldKey];

    if (setting !== initialSetting) {
        return true;
    }

    const isWaived = fieldKey === INPUT_IDS.RECEIPT_SETTING ? isReceiptWaivedForCategory : isItemizedReceiptWaivedForCategory;

    return hasExplicitReceiptWaiveIntentForCategory(category, setting, !!touchedFields?.has(fieldKey), isWaived);
}

function applyRequireFieldsReceiptSettings(
    policyData: PolicyData,
    categoryName: string,
    category: PolicyCategory | undefined,
    effectiveForm: RequireFieldsRuleForm,
    initialForm: Partial<RequireFieldsRuleForm>,
    isVendorMatchingBetaEnabled: boolean | undefined,
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const receiptSetting = effectiveForm[INPUT_IDS.RECEIPT_SETTING];
    const itemizedReceiptSetting = effectiveForm[INPUT_IDS.ITEMIZED_RECEIPT_SETTING];
    const shouldApplyReceiptSetting = shouldApplyReceiptFieldSetting(INPUT_IDS.RECEIPT_SETTING, category, effectiveForm, initialForm, touchedFields, clearedFields);
    const shouldApplyItemizedReceiptSetting = shouldApplyReceiptFieldSetting(INPUT_IDS.ITEMIZED_RECEIPT_SETTING, category, effectiveForm, initialForm, touchedFields, clearedFields);

    let receiptTarget = shouldApplyReceiptSetting ? getReceiptOverrideTarget(category?.maxAmountNoReceipt, receiptSetting) : undefined;
    let itemizedTarget = shouldApplyItemizedReceiptSetting ? getReceiptOverrideTarget(category?.maxAmountNoItemizedReceipt, itemizedReceiptSetting) : undefined;

    if (shouldApplyReceiptSetting && receiptTarget === CONST.DISABLED_MAX_EXPENSE_VALUE && itemizedTarget === undefined && !isWaiveReceiptThreshold(category?.maxAmountNoItemizedReceipt)) {
        itemizedTarget = CONST.DISABLED_MAX_EXPENSE_VALUE;
    }

    if (
        shouldApplyItemizedReceiptSetting &&
        itemizedReceiptSetting === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE &&
        itemizedTarget === 0 &&
        receiptTarget !== 0 &&
        category?.maxAmountNoReceipt !== 0
    ) {
        receiptTarget = 0;
    }

    if (isReceiptOverrideValue(receiptTarget) && isReceiptOverrideValue(itemizedTarget)) {
        setPolicyCategoryReceiptsAndItemizedReceiptRequired(policyData, categoryName, receiptTarget, itemizedTarget, isVendorMatchingBetaEnabled, reviewWorkspaceSettingsTaskData, rules);
        return;
    }

    // Drained to {} after the first write so this save's optimistic task tick fires exactly once, even though it can trigger two API.write calls below.
    let remainingTaskData = reviewWorkspaceSettingsTaskData;

    if (isReceiptOverrideValue(receiptTarget)) {
        setPolicyCategoryReceiptsRequired(policyData, categoryName, receiptTarget, isVendorMatchingBetaEnabled, remainingTaskData, rules);
        remainingTaskData = {};
    }

    if (isReceiptOverrideValue(itemizedTarget)) {
        setPolicyCategoryItemizedReceiptsRequired(policyData, categoryName, itemizedTarget, isVendorMatchingBetaEnabled, remainingTaskData, rules);
    }
}

function saveRequireFieldsRule(
    policyData: PolicyData,
    form: RequireFieldsRuleForm,
    isVendorMatchingBetaEnabled: boolean | undefined,
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const categoryName = form[INPUT_IDS.CATEGORY];
    if (!categoryName || !policyData.policy?.id) {
        return;
    }

    const policyCategories = policyData.categories;
    // What the editor opened on, so a requirement the category object does not carry is still compared against.
    const category = getRequireFieldsCategoryFromRules(policyCategories?.[categoryName], getCategoryRequireFieldRules(rules, policyData.policy.id, categoryName));
    const initialForm = getRequireFieldsFormFromCategory(category);
    const effectiveForm = getEffectiveRequireFieldsRuleForm(category, form);
    // Drained to {} after the first write so this save's optimistic task tick fires exactly once, even though it can trigger up to five API.write calls below.
    let remainingTaskData = reviewWorkspaceSettingsTaskData;

    if (hasClearedRequireFieldsSetting(category, INPUT_IDS.DESCRIPTION_SETTING, clearedFields)) {
        setPolicyCategoryDescriptionRequired(policyData.policy.id, categoryName, false, policyCategories, remainingTaskData, rules);
        remainingTaskData = {};
    } else if (!clearedFields?.has(INPUT_IDS.DESCRIPTION_SETTING) && effectiveForm[INPUT_IDS.DESCRIPTION_SETTING] !== initialForm[INPUT_IDS.DESCRIPTION_SETTING]) {
        setPolicyCategoryDescriptionRequired(
            policyData.policy.id,
            categoryName,
            effectiveForm[INPUT_IDS.DESCRIPTION_SETTING] === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE,
            policyCategories,
            remainingTaskData,
            rules,
        );
        remainingTaskData = {};
    }

    if (hasClearedRequireFieldsSetting(category, INPUT_IDS.ATTENDEES_SETTING, clearedFields)) {
        setPolicyCategoryAttendeesRequired(policyData.policy.id, categoryName, false, policyCategories, remainingTaskData, rules);
        remainingTaskData = {};
    } else if (!clearedFields?.has(INPUT_IDS.ATTENDEES_SETTING) && effectiveForm[INPUT_IDS.ATTENDEES_SETTING] !== initialForm[INPUT_IDS.ATTENDEES_SETTING]) {
        setPolicyCategoryAttendeesRequired(
            policyData.policy.id,
            categoryName,
            effectiveForm[INPUT_IDS.ATTENDEES_SETTING] === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE,
            policyCategories,
            remainingTaskData,
            rules,
        );
        remainingTaskData = {};
    }

    if (hasClearedRequireFieldsSetting(category, INPUT_IDS.RECEIPT_SETTING, clearedFields)) {
        removePolicyCategoryReceiptsRequired(policyData, categoryName, isVendorMatchingBetaEnabled, remainingTaskData, rules);
        remainingTaskData = {};
    }

    if (hasClearedRequireFieldsSetting(category, INPUT_IDS.ITEMIZED_RECEIPT_SETTING, clearedFields)) {
        removePolicyCategoryItemizedReceiptsRequired(policyData, categoryName, isVendorMatchingBetaEnabled, remainingTaskData, rules);
        remainingTaskData = {};
    }

    if (hasReceiptSettingsChanged(category, effectiveForm, initialForm, touchedFields, clearedFields)) {
        applyRequireFieldsReceiptSettings(
            policyData,
            categoryName,
            category,
            effectiveForm,
            initialForm,
            isVendorMatchingBetaEnabled,
            touchedFields,
            clearedFields,
            remainingTaskData,
            rules,
        );
    }
}

function deleteRequireFieldsRule(
    policyData: PolicyData,
    categoryName: string,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    if (!categoryName || !policyData.policy?.id) {
        return;
    }

    const policyID = policyData.policy.id;
    const policyCategories = policyData.categories;
    const category = policyCategories?.[categoryName];

    if (!category) {
        return;
    }

    // The row is built from the rules, so a requirement the category object no longer carries still shows and still
    // has to go. Reading both means the delete covers what the row listed, whichever of the two it came from.
    const ruleFields = new Set(getCategoryRequireFieldRules(rules, policyID, categoryName, true).flatMap(({rule}) => getRequireFieldRuleFields(rule)));

    // Drained to {} after the first write so this delete's optimistic task tick fires exactly once, even though it can trigger up to four API.write calls below.
    let remainingTaskData = reviewWorkspaceSettingsTaskData;

    if (isDescriptionRequiredForCategory(category) || ruleFields.has(CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT)) {
        setPolicyCategoryDescriptionRequired(policyID, categoryName, false, policyCategories, remainingTaskData, rules);
        remainingTaskData = {};
    }

    if (isAttendeesRequiredForCategory(category) || ruleFields.has(CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES)) {
        setPolicyCategoryAttendeesRequired(policyID, categoryName, false, policyCategories, remainingTaskData, rules);
        remainingTaskData = {};
    }

    if (isReceiptRequireOverrideForCategory(category) || isReceiptWaivedForCategory(category) || ruleFields.has(CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT)) {
        removePolicyCategoryReceiptsRequired(policyData, categoryName, isVendorMatchingBetaEnabled, remainingTaskData, rules);
        remainingTaskData = {};
    }

    if (isItemizedReceiptRequireOverrideForCategory(category) || isItemizedReceiptWaivedForCategory(category) || ruleFields.has(CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT)) {
        removePolicyCategoryItemizedReceiptsRequired(policyData, categoryName, isVendorMatchingBetaEnabled, remainingTaskData, rules);
    }
}

function getRequireFieldsRuleDescription(
    translate: LocaleContextProps['translate'],
    ruleType: RequireFieldsRuleType,
    amount: number | undefined,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    policyCurrency: string,
    direction: FieldRequirementsDirection = CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE,
): string {
    if (direction === CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE) {
        switch (ruleType) {
            case CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_RECEIPTS_OVER:
                return translate('workspace.rules.requireFieldsTable.doNotRequireReceipt');
            case CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ITEMIZED_RECEIPTS_OVER:
                return translate('workspace.rules.requireFieldsTable.doNotRequireItemizedReceipt');
            default:
                return '';
        }
    }

    switch (ruleType) {
        case CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_DESCRIPTION:
            return translate('workspace.rules.requireFieldsTable.requireDescription');
        case CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ATTENDEES:
            return translate('workspace.rules.requireFieldsTable.requireAttendees');
        case CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_RECEIPTS_OVER:
            if (amount === 0) {
                return translate('workspace.rules.requireFieldsTable.requireReceipt');
            }
            return translate('workspace.rules.requireFieldsTable.requireReceiptOver', convertToDisplayString(amount ?? 0, policyCurrency));
        case CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ITEMIZED_RECEIPTS_OVER:
            if (amount === 0) {
                return translate('workspace.rules.requireFieldsTable.requireItemizedReceipt');
            }
            return translate('workspace.rules.requireFieldsTable.requireItemizedReceiptOver', convertToDisplayString(amount ?? 0, policyCurrency));
        default:
            return '';
    }
}

function getRequireFieldsPendingFieldKeys(category: PolicyCategory): RequireFieldsPendingFieldKey[] {
    const pendingFields = category.pendingFields;
    const fieldKeys: RequireFieldsPendingFieldKey[] = [];

    if (pendingFields?.areCommentsRequired) {
        fieldKeys.push('areCommentsRequired');
    }

    if (pendingFields?.areAttendeesRequired) {
        fieldKeys.push('areAttendeesRequired');
    }

    if (pendingFields?.maxAmountNoReceipt && (hasExplicitReceiptThreshold(category.maxAmountNoReceipt) || isWaiveReceiptThreshold(category.maxAmountNoReceipt))) {
        fieldKeys.push('maxAmountNoReceipt');
    }

    if (pendingFields?.maxAmountNoItemizedReceipt && (hasExplicitReceiptThreshold(category.maxAmountNoItemizedReceipt) || isWaiveReceiptThreshold(category.maxAmountNoItemizedReceipt))) {
        fieldKeys.push('maxAmountNoItemizedReceipt');
    }

    return fieldKeys;
}

function getRequireFieldsPendingActionForCategory(category: PolicyCategory): PendingAction | undefined {
    const fieldKeys = getRequireFieldsPendingFieldKeys(category);
    const pendingActions = fieldKeys.map((field) => category.pendingFields?.[field]).filter((pendingAction): pendingAction is PendingAction => !!pendingAction);

    if (pendingActions.length === 0) {
        return undefined;
    }

    // Clearing description/attendees (or a receipt override) marks that field as DELETE, but the
    // category row should only be treated as a full rule delete when nothing else remains.
    // Otherwise the table hides the row online and it looks like the rule was deleted + recreated.
    const hasRemainingRequireFieldsRule = categoryHasAnyRequireFieldsRule(category);
    const isFullRuleDelete = !hasRemainingRequireFieldsRule && pendingActions.every((pendingAction) => pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

    if (isFullRuleDelete) {
        return CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    }

    if (pendingActions.some((pendingAction) => isPendingDeleteOrUpdate(pendingAction))) {
        return CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
    }

    return pendingActions.at(0);
}

function getRequireFieldsRuleValidationError(
    form: RequireFieldsRuleForm | null | undefined,
    category: PolicyCategory | undefined,
    translate: LocaleContextProps['translate'],
    isEditing: boolean,
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>,
): string {
    if (!form?.[INPUT_IDS.CATEGORY]) {
        return translate('workspace.rules.requireFieldsRule.confirmErrorCategory');
    }

    if (isEditing) {
        return '';
    }

    // Description/attendees "Don't require" only clears a required flag and cannot create a
    // waive rule. Require a selection that would actually persist (Require, or a receipt waive).
    const effectiveForm = getEffectiveRequireFieldsRuleForm(category, form);
    if (!hasRequireFieldsRuleChanges(category, effectiveForm, touchedFields, clearedFields)) {
        return translate('workspace.rules.requireFieldsRule.confirmErrorDoNotRequireField');
    }

    return '';
}

function formatRequireFieldsRuleDescriptions(descriptions: string[]): string {
    if (descriptions.length === 0) {
        return '';
    }

    const [first, ...rest] = descriptions;
    const capitalizedFirst = first.charAt(0).toUpperCase() + first.slice(1);
    const lowercasedRest = rest.map((description) => description.charAt(0).toLowerCase() + description.slice(1));

    return [capitalizedFirst, ...lowercasedRest].join(', ');
}

/** The rule type each `RequireField` action maps onto, which is what names the row's description. */
const RULE_TYPE_BY_REQUIRE_FIELD = {
    [CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT]: CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_DESCRIPTION,
    [CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES]: CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ATTENDEES,
    [CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT]: CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_RECEIPTS_OVER,
    [CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT]: CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ITEMIZED_RECEIPTS_OVER,
} as const satisfies Record<RequireFieldActionField, RequireFieldsRuleType>;

/** The category field each requirement is stored in while the per-category commands are what writes them back. */
const CATEGORY_FIELD_BY_REQUIRE_FIELD = {
    [CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT]: 'areCommentsRequired',
    [CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES]: 'areAttendeesRequired',
    [CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT]: 'maxAmountNoReceipt',
    [CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT]: 'maxAmountNoItemizedReceipt',
} as const satisfies Record<RequireFieldActionField, RequireFieldsPendingFieldKey>;

/** The order a category's requirements read in, so a row stays the same however the collection hands its rules back. */
const REQUIRE_FIELD_DESCRIPTION_ORDER: RequireFieldActionField[] = [
    CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT,
    CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT,
    CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT,
    CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES,
];

/**
 * What a category's rules require, one entry per field.
 *
 * A row whose every rule is going still describes what is leaving, so the strikethrough has something to strike out.
 * Otherwise a requirement on its way out is not what the category requires, and the rule replacing it is.
 */
function getRequireFieldsRequirementsByField(rules: RequireFieldRuleWithID[]): Map<RequireFieldActionField, {action: RequireFieldAction; rule: Rule}> {
    const requirementsByField = new Map<RequireFieldActionField, {action: RequireFieldAction; rule: Rule}>();
    const isEveryRuleLeaving = getRequireFieldsRulesPendingAction(rules) === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

    for (const {rule} of rules) {
        if (!isEveryRuleLeaving && rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }

        for (const action of getRequireFieldRuleActions(rule)) {
            if (requirementsByField.has(action.field)) {
                continue;
            }
            requirementsByField.set(action.field, {action, rule});
        }
    }

    return requirementsByField;
}

/**
 * A category as its rules describe it, in the shape the requirement predicates already read.
 *
 * The tab lists what the rules say, so the editor opens on them too. Reading the category object instead would miss a
 * requirement the backfill has written as a rule without mirroring it back onto the category.
 */
function getRequireFieldsCategoryFromRules(category: PolicyCategory | undefined, rules: RequireFieldRuleWithID[]): PolicyCategory | undefined {
    if (!category) {
        return undefined;
    }

    const pendingFields: PolicyCategory['pendingFields'] = {...category.pendingFields};
    const projectedCategory: PolicyCategory = {
        ...category,
        areCommentsRequired: false,
        areAttendeesRequired: false,
        maxAmountNoReceipt: null,
        maxAmountNoItemizedReceipt: null,
        pendingFields,
    };

    // The rules own these four fields here, so whatever the category object still says about them is dropped before
    // the rules are read in.
    for (const categoryField of Object.values(CATEGORY_FIELD_BY_REQUIRE_FIELD)) {
        delete pendingFields[categoryField];
    }

    for (const [field, {action, rule}] of getRequireFieldsRequirementsByField(rules)) {
        // No amount comparison means the requirement starts at the first cent, which the category object spells as 0.
        const receiptAmount = action.value === false ? CONST.DISABLED_MAX_EXPENSE_VALUE : (getRequireFieldRuleAmountThreshold(rule) ?? 0);

        switch (field) {
            case CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT:
                projectedCategory.areCommentsRequired = action.value !== false;
                break;
            case CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES:
                projectedCategory.areAttendeesRequired = action.value !== false;
                break;
            case CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT:
                projectedCategory.maxAmountNoReceipt = receiptAmount;
                break;
            case CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT:
                projectedCategory.maxAmountNoItemizedReceipt = receiptAmount;
                break;
            default:
                break;
        }

        pendingFields[CATEGORY_FIELD_BY_REQUIRE_FIELD[field]] = rule.pendingAction ?? undefined;
    }

    return projectedCategory;
}

/** The requirements a category's rules spell out, one description per field they name. */
function getRequireFieldsRuleDescriptionsForRules(
    rules: RequireFieldRuleWithID[],
    translate: LocaleContextProps['translate'],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    policyCurrency: string,
): string[] {
    return [...getRequireFieldsRequirementsByField(rules).values()]
        .sort((first, second) => REQUIRE_FIELD_DESCRIPTION_ORDER.indexOf(first.action.field) - REQUIRE_FIELD_DESCRIPTION_ORDER.indexOf(second.action.field))
        .flatMap(({action, rule}) => {
            const direction = action.value === false ? CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE : CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE;
            // No amount comparison means the requirement applies from the first cent, which the descriptions spell as 0.
            const amountThreshold = getRequireFieldRuleAmountThreshold(rule) ?? 0;
            const description = getRequireFieldsRuleDescription(translate, RULE_TYPE_BY_REQUIRE_FIELD[action.field], amountThreshold, convertToDisplayString, policyCurrency, direction);

            // Only the receipt fields have a workspace-wide requirement to opt out of, so a waive on anything else
            // describes nothing.
            return description ? [description] : [];
        });
}

/**
 * The pending state a category's row shows.
 *
 * A delete only counts once every rule behind the row is going, since one requirement leaving still leaves the row
 * with the rest of them.
 */
function getRequireFieldsRulesPendingAction(rules: RequireFieldRuleWithID[]): PendingAction | undefined {
    const pendingActions = rules.map(({rule}) => rule.pendingAction);

    if (pendingActions.length > 0 && pendingActions.every((pendingAction) => pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)) {
        return CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    }

    return pendingActions.find((pendingAction) => !!pendingAction && pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
}

function createRequireFieldsTableItem({
    policyID,
    categoryName,
    category,
    rules,
    translate,
    convertToDisplayString,
    policyCurrency,
    onNavigate,
}: {
    policyID: string;
    categoryName: string;
    category: PolicyCategory | undefined;
    rules: RequireFieldRuleWithID[];
    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    policyCurrency: string;
    onNavigate: (route: Route) => void;
}): RequireFieldsTableItem {
    const decodedCategoryName = getDecodedCategoryName(categoryName);
    const typeLabel = translate('workspace.rules.requireFieldsTable.typeLabel');
    const conditionText = translate('workspace.rules.requireFieldsTable.conditionCategoryIs', decodedCategoryName);

    const pendingAction = getRequireFieldsRulesPendingAction(rules);
    const isPendingDelete = pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

    const ruleDescriptions = getRequireFieldsRuleDescriptionsForRules(rules, translate, convertToDisplayString, policyCurrency);
    const ruleDescription = formatRequireFieldsRuleDescriptions(ruleDescriptions);

    return {
        keyForList: categoryName,
        ruleID: categoryName,
        categoryName,
        typeLabel,
        conditionText,
        ruleDescription,
        // The Type column reads "Require" now, but the rules are still called field requirements everywhere else, so
        // the old name stays searchable rather than making admins learn the column's shorthand to find a row.
        searchTokens: [decodedCategoryName, ruleDescription, typeLabel, translate('workspace.rules.requireFieldsRule.title'), ...ruleDescriptions],
        pendingAction,
        disabled: isPendingDelete,
        // Seeding here rather than only in the editor keeps a draft left behind by another category's row from
        // deciding what this one saves.
        action: () => {
            setDraftRequireFieldsRule({
                [INPUT_IDS.CATEGORY]: categoryName,
                ...getRequireFieldsFormFromCategory(getRequireFieldsCategoryFromRules(category, rules)),
            });
            onNavigate(ROUTES.RULES_REQUIRE_FIELDS_RULE_EDIT.getRoute(policyID, categoryName));
        },
    };
}

function getRequireFieldsTableData({
    policy,
    policyCategories,
    rules,
    translate,
    convertToDisplayString,
    localeCompare,
    isOffline,
    onNavigate,
}: {
    policy: Policy | undefined;
    policyCategories: PolicyCategories | undefined;
    rules: OnyxCollection<Rule> | undefined;
    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    localeCompare: LocaleContextProps['localeCompare'];
    isOffline: boolean;
    onNavigate: (route: Route) => void;
}): RequireFieldsTableItem[] {
    if (!policy?.id || !policyCategories) {
        return [];
    }

    const policyID = policy.id;
    const policyCurrency = policy.outputCurrency ?? CONST.CURRENCY.USD;

    return (
        getRequireFieldRuleCategoryGroups(rules, policyID)
            // A rule naming no category, or one naming a category that is gone or turned off, has no row to sit in
            // while the per-category commands are what writes these settings back.
            .filter(({categoryName}) => !!policyCategories[categoryName]?.enabled)
            .map(({categoryName, rules: categoryRules}) => ({
                categoryName,
                rules: isOffline ? categoryRules : categoryRules.filter(({rule}) => rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
            }))
            .filter(({rules: categoryRules}) => categoryRules.length > 0)
            .map(({categoryName, rules: categoryRules}) =>
                createRequireFieldsTableItem({
                    policyID,
                    categoryName,
                    category: policyCategories[categoryName],
                    rules: categoryRules,
                    translate,
                    convertToDisplayString,
                    policyCurrency,
                    onNavigate,
                }),
            )
            .filter((item) => !!item.ruleDescription)
            .sort((first, second) => localeCompare(first.conditionText, second.conditionText))
    );
}

type RequireFieldsRuleBackToRouteParams = {
    policyID: string;
    isEditing: boolean;
    categoryName?: string;
};

function getRequireFieldsRuleBackToRoute({policyID, isEditing, categoryName}: RequireFieldsRuleBackToRouteParams): Route {
    if (isEditing && categoryName) {
        return ROUTES.RULES_REQUIRE_FIELDS_RULE_EDIT.getRoute(policyID, categoryName);
    }

    // Create from Rules tab must stay on /new without ?categoryName=, otherwise goBack remounts
    // and locks category. Category-scoped create locks the field so this picker is not opened.
    return ROUTES.RULES_REQUIRE_FIELDS_RULE_NEW.getRoute(policyID);
}

function getRequireFieldsFieldSettingUpdate(
    fieldKey: RequireFieldsRuleSettingFieldKey,
    setting: FieldRequirementsDirection,
): {
    formUpdate: Partial<RequireFieldsRuleForm>;
    touchedFieldKeys: RequireFieldsRuleSettingFieldKey[];
} {
    if (fieldKey === INPUT_IDS.ITEMIZED_RECEIPT_SETTING && setting === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE) {
        return {
            formUpdate: {
                [INPUT_IDS.ITEMIZED_RECEIPT_SETTING]: CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE,
                [INPUT_IDS.RECEIPT_SETTING]: CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE,
            },
            touchedFieldKeys: [INPUT_IDS.ITEMIZED_RECEIPT_SETTING, INPUT_IDS.RECEIPT_SETTING],
        };
    }

    if (fieldKey === INPUT_IDS.RECEIPT_SETTING && setting === CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE) {
        return {
            formUpdate: {
                [INPUT_IDS.RECEIPT_SETTING]: CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE,
                [INPUT_IDS.ITEMIZED_RECEIPT_SETTING]: CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE,
            },
            touchedFieldKeys: [INPUT_IDS.RECEIPT_SETTING, INPUT_IDS.ITEMIZED_RECEIPT_SETTING],
        };
    }

    return {
        formUpdate: {[fieldKey]: setting},
        touchedFieldKeys: [fieldKey],
    };
}

/** Returns the require fields draft for generated values, and the setting fields that the generated settings change */
function getRequireFieldsDraftFromGeneratedValues(values: GeneratedRuleValues): {draft: GeneratedRuleValues; touchedFieldKeys: Set<RequireFieldsRuleSettingFieldKey>} {
    let draft = values;
    const touchedFieldKeys = new Set<RequireFieldsRuleSettingFieldKey>();
    for (const fieldKey of REQUIRE_FIELDS_SETTING_FIELD_KEYS) {
        const setting = values[fieldKey];
        if (setting === undefined) {
            continue;
        }
        const update = getRequireFieldsFieldSettingUpdate(fieldKey, setting);
        draft = {...draft, ...update.formUpdate};
        for (const touchedFieldKey of update.touchedFieldKeys) {
            touchedFieldKeys.add(touchedFieldKey);
        }
    }
    return {draft, touchedFieldKeys};
}

/**
 * Direction currently applied on the category for this field, or undefined when there is no override.
 * Unlike getRequireFieldsFormFromCategory, unset fields stay undefined instead of defaulting to Don't require.
 */
function getActiveFieldRequirementsDirection(category: PolicyCategory | undefined, fieldKey: RequireFieldsRuleSettingFieldKey): FieldRequirementsDirection | undefined {
    if (!category) {
        return undefined;
    }

    switch (fieldKey) {
        case INPUT_IDS.DESCRIPTION_SETTING:
            return isDescriptionRequiredForCategory(category) ? CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE : undefined;
        case INPUT_IDS.ATTENDEES_SETTING:
            return isAttendeesRequiredForCategory(category) ? CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE : undefined;
        case INPUT_IDS.RECEIPT_SETTING:
            if (isReceiptRequireOverrideForCategory(category)) {
                return CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE;
            }
            if (isReceiptWaivedForCategory(category)) {
                return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
            }
            return undefined;
        case INPUT_IDS.ITEMIZED_RECEIPT_SETTING:
            if (isItemizedReceiptRequireOverrideForCategory(category)) {
                return CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE;
            }
            if (isItemizedReceiptWaivedForCategory(category)) {
                return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
            }
            return undefined;
        default:
            return undefined;
    }
}

type RequireFieldsDisplayedSettingParams = {
    fieldKey: RequireFieldsRuleSettingFieldKey;
    category: PolicyCategory | undefined;
    effectiveForm: RequireFieldsRuleForm | undefined;
    /** Raw draft form; used when the edit draft was reassigned to another category. */
    rawForm?: Partial<RequireFieldsRuleForm> | null;
    /** Route category being edited; differs from rawForm.category after a category change. */
    originalCategoryName?: string;
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>;
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>;
    isEditing: boolean;
};

/**
 * Description and Attendees are stored as booleans, so "Don't require" is indistinguishable from having no
 * override and there is no third state to deselect back to. Receipt fields do have one — no override at all,
 * meaning the policy-level receipt requirement still applies — so only those can be cleared.
 */
function canClearRequireFieldsField(fieldKey: RequireFieldsRuleSettingFieldKey): boolean {
    return fieldKey === INPUT_IDS.RECEIPT_SETTING || fieldKey === INPUT_IDS.ITEMIZED_RECEIPT_SETTING;
}

function getRequireFieldsDisplayedSetting({
    fieldKey,
    category,
    effectiveForm,
    rawForm,
    originalCategoryName,
    touchedFields,
    clearedFields,
    isEditing,
}: RequireFieldsDisplayedSettingParams): FieldRequirementsDirection | undefined {
    const displayedSetting = ((): FieldRequirementsDirection | undefined => {
        if (clearedFields?.has(fieldKey)) {
            return undefined;
        }

        if (touchedFields?.has(fieldKey)) {
            return effectiveForm?.[fieldKey];
        }

        // After changing category on edit, the draft holds the preserved rule settings and may
        // remount without local touched state — read those explicit draft values directly.
        if (isEditing && originalCategoryName && rawForm?.[INPUT_IDS.CATEGORY] && rawForm[INPUT_IDS.CATEGORY] !== originalCategoryName) {
            return rawForm[fieldKey];
        }

        if (isEditing) {
            return getActiveFieldRequirementsDirection(category, fieldKey);
        }

        return undefined;
    })();

    // A missing value on a boolean-backed field means Don't require, so show it selected rather than
    // leaving the toggle blank. Receipt fields keep a blank state for "no override".
    if (displayedSetting === undefined && !canClearRequireFieldsField(fieldKey)) {
        return CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
    }

    return displayedSetting;
}

/**
 * Field keys to clear when deselecting the current displayed direction.
 * Mirrors the forward coupling in getRequireFieldsFieldSettingUpdate.
 */
function getRequireFieldsFieldClearKeys(fieldKey: RequireFieldsRuleSettingFieldKey, direction: FieldRequirementsDirection | undefined): RequireFieldsRuleSettingFieldKey[] {
    if (fieldKey === INPUT_IDS.ITEMIZED_RECEIPT_SETTING && direction === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE) {
        return [INPUT_IDS.ITEMIZED_RECEIPT_SETTING, INPUT_IDS.RECEIPT_SETTING];
    }

    if (fieldKey === INPUT_IDS.RECEIPT_SETTING && direction === CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE) {
        return [INPUT_IDS.RECEIPT_SETTING, INPUT_IDS.ITEMIZED_RECEIPT_SETTING];
    }

    return [fieldKey];
}

function isRequireFieldsFieldCouplingDisabled(
    fieldKey: RequireFieldsRuleSettingFieldKey,
    effectiveForm: RequireFieldsRuleForm | undefined,
    category: PolicyCategory | undefined,
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    isEditing = false,
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>,
): boolean {
    const displayedSettingParams = {category, effectiveForm, touchedFields, clearedFields, isEditing};

    if (fieldKey === INPUT_IDS.RECEIPT_SETTING) {
        return getRequireFieldsDisplayedSetting({...displayedSettingParams, fieldKey: INPUT_IDS.ITEMIZED_RECEIPT_SETTING}) === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE;
    }

    if (fieldKey === INPUT_IDS.ITEMIZED_RECEIPT_SETTING) {
        return getRequireFieldsDisplayedSetting({...displayedSettingParams, fieldKey: INPUT_IDS.RECEIPT_SETTING}) === CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
    }

    return false;
}

type RequireFieldsFieldCouplingTooltipKey = 'receiptDisabledWhenItemizedRequired' | 'itemizedDisabledWhenReceiptWaived';

/**
 * Name this coupling tooltip is dismissed under in the dismissed-product-training NVP, so dismissing it once
 * keeps it dismissed for later rules instead of only for the current mount.
 */
const REQUIRE_FIELDS_COUPLING_TOOLTIP_NAMES: Record<RequireFieldsFieldCouplingTooltipKey, ValueOf<typeof CONST.PRODUCT_TRAINING_TOOLTIP_NAMES>> = {
    receiptDisabledWhenItemizedRequired: CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.REQUIRE_FIELDS_RULE_RECEIPT_COUPLING_TOOLTIP,
    itemizedDisabledWhenReceiptWaived: CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.REQUIRE_FIELDS_RULE_ITEMIZED_RECEIPT_COUPLING_TOOLTIP,
};

function getRequireFieldsFieldCouplingTooltipKey(
    fieldKey: RequireFieldsRuleSettingFieldKey,
    effectiveForm: RequireFieldsRuleForm | undefined,
    category: PolicyCategory | undefined,
    touchedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    isEditing = false,
    clearedFields?: Set<RequireFieldsRuleSettingFieldKey>,
    // Fields the user toggled directly — not ones marked touched only to preserve a draft
    // after a category change (those would otherwise flash the educational tooltip).
    couplingInteractionFields?: Set<RequireFieldsRuleSettingFieldKey>,
): RequireFieldsFieldCouplingTooltipKey | undefined {
    if (!isRequireFieldsFieldCouplingDisabled(fieldKey, effectiveForm, category, touchedFields, isEditing, clearedFields)) {
        return undefined;
    }

    // Keep the control locked from existing category state, but only teach after the user
    // causes the coupling — otherwise edit opens (or a category reassignment remounts) with
    // a tooltip immediately.
    if (fieldKey === INPUT_IDS.RECEIPT_SETTING && couplingInteractionFields?.has(INPUT_IDS.ITEMIZED_RECEIPT_SETTING)) {
        return 'receiptDisabledWhenItemizedRequired';
    }

    if (fieldKey === INPUT_IDS.ITEMIZED_RECEIPT_SETTING && couplingInteractionFields?.has(INPUT_IDS.RECEIPT_SETTING)) {
        return 'itemizedDisabledWhenReceiptWaived';
    }

    return undefined;
}

export {
    REQUIRE_FIELDS_SETTING_FIELD_KEYS,
    canClearRequireFieldsField,
    categoryHasAnyRequireFieldsRule,
    deleteRequireFieldsRule,
    REQUIRE_FIELDS_COUPLING_TOOLTIP_NAMES,
    formatRequireFieldsRuleDescriptions,
    getActiveFieldRequirementsDirection,
    getEffectiveRequireFieldsRuleForm,
    getRequireFieldsDisplayedSetting,
    getRequireFieldsFieldClearKeys,
    getRequireFieldsFieldCouplingTooltipKey,
    getRequireFieldsDraftFromGeneratedValues,
    getRequireFieldsFieldSettingUpdate,
    getRequireFieldsCategoryFromRules,
    getRequireFieldsFormFromCategory,
    getRequireFieldsPendingActionForCategory,
    getRequireFieldsRuleBackToRoute,
    getRequireFieldsRuleDescriptionsForRules,
    getRequireFieldsRulesPendingAction,
    getRequireFieldsRuleValidationError,
    getRequireFieldsTableData,
    hasRequireFieldsRuleChanges,
    isRequireFieldsFieldCouplingDisabled,
    saveRequireFieldsRule,
};
export type {FieldRequirementsDirection, RequireFieldsTableItem};
