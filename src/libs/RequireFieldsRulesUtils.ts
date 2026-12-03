import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {TableData} from '@components/Table';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type PolicyData from '@hooks/usePolicyData/types';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {RequireFieldsRuleForm, RequireFieldsRuleSettingFieldKey} from '@src/types/form/RequireFieldsRuleForm';
import INPUT_IDS from '@src/types/form/RequireFieldsRuleForm';
import type {Policy, PolicyCategory} from '@src/types/onyx';
import type {GeneratedRuleValues} from '@src/types/onyx/GeneratedRule';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type {RequireFieldActionField, RequireFieldRule} from '@src/types/onyx/RequireFieldRules';
import type Rule from '@src/types/onyx/Rule';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {OnboardingTaskCompletionOnyxData} from './actions/Task';
import type {RequireFieldsPendingFieldKey} from './PolicyRulesUtils';

import {
    removePolicyCategoryItemizedReceiptsRequired,
    removePolicyCategoryReceiptsRequired,
    setPolicyCategoryAttendeesRequired,
    setPolicyCategoryDescriptionRequired,
    setPolicyCategoryItemizedReceiptsRequired,
    setPolicyCategoryReceiptsAndItemizedReceiptRequired,
    setPolicyCategoryReceiptsRequired,
} from './actions/Policy/Category';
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
import {getPolicyRequireFieldRules, getRequireFieldRuleAmountThreshold, getRequireFieldRuleCategories, getRequireFieldRuleFields} from './RequireFieldRuleUtils';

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

function hasReceiptSettingsChanged(category: PolicyCategory | undefined, effectiveForm: RequireFieldsRuleForm): boolean {
    return (
        getReceiptOverrideTarget(category?.maxAmountNoReceipt, effectiveForm[INPUT_IDS.RECEIPT_SETTING]) !== undefined ||
        getReceiptOverrideTarget(category?.maxAmountNoItemizedReceipt, effectiveForm[INPUT_IDS.ITEMIZED_RECEIPT_SETTING]) !== undefined
    );
}

function hasRequireFieldsRuleChanges(category: PolicyCategory | undefined, effectiveForm: RequireFieldsRuleForm): boolean {
    const initialForm = getRequireFieldsFormFromCategory(category);

    return (
        effectiveForm[INPUT_IDS.DESCRIPTION_SETTING] !== initialForm[INPUT_IDS.DESCRIPTION_SETTING] ||
        effectiveForm[INPUT_IDS.ATTENDEES_SETTING] !== initialForm[INPUT_IDS.ATTENDEES_SETTING] ||
        hasReceiptSettingsChanged(category, effectiveForm)
    );
}

/** Marks a receipt override that has to be deleted rather than written to a new amount. */
const REMOVE_RECEIPT_OVERRIDE = 'remove';

type ReceiptOverrideTarget = number | typeof REMOVE_RECEIPT_OVERRIDE | undefined;

/**
 * The write a field's direction implies, or undefined when the category already matches it.
 * Require keeps an existing threshold and otherwise starts at 0, since the amount is edited on its own page.
 */
function getReceiptOverrideTarget(currentValue: number | null | undefined, setting: FieldRequirementsDirection): ReceiptOverrideTarget {
    if (setting === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE) {
        return hasExplicitReceiptThreshold(currentValue) ? undefined : 0;
    }

    return currentValue === null || currentValue === undefined ? undefined : REMOVE_RECEIPT_OVERRIDE;
}

function isReceiptOverrideValue(value: ReceiptOverrideTarget): value is number {
    return typeof value === 'number';
}

function applyRequireFieldsReceiptSettings(
    policyData: PolicyData,
    categoryName: string,
    category: PolicyCategory | undefined,
    effectiveForm: RequireFieldsRuleForm,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const receiptTarget = getReceiptOverrideTarget(category?.maxAmountNoReceipt, effectiveForm[INPUT_IDS.RECEIPT_SETTING]);
    const itemizedTarget = getReceiptOverrideTarget(category?.maxAmountNoItemizedReceipt, effectiveForm[INPUT_IDS.ITEMIZED_RECEIPT_SETTING]);

    if (isReceiptOverrideValue(receiptTarget) && isReceiptOverrideValue(itemizedTarget)) {
        setPolicyCategoryReceiptsAndItemizedReceiptRequired(policyData, categoryName, receiptTarget, itemizedTarget, isVendorMatchingBetaEnabled, reviewWorkspaceSettingsTaskData);
        return;
    }

    // Drained to {} after the first write so this save's optimistic task tick fires exactly once, even though it can trigger two API.write calls below.
    let remainingTaskData = reviewWorkspaceSettingsTaskData;

    if (isReceiptOverrideValue(receiptTarget)) {
        setPolicyCategoryReceiptsRequired(policyData, categoryName, receiptTarget, isVendorMatchingBetaEnabled, remainingTaskData);
        remainingTaskData = {};
    } else if (receiptTarget === REMOVE_RECEIPT_OVERRIDE) {
        removePolicyCategoryReceiptsRequired(policyData, categoryName, isVendorMatchingBetaEnabled, remainingTaskData);
        remainingTaskData = {};
    }

    if (isReceiptOverrideValue(itemizedTarget)) {
        setPolicyCategoryItemizedReceiptsRequired(policyData, categoryName, itemizedTarget, isVendorMatchingBetaEnabled, remainingTaskData);
    } else if (itemizedTarget === REMOVE_RECEIPT_OVERRIDE) {
        removePolicyCategoryItemizedReceiptsRequired(policyData, categoryName, isVendorMatchingBetaEnabled, remainingTaskData);
    }
}

function saveRequireFieldsRule(
    policyData: PolicyData,
    form: RequireFieldsRuleForm,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const categoryName = form[INPUT_IDS.CATEGORY];
    if (!categoryName || !policyData.policy?.id) {
        return;
    }

    const policyCategories = policyData.categories;
    const category = policyCategories?.[categoryName];
    const initialForm = getRequireFieldsFormFromCategory(category);
    const effectiveForm = getEffectiveRequireFieldsRuleForm(category, form);
    // Drained to {} after the first write so this save's optimistic task tick fires exactly once, even though it can trigger up to four API.write calls below.
    let remainingTaskData = reviewWorkspaceSettingsTaskData;

    if (effectiveForm[INPUT_IDS.DESCRIPTION_SETTING] !== initialForm[INPUT_IDS.DESCRIPTION_SETTING]) {
        setPolicyCategoryDescriptionRequired(
            policyData.policy.id,
            categoryName,
            effectiveForm[INPUT_IDS.DESCRIPTION_SETTING] === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE,
            policyCategories,
            remainingTaskData,
        );
        remainingTaskData = {};
    }

    if (effectiveForm[INPUT_IDS.ATTENDEES_SETTING] !== initialForm[INPUT_IDS.ATTENDEES_SETTING]) {
        setPolicyCategoryAttendeesRequired(
            policyData.policy.id,
            categoryName,
            effectiveForm[INPUT_IDS.ATTENDEES_SETTING] === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE,
            policyCategories,
            remainingTaskData,
        );
        remainingTaskData = {};
    }

    applyRequireFieldsReceiptSettings(policyData, categoryName, category, effectiveForm, isVendorMatchingBetaEnabled, remainingTaskData);
}

function deleteRequireFieldsRule(
    policyData: PolicyData,
    categoryName: string,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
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

    // Drained to {} after the first write so this delete's optimistic task tick fires exactly once, even though it can trigger up to four API.write calls below.
    let remainingTaskData = reviewWorkspaceSettingsTaskData;

    if (isDescriptionRequiredForCategory(category)) {
        setPolicyCategoryDescriptionRequired(policyID, categoryName, false, policyCategories, remainingTaskData);
        remainingTaskData = {};
    }

    if (isAttendeesRequiredForCategory(category)) {
        setPolicyCategoryAttendeesRequired(policyID, categoryName, false, policyCategories, remainingTaskData);
        remainingTaskData = {};
    }

    if (isReceiptRequireOverrideForCategory(category) || isReceiptWaivedForCategory(category)) {
        removePolicyCategoryReceiptsRequired(policyData, categoryName, isVendorMatchingBetaEnabled, remainingTaskData);
        remainingTaskData = {};
    }

    if (isItemizedReceiptRequireOverrideForCategory(category) || isItemizedReceiptWaivedForCategory(category)) {
        removePolicyCategoryItemizedReceiptsRequired(policyData, categoryName, isVendorMatchingBetaEnabled, remainingTaskData);
    }
}

function getRequireFieldsRuleDescription(
    translate: LocaleContextProps['translate'],
    ruleType: RequireFieldsRuleType,
    amount: number | undefined,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    policyCurrency: string,
): string {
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

function getRequireFieldsRuleValidationError(form: RequireFieldsRuleForm | null | undefined, category: PolicyCategory | undefined, translate: LocaleContextProps['translate']): string {
    if (!form?.[INPUT_IDS.CATEGORY]) {
        return translate('workspace.rules.requireFieldsRule.confirmErrorCategory');
    }

    // A rule is the set of fields it requires, so one with nothing required has nothing to store.
    const effectiveForm = getEffectiveRequireFieldsRuleForm(category, form);
    if (!REQUIRE_FIELDS_SETTING_FIELD_KEYS.some((fieldKey) => effectiveForm[fieldKey] === CONST.FIELD_REQUIREMENTS_DIRECTION.REQUIRE)) {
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

function getRequireFieldsRuleDescriptionsForCategory(
    category: PolicyCategory,
    translate: LocaleContextProps['translate'],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    policyCurrency: string,
    shouldIncludePendingDeleteFields = false,
): string[] {
    const descriptions: string[] = [];

    if (isDescriptionRequiredForCategory(category, shouldIncludePendingDeleteFields)) {
        descriptions.push(getRequireFieldsRuleDescription(translate, CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_DESCRIPTION, undefined, convertToDisplayString, policyCurrency));
    }

    if (isReceiptRequireOverrideForCategory(category, shouldIncludePendingDeleteFields)) {
        descriptions.push(
            getRequireFieldsRuleDescription(
                translate,
                CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_RECEIPTS_OVER,
                category.maxAmountNoReceipt ?? undefined,
                convertToDisplayString,
                policyCurrency,
            ),
        );
    }

    if (isItemizedReceiptRequireOverrideForCategory(category, shouldIncludePendingDeleteFields)) {
        descriptions.push(
            getRequireFieldsRuleDescription(
                translate,
                CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ITEMIZED_RECEIPTS_OVER,
                category.maxAmountNoItemizedReceipt ?? undefined,
                convertToDisplayString,
                policyCurrency,
            ),
        );
    }

    if (isAttendeesRequiredForCategory(category, shouldIncludePendingDeleteFields)) {
        descriptions.push(getRequireFieldsRuleDescription(translate, CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ATTENDEES, undefined, convertToDisplayString, policyCurrency));
    }

    return descriptions;
}

/** The rule type each `RequireField` action maps onto, which is what names the row's description. */
const RULE_TYPE_BY_REQUIRE_FIELD = {
    [CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT]: CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_DESCRIPTION,
    [CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES]: CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ATTENDEES,
    [CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT]: CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_RECEIPTS_OVER,
    [CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT]: CONST.REQUIRE_FIELDS_RULE_TYPES.REQUIRE_ITEMIZED_RECEIPTS_OVER,
} as const satisfies Record<RequireFieldActionField, RequireFieldsRuleType>;

function createRequireFieldsTableItem({
    policyID,
    ruleID,
    rule,
    translate,
    convertToDisplayString,
    policyCurrency,
    onNavigate,
}: {
    policyID: string;
    ruleID: string;
    rule: Rule & RequireFieldRule;
    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    policyCurrency: string;
    onNavigate: (route: Route) => void;
}): RequireFieldsTableItem {
    const categoryNames = getRequireFieldRuleCategories(rule);
    const decodedCategoryNames = categoryNames.map(getDecodedCategoryName);
    // No amount comparison means the requirement applies from the first cent, which the descriptions spell as 0.
    const amountThreshold = getRequireFieldRuleAmountThreshold(rule) ?? 0;
    const typeLabel = translate('workspace.rules.requireFieldsTable.typeLabel');

    // A rule that names no category applies to every expense on the workspace, so it has no condition to show.
    const conditionText = decodedCategoryNames.length > 0 ? translate('workspace.rules.requireFieldsTable.conditionCategoryIs', decodedCategoryNames.join(', ')) : '';

    const ruleDescriptions = getRequireFieldRuleFields(rule).map((field) =>
        getRequireFieldsRuleDescription(translate, RULE_TYPE_BY_REQUIRE_FIELD[field], amountThreshold, convertToDisplayString, policyCurrency),
    );
    const ruleDescription = formatRequireFieldsRuleDescriptions(ruleDescriptions);

    return {
        keyForList: ruleID,
        ruleID,
        categoryName: categoryNames.at(0) ?? '',
        typeLabel,
        conditionText,
        ruleDescription,
        // The Type column reads "Require" now, but the rules are still called field requirements everywhere else, so
        // the old name stays searchable rather than making admins learn the column's shorthand to find a row.
        searchTokens: [...decodedCategoryNames, ruleDescription, typeLabel, translate('workspace.rules.requireFieldsRule.title'), ...ruleDescriptions],
        pendingAction: rule.pendingAction,
        disabled: rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        action: () => onNavigate(ROUTES.RULES_REQUIRE_FIELDS_RULE_EDIT.getRoute(policyID, ruleID)),
    };
}

function getRequireFieldsTableData({
    policy,
    rules,
    translate,
    convertToDisplayString,
    localeCompare,
    isOffline,
    onNavigate,
}: {
    policy: Policy | undefined;
    rules: OnyxCollection<Rule> | undefined;
    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    localeCompare: LocaleContextProps['localeCompare'];
    isOffline: boolean;
    onNavigate: (route: Route) => void;
}): RequireFieldsTableItem[] {
    if (!policy?.id) {
        return [];
    }

    const policyID = policy.id;
    const policyCurrency = policy.outputCurrency ?? CONST.CURRENCY.USD;

    return getPolicyRequireFieldRules(rules, policyID)
        .filter(({rule}) => isOffline || rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
        .map(({ruleID, rule}) =>
            createRequireFieldsTableItem({
                policyID,
                ruleID,
                rule,
                translate,
                convertToDisplayString,
                policyCurrency,
                onNavigate,
            }),
        )
        .filter((item) => !!item.ruleDescription)
        .sort((first, second) => localeCompare(first.conditionText, second.conditionText));
}

type RequireFieldsRuleBackToRouteParams = {
    policyID: string;
    isEditing: boolean;
    ruleID?: string;
};

function getRequireFieldsRuleBackToRoute({policyID, isEditing, ruleID}: RequireFieldsRuleBackToRouteParams): Route {
    if (isEditing && ruleID) {
        return ROUTES.RULES_REQUIRE_FIELDS_RULE_EDIT.getRoute(policyID, ruleID);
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

type RequireFieldsDisplayedSettingParams = {
    fieldKey: RequireFieldsRuleSettingFieldKey;
    category: PolicyCategory | undefined;
    effectiveForm: RequireFieldsRuleForm | undefined;
};

function getRequireFieldsDisplayedSetting({fieldKey, category, effectiveForm}: RequireFieldsDisplayedSettingParams): FieldRequirementsDirection {
    return effectiveForm?.[fieldKey] ?? getRequireFieldsFormFromCategory(category)[fieldKey] ?? CONST.FIELD_REQUIREMENTS_DIRECTION.DO_NOT_REQUIRE;
}

function isRequireFieldsFieldCouplingDisabled(fieldKey: RequireFieldsRuleSettingFieldKey, effectiveForm: RequireFieldsRuleForm | undefined, category: PolicyCategory | undefined): boolean {
    const displayedSettingParams = {category, effectiveForm};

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
    // Fields the user toggled directly, not ones marked touched only to preserve a draft
    // after a category change (those would otherwise flash the educational tooltip).
    couplingInteractionFields?: Set<RequireFieldsRuleSettingFieldKey>,
): RequireFieldsFieldCouplingTooltipKey | undefined {
    if (!isRequireFieldsFieldCouplingDisabled(fieldKey, effectiveForm, category)) {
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
    categoryHasAnyRequireFieldsRule,
    deleteRequireFieldsRule,
    REQUIRE_FIELDS_COUPLING_TOOLTIP_NAMES,
    formatRequireFieldsRuleDescriptions,
    getEffectiveRequireFieldsRuleForm,
    getRequireFieldsDisplayedSetting,
    getRequireFieldsFieldCouplingTooltipKey,
    getRequireFieldsDraftFromGeneratedValues,
    getRequireFieldsFieldSettingUpdate,
    getRequireFieldsFormFromCategory,
    getRequireFieldsPendingActionForCategory,
    getRequireFieldsRuleBackToRoute,
    getRequireFieldsRuleDescriptionsForCategory,
    getRequireFieldsRuleValidationError,
    getRequireFieldsTableData,
    hasRequireFieldsRuleChanges,
    isRequireFieldsFieldCouplingDisabled,
    saveRequireFieldsRule,
};
export type {FieldRequirementsDirection, RequireFieldsTableItem};
