import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {ExpenseDefaultTableItem} from '@components/Tables/WorkspaceExpenseDefaultsTable';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST, {HAS_VALUE_TRANSLATION_KEYS} from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/MerchantTypeRuleForm';
import type {MerchantTypeRuleForm} from '@src/types/form/MerchantTypeRuleForm';
import type {Policy, PolicyTagLists, Rule} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {ExpenseDefaultRuleSummaryField, OtherCondition} from './ExpenseDefaultRuleUtils';

import {DEFAULT_MCC_GROUP, isDefaultMccGroupID} from './actions/Policy/OptimisticPolicyCategoriesAndMccGroups';
import {setWorkspaceDefaultSpendCategory} from './actions/Policy/Policy';
import {clearMerchantRuleErrors} from './actions/Policy/Rules';
import {getTaxRateDisplayName} from './CategoryTaxRulesUtils';
import {getDecodedCategoryName} from './CategoryUtils';
import {
    CONDITION,
    getExpenseDefaultConditionSummary,
    getExpenseDefaultRuleSummaryFields,
    getMerchantTypeLabel,
    getPolicyExpenseDefaultRules,
    isEditableExpenseDefaultRule,
    isExpenseDefaultTaxValue,
} from './ExpenseDefaultRuleUtils';
import {getMccGroupDisplayName} from './PolicyRulesUtils';
import {getCommaSeparatedTagNameWithSanitizedColons, getVendorRuleDisplayValue, isPolicyFeatureEnabled, isTagInPolicy} from './PolicyUtils';
import {resolveCurrentTaxCode} from './PolicyUtils/tax';
import {getAmountFilterDisplayValue} from './SearchAmountFilterUtils';

const MERCHANT_TYPE_RULE_KEY_PREFIX = 'mcc-group:';

/** Returns the actions to show without changing the saved rule when Taxes is off. */
function getVisibleExpenseDefaultRuleSummaryFields(rule: Rule, policy: OnyxEntry<Policy>): ExpenseDefaultRuleSummaryField[] {
    const summaryFields = getExpenseDefaultRuleSummaryFields(rule);
    if (isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED)) {
        return summaryFields;
    }
    return summaryFields.filter(({field}) => field !== CONST.RULES.EXPENSE_DEFAULT.FIELD.TAX);
}

/**
 * Reads the fields a rule sets into one sentence, such as "Update tax to GST, amount to $10".
 *
 * Shared by the Expense defaults table and the Category rules section of category settings, so a rule reads the
 * same wherever it is listed.
 */
function getExpenseDefaultRuleDescription(
    summaryFields: ExpenseDefaultRuleSummaryField[],
    policy: OnyxEntry<Policy>,
    translate: LocaleContextProps['translate'],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
): string {
    const fieldLabels = {
        category: translate('common.category').toLowerCase(),
        tag: translate('common.tag').toLowerCase(),
        description: translate('common.description').toLowerCase(),
        tax: translate('common.tax').toLowerCase(),
        amount: translate('iou.amount').toLowerCase(),
        vendor: translate('common.vendor').toLowerCase(),
    };
    const {FIELD} = CONST.RULES.EXPENSE_DEFAULT;

    const actions: string[] = [];
    for (const {field, value} of summaryFields) {
        if (field === FIELD.MERCHANT && typeof value === 'string') {
            actions.push(translate('workspace.rules.merchantRules.ruleSummarySubtitleMerchant', value));
        } else if (field === FIELD.CATEGORY && typeof value === 'string') {
            actions.push(translate('workspace.rules.merchantRules.ruleSummarySubtitleUpdateField', fieldLabels.category, getDecodedCategoryName(value)));
        } else if (field === FIELD.TAG && typeof value === 'string') {
            actions.push(translate('workspace.rules.merchantRules.ruleSummarySubtitleUpdateField', fieldLabels.tag, getCommaSeparatedTagNameWithSanitizedColons(value)));
        } else if (field === FIELD.COMMENT && typeof value === 'string') {
            actions.push(translate('workspace.rules.merchantRules.ruleSummarySubtitleUpdateField', fieldLabels.description, value));
        } else if (field === FIELD.TAX && isExpenseDefaultTaxValue(value) && !!value.field_id_TAX.externalID) {
            // The rate saved on the rule is a snapshot, so resolve the live one first and keep the snapshot
            // as a fallback. Without this a renamed rate reads stale, and a rule saved before the rates
            // loaded has no snapshot at all and its tax default disappears from the summary.
            actions.push(
                translate('workspace.rules.merchantRules.ruleSummarySubtitleUpdateField', fieldLabels.tax, getTaxRateDisplayName(policy, value.field_id_TAX.externalID, value.field_id_TAX)),
            );
        } else if (field === FIELD.AMOUNT && typeof value === 'number') {
            // The rule stores the amount negated, the way an expense carries it.
            actions.push(translate('workspace.rules.merchantRules.ruleSummarySubtitleUpdateField', fieldLabels.amount, convertToDisplayString(Math.abs(value), policy?.outputCurrency)));
        } else if (field === FIELD.VENDOR_ID && typeof value === 'string') {
            const unavailableLabel = translate('workspace.rules.merchantRules.vendorUnavailable');
            actions.push(
                translate(
                    'workspace.rules.merchantRules.ruleSummarySubtitleUpdateField',
                    fieldLabels.vendor,
                    getVendorRuleDisplayValue(policy, value, unavailableLabel, translate('common.none')),
                ),
            );
        } else if (field === FIELD.REIMBURSABLE && typeof value === 'boolean') {
            actions.push(translate('workspace.rules.merchantRules.ruleSummarySubtitleReimbursable', value));
        } else if (field === FIELD.BILLABLE && typeof value === 'boolean') {
            actions.push(translate('workspace.rules.merchantRules.ruleSummarySubtitleBillable', value));
        }
    }

    return actions.map((action, index) => (index === 0 ? action : action.charAt(0).toLowerCase() + action.slice(1))).join(', ');
}

function getMerchantTypeRuleKey(groupID: string) {
    return `${MERCHANT_TYPE_RULE_KEY_PREFIX}${groupID}`;
}

function isMerchantTypeRuleKey(key: string) {
    return key.startsWith(MERCHANT_TYPE_RULE_KEY_PREFIX);
}

function getDefaultMccGroupCategory(groupID: string) {
    return DEFAULT_MCC_GROUP[groupID]?.category ?? '';
}

function getMerchantTypeRuleNavigationRoute(policyID: string, groupID: string): Route {
    return ROUTES.RULES_MERCHANT_TYPE_EDIT.getRoute(policyID, groupID);
}

function getMerchantTypeRuleFormFromMccGroup(groupID: string, category: string): MerchantTypeRuleForm {
    return {
        [INPUT_IDS.GROUP_ID]: groupID,
        [INPUT_IDS.CATEGORY]: category,
    };
}

function saveMerchantTypeRule(policyID: string, form: MerchantTypeRuleForm, mccGroup: Policy['mccGroup']) {
    const groupID = form[INPUT_IDS.GROUP_ID];
    const category = form[INPUT_IDS.CATEGORY];

    if (!groupID || !category) {
        return;
    }

    setWorkspaceDefaultSpendCategory(policyID, groupID, category, mccGroup);
}

function getMerchantTypeRulesTableData({
    policy,
    translate,
    onNavigate,
}: {
    policy: Policy | undefined;
    translate: LocaleContextProps['translate'];
    onNavigate: (route: Route) => void;
}): ExpenseDefaultTableItem[] {
    if (!policy?.id) {
        return [];
    }

    const policyID = policy.id;
    const mccGroup = policy.mccGroup ?? DEFAULT_MCC_GROUP;
    const typeLabel = translate('workspace.rules.expenseDefaultsTable.update');
    const fieldLabel = translate('common.category').toLowerCase();

    return Object.keys(mccGroup).map((groupID) => {
        const category = mccGroup[groupID]?.category ?? getDefaultMccGroupCategory(groupID);
        const merchantTypeName = getMccGroupDisplayName(groupID);
        const decodedCategoryName = category ? getDecodedCategoryName(category) : '';
        const ruleDescription = category ? translate('workspace.rules.merchantRules.ruleSummarySubtitleUpdateField', fieldLabel, decodedCategoryName) : '';
        const conditionText = translate('workspace.rules.expenseDefaultsTable.merchantTypeIs', merchantTypeName);

        return {
            keyForList: getMerchantTypeRuleKey(groupID),
            ruleID: getMerchantTypeRuleKey(groupID),
            groupID,
            section: CONST.POLICY.EXPENSE_DEFAULTS_SECTION.MERCHANT_TYPES,
            isRename: false,
            isSelectionDisabled: true,
            typeLabel,
            conditionText,
            ruleDescription,
            searchTokens: [merchantTypeName, conditionText, ruleDescription, decodedCategoryName],
            pendingAction: mccGroup[groupID]?.pendingAction,
            disabled: mccGroup[groupID]?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            action: () => onNavigate(getMerchantTypeRuleNavigationRoute(policyID, groupID)),
        };
    });
}

function getMerchantRulesTableData({
    policy,
    policyID,
    rules,
    policyTags,
    translate,
    convertToDisplayString,
    convertToDisplayStringWithoutCurrency,
    isOffline,
    onNavigate,
    conditionNames = {},
}: {
    policy: Policy | undefined;
    policyID: string;
    rules: OnyxCollection<Rule> | undefined;
    policyTags?: OnyxEntry<PolicyTagLists>;
    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'];
    isOffline: boolean;
    onNavigate: (route: Route) => void;
    conditionNames?: ExpenseDefaultConditionNames;
}): ExpenseDefaultTableItem[] {
    const policyRules = getPolicyExpenseDefaultRules(rules, policyID);

    if (policyRules.length === 0) {
        return [];
    }

    const {FIELD} = CONST.RULES.EXPENSE_DEFAULT;

    return (
        policyRules
            .filter(({rule}) => isOffline || rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
            // Newest first. Copying a workspace stamps one `created` onto every copy, so ties are normal and have
            // to return 0 rather than a fixed 1, which would order equal rules differently depending on the sort.
            .sort((first, second) => {
                const firstCreated = first.rule.created ?? '';
                const secondCreated = second.rule.created ?? '';
                if (firstCreated === secondCreated) {
                    return 0;
                }
                return secondCreated < firstCreated ? -1 : 1;
            })
            .map(({ruleID, rule}): ExpenseDefaultTableItem | undefined => {
                const visibleFields = getVisibleExpenseDefaultRuleSummaryFields(rule, policy);
                if (visibleFields.length === 0) {
                    return undefined;
                }

                // The backend keeps a deleted tag on the rule so it applies again if the tag is recreated, so hide it here.
                // Tags that haven't loaded yet are kept to avoid flicker.
                const summaryFields = visibleFields.filter(({field, value}) => field !== FIELD.TAG || !policyTags || typeof value !== 'string' || isTagInPolicy(value, policyTags));
                const {merchants, categories, tags, others} = getExpenseDefaultConditionSummary(rule.filters);
                const merchantNames = merchants.map(({value}) => value).join(', ');
                const categoryNames = categories.map(getDecodedCategoryName).join(', ');
                const tagNames = tags.map(getCommaSeparatedTagNameWithSanitizedColons).join(', ');
                const conditionText = getExpenseDefaultConditionText(rule.filters, translate, convertToDisplayStringWithoutCurrency, false, policy, conditionNames);

                const hasOnlyMerchantRename = summaryFields.length === 1 && summaryFields.at(0)?.field === FIELD.MERCHANT;
                const typeLabel = hasOnlyMerchantRename ? translate('workspace.rules.expenseDefaultsTable.rename') : translate('workspace.rules.expenseDefaultsTable.update');

                const ruleDescription = getExpenseDefaultRuleDescription(summaryFields, policy, translate, convertToDisplayString);
                const pendingAction = rule.pendingAction;

                // A rule the editor can't represent would lose whatever the form can't show if it were saved back,
                // so the row summarizes it but doesn't open it. See `getExpenseDefaultFormValues`. It stays selectable
                // either way, because deleting it is the only thing an admin can still do with it.
                const isEditable = isEditableExpenseDefaultRule(rule);
                const openEditor = () => {
                    if (!isEditable) {
                        return;
                    }
                    onNavigate(ROUTES.RULES_MERCHANT_EDIT.getRoute(policyID, ruleID));
                };

                return {
                    keyForList: ruleID,
                    ruleID,
                    section: getExpenseDefaultSection(merchants.length > 0, categories.length > 0, tags.length > 0, others.length > 0),
                    isRename: hasOnlyMerchantRename,
                    typeLabel,
                    conditionText,
                    ruleDescription,
                    // The condition text carries the other conditions' own values, so searching finds a rule by a
                    // currency or a card the three named fields never mention.
                    searchTokens: [merchantNames, categoryNames, tagNames, conditionText, ruleDescription].filter(Boolean),
                    pendingAction,
                    errors: rule.errors,
                    onCloseError: () => clearMerchantRuleErrors(ruleID, rule),
                    disabled: rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    action: openEditor,
                };
            })
            .filter((item) => item !== undefined)
    );
}

/** Names a rule holds for the members and cards it matches on, which the policy alone cannot resolve. */
type ExpenseDefaultConditionNames = {
    /** Member display names, keyed by account ID */
    submitters?: Record<string, string>;

    /** Card descriptions, keyed by card ID */
    cards?: Record<string, string>;
};

/**
 * What a card condition calls a card.
 *
 * A card ID says nothing to an admin, and the reason a name is missing is not knowable from the client: the card
 * may be deleted, suspended, or simply still on its way. One neutral label covers all three.
 */
function getCardConditionName(cardID: string, cards: Record<string, string> | undefined, translate: LocaleContextProps['translate']): string {
    return cards?.[cardID] ?? translate('workspace.companyCards.unavailableCard');
}

/** What a submitter condition calls a member, which reads the way the rest of the app reads an account it cannot resolve. */
function getSubmitterConditionName(accountID: string, submitters: Record<string, string> | undefined, translate: LocaleContextProps['translate']): string {
    return submitters?.[accountID] ?? translate('common.hidden');
}

/**
 * Lowercases a phrase's first letter so it reads on from "Date is" or "Amount is".
 *
 * Only the first letter, because the rest is a date or a formatted amount whose currency code carries its own
 * casing.
 */
function toSentenceContinuation(phrase: string): string {
    return phrase.charAt(0).toLowerCase() + phrase.slice(1);
}

/**
 * Words a date comparison, such as "After 2026-01-01", which the rule editor's row and the rules table both show.
 *
 * Returns an empty string for an operator that compares no two dates, the way the other conditions do.
 */
function getDateComparisonText(date: string, operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, translate: LocaleContextProps['translate']): string {
    const {SYNTAX_OPERATORS} = CONST.SEARCH;
    if (operator === SYNTAX_OPERATORS.GREATER_THAN) {
        return translate('search.filters.date.after', date);
    }
    if (operator === SYNTAX_OPERATORS.LOWER_THAN) {
        return translate('search.filters.date.before', date);
    }
    if (operator === SYNTAX_OPERATORS.EQUAL_TO) {
        return translate('search.filters.date.on', date);
    }
    return '';
}

/**
 * Words an amount comparison, such as "Greater than $30.00", which the rule editor's row and the rules table both
 * show.
 *
 * Returns an empty string for an operator that compares no two amounts, the way the other conditions do.
 */
function getAmountComparisonText(
    amount: string,
    operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>,
    translate: LocaleContextProps['translate'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
): string {
    const {SYNTAX_OPERATORS} = CONST.SEARCH;
    const formattedAmount = getAmountFilterDisplayValue(amount, convertToDisplayStringWithoutCurrency);
    if (operator === SYNTAX_OPERATORS.GREATER_THAN) {
        return translate('search.filters.amount.greaterThan', formattedAmount);
    }
    if (operator === SYNTAX_OPERATORS.LOWER_THAN) {
        return translate('search.filters.amount.lessThan', formattedAmount);
    }
    if (operator === SYNTAX_OPERATORS.EQUAL_TO) {
        return translate('search.filters.amount.equalTo', formattedAmount);
    }
    return '';
}

/** Lists the parts a has condition checks for, without saying whether the expense has to carry them. */
function getHasConditionValueText(values: string[], translate: LocaleContextProps['translate']): string {
    return values.map((value) => translate(HAS_VALUE_TRANSLATION_KEYS[value] ?? 'common.other')).join(', ');
}

/**
 * Words a has condition, which the rule editor's row and the rules table both show.
 *
 * Returns an empty string for an operator that is neither has nor doesn't have, the way the other conditions do.
 */
function getHasConditionText(values: string[], operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, translate: LocaleContextProps['translate']): string {
    const parts = getHasConditionValueText(values, translate);
    if (operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
        return translate('workspace.rules.expenseDefaultsTable.doesNotHaveValue', parts);
    }
    if (operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
        return translate('workspace.rules.expenseDefaultsTable.hasValue', parts);
    }
    return '';
}

/**
 * Words one condition on a field other than merchant, category and tag.
 *
 * Returns an empty string for a field, operator or value this has no wording for, so a rule carrying one still
 * reads as the conditions it can describe rather than as a blank cell.
 */
function getOtherConditionText(
    {field, operator, values}: OtherCondition,
    translate: LocaleContextProps['translate'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
    policy: OnyxEntry<Policy>,
    conditionNames: ExpenseDefaultConditionNames,
): string {
    const {SYNTAX_OPERATORS, BOOLEAN} = CONST.SEARCH;

    // A stored `neq` inverts what the rule matches, and the editor keeps such a rule read-only, so the fields that
    // check this read as an equals or not at all rather than describing the opposite of what they do.
    const isEqualityMatch = operator === SYNTAX_OPERATORS.EQUAL_TO;

    if (field === CONDITION.CURRENCY) {
        if (!isEqualityMatch) {
            return '';
        }
        return translate('workspace.rules.expenseDefaultsTable.currencyIs', values.join(', '));
    }

    if (field === CONDITION.CARD) {
        if (!isEqualityMatch) {
            return '';
        }
        return translate('workspace.rules.expenseDefaultsTable.cardIs', values.map((cardID) => getCardConditionName(cardID, conditionNames.cards, translate)).join(', '));
    }

    if (field === CONDITION.TAX_RATE) {
        if (!isEqualityMatch) {
            return '';
        }
        // A rule matches on every code its rate has answered to, which is one rate to read out rather than one per code.
        const taxCodes = [...new Set(values.map((externalID) => resolveCurrentTaxCode(policy, externalID)))];
        return translate('workspace.rules.expenseDefaultsTable.taxRateIs', taxCodes.map((taxCode) => getTaxRateDisplayName(policy, taxCode)).join(', '));
    }

    if (field === CONDITION.SUBMITTER) {
        if (!isEqualityMatch) {
            return '';
        }
        return translate(
            'workspace.rules.expenseDefaultsTable.submitterIs',
            values.map((accountID) => getSubmitterConditionName(accountID, conditionNames.submitters, translate)).join(', '),
        );
    }

    if (field === CONDITION.MERCHANT_TYPE) {
        if (!isEqualityMatch) {
            return '';
        }
        return translate('workspace.rules.expenseDefaultsTable.merchantTypeIs', values.map((merchantType) => getMerchantTypeLabel(merchantType, translate)).join(', '));
    }

    if (field === CONDITION.REIMBURSABLE || field === CONDITION.BILLABLE) {
        const value = values.at(0);
        if (!isEqualityMatch || values.length !== 1 || (value !== BOOLEAN.YES && value !== BOOLEAN.NO)) {
            return '';
        }
        const booleanLabel = translate(value === BOOLEAN.YES ? 'common.yes' : 'common.no');
        return field === CONDITION.REIMBURSABLE
            ? translate('workspace.rules.expenseDefaultsTable.reimbursableIs', booleanLabel)
            : translate('workspace.rules.expenseDefaultsTable.billableIs', booleanLabel);
    }

    if (field === CONDITION.DATE) {
        const date = values.at(0);
        if (values.length !== 1 || !date) {
            return '';
        }
        const comparison = getDateComparisonText(date, operator, translate);
        return comparison ? translate('workspace.rules.expenseDefaultsTable.dateIs', toSentenceContinuation(comparison)) : '';
    }

    if (field === CONDITION.AMOUNT) {
        const amount = values.at(0);
        if (values.length !== 1 || !amount) {
            return '';
        }
        const comparison = getAmountComparisonText(amount, operator, translate, convertToDisplayStringWithoutCurrency);
        return comparison ? translate('workspace.rules.expenseDefaultsTable.amountIs', toSentenceContinuation(comparison)) : '';
    }

    if (field === CONDITION.HAS) {
        return getHasConditionText(values, operator, translate);
    }

    return '';
}

/**
 * Reads a rule's conditions as one sentence, which is what both the Expense defaults table and the category
 * settings rows show so a rule is worded the same in both places.
 *
 * `shouldOmitCategories` drops the category clause for the category's own settings page, where naming the
 * category the admin is already looking at reads as noise.
 */
function getExpenseDefaultConditionText(
    filters: Rule['filters'],
    translate: LocaleContextProps['translate'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
    shouldOmitCategories = false,
    policy?: OnyxEntry<Policy>,
    conditionNames: ExpenseDefaultConditionNames = {},
): string {
    const {merchants, categories, tags, others} = getExpenseDefaultConditionSummary(filters);

    const contained: string[] = [];
    const exact: string[] = [];
    for (const {value, isExactMatch} of merchants) {
        (isExactMatch ? exact : contained).push(value);
    }

    const conditions: string[] = [];
    // Spelled out rather than a single "Merchant is", so a contains rule and an exact match rule on the
    // same merchant don't read as duplicates.
    if (contained.length > 0) {
        conditions.push(translate('workspace.rules.expenseDefaultsTable.merchantContains', contained.join(', ')));
    }
    if (exact.length > 0) {
        conditions.push(translate('workspace.rules.expenseDefaultsTable.merchantExactlyMatches', exact.join(', ')));
    }
    if (!shouldOmitCategories && categories.length > 0) {
        conditions.push(translate('workspace.rules.expenseDefaultsTable.categoryIs', categories.map(getDecodedCategoryName).join(', ')));
    }
    if (tags.length > 0) {
        conditions.push(translate('workspace.rules.expenseDefaultsTable.tagIs', tags.map(getCommaSeparatedTagNameWithSanitizedColons).join(', ')));
    }
    for (const condition of others) {
        const conditionText = getOtherConditionText(condition, translate, convertToDisplayStringWithoutCurrency, policy, conditionNames);
        if (conditionText) {
            conditions.push(conditionText);
        }
    }

    // A rule matches on every condition it carries, so the row reads them as one sentence.
    return conditions.join(` ${translate('common.and')} `);
}

/**
 * The section a rule is listed under, which is the one field it matches on.
 *
 * A rule matching on more than one field belongs to no single section, so it goes under its own heading rather
 * than being repeated in each of them. The headings cover merchant, category and tag only, so a rule matching
 * solely on one of the other fields has no heading of its own and shares the catch-all until the design says
 * where it belongs. A rule matching on nothing the summary can read keeps the merchants heading it has always had.
 */
function getExpenseDefaultSection(hasMerchants: boolean, hasCategories: boolean, hasTags: boolean, hasOtherConditions = false): ValueOf<typeof CONST.POLICY.EXPENSE_DEFAULTS_SECTION> {
    if ([hasMerchants, hasCategories, hasTags, hasOtherConditions].filter(Boolean).length > 1) {
        return CONST.POLICY.EXPENSE_DEFAULTS_SECTION.MULTIPLE_CONDITIONS;
    }
    if (hasCategories) {
        return CONST.POLICY.EXPENSE_DEFAULTS_SECTION.CATEGORIES;
    }
    if (hasTags) {
        return CONST.POLICY.EXPENSE_DEFAULTS_SECTION.TAGS;
    }
    if (hasOtherConditions) {
        return CONST.POLICY.EXPENSE_DEFAULTS_SECTION.MULTIPLE_CONDITIONS;
    }
    return CONST.POLICY.EXPENSE_DEFAULTS_SECTION.MERCHANTS;
}

function getExpenseDefaultsTableData({
    policy,
    policyID,
    rules,
    policyTags,
    translate,
    convertToDisplayString,
    convertToDisplayStringWithoutCurrency,
    isOffline,
    onNavigate,
    conditionNames,
}: {
    policy: Policy | undefined;
    policyID: string;
    rules: OnyxCollection<Rule> | undefined;
    /** Read to hide a deleted tag from a merchant rule's summary. */
    policyTags: OnyxEntry<PolicyTagLists>;
    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'];
    isOffline: boolean;
    onNavigate: (route: Route) => void;
    /** Names for the members and cards a rule matches on, which the policy alone cannot resolve. */
    conditionNames?: ExpenseDefaultConditionNames;
}): ExpenseDefaultTableItem[] {
    const merchantRules = getMerchantRulesTableData({
        policy,
        policyID,
        rules,
        policyTags,
        translate,
        convertToDisplayString,
        convertToDisplayStringWithoutCurrency,
        isOffline,
        onNavigate,
        conditionNames,
    });
    const merchantTypeRules = getMerchantTypeRulesTableData({policy, translate, onNavigate});

    return [...merchantRules, ...merchantTypeRules];
}

export {
    getAmountComparisonText,
    getCardConditionName,
    getDateComparisonText,
    getDefaultMccGroupCategory,
    getExpenseDefaultConditionText,
    getHasConditionText,
    getHasConditionValueText,
    getExpenseDefaultRuleDescription,
    getExpenseDefaultsTableData,
    getMerchantRulesTableData,
    getMerchantTypeRuleFormFromMccGroup,
    getSubmitterConditionName,
    getVisibleExpenseDefaultRuleSummaryFields,
    isDefaultMccGroupID,
    isMerchantTypeRuleKey,
    saveMerchantTypeRule,
};

export type {ExpenseDefaultConditionNames};
