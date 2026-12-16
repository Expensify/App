/** Row naming the workspace setting behind a violation type, with a link to edit it. */
import Button from '@components/Button';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLoadPolicyCategories from '@hooks/useLoadPolicyCategories';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useRequiredFieldsList from '@hooks/useRequiredFieldsList';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasAnyCategoryRules} from '@libs/CategoryUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {arePolicyRulesEnabled, isPolicyAdmin} from '@libs/PolicyUtils';
import {isArchivedOrPendingDeletePolicy} from '@libs/PolicyUtils/policyType';

import {getEligiblePolicyIDs, getPoliciesInScope} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import getInsightsViolationRule, {INSIGHTS_VIOLATION_RULE_SETTING, isReceiptRuleOverriddenByCategory} from './getInsightsViolationRule';

type InsightsViolationRuleProps = {
    /** Workspaces picked in the Workspace filter, empty for all of them */
    policyIDs: string[];

    /** Violation type of the clicked Top violations item */
    violation: string;

    style?: StyleProp<ViewStyle>;
};

function InsightsViolationRule({policyIDs, violation, style}: InsightsViolationRuleProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {login} = useCurrentUserPersonalDetails();
    const [adminPolicyID] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => {
            // Picks the workspace the dashboard reports on, when it reports on exactly one
            const eligiblePolicyIDs = getEligiblePolicyIDs(CONST.INSIGHTS.DASHBOARD.COMPLIANCE, getPoliciesInScope(policies, policyIDs), login);
            const policy = eligiblePolicyIDs.length === 1 ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${eligiblePolicyIDs.at(0)}`] : undefined;
            return !isArchivedOrPendingDeletePolicy(policy) && isPolicyAdmin(policy, login) ? policy?.id : undefined;
        },
    });
    // A category's own receipt amount replaces the workspace default, so receipt violations don't name the workspace
    // setting when a category sets one, or before all categories are known
    const [categoryRules] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${adminPolicyID}`, {
        selector: (categories) => ({
            isCached: categories !== undefined,
            hasAny: hasAnyCategoryRules(categories),
            overridesViolation: isReceiptRuleOverriddenByCategory(violation, categories),
        }),
    });
    const {isLoadingCompletePolicyCategories} = useLoadPolicyCategories(adminPolicyID);
    const {isOffline} = useNetwork();
    const isReceiptViolation = violation === CONST.VIOLATIONS.RECEIPT_REQUIRED || violation === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED;
    const areCategoriesUnknown = isLoadingCompletePolicyCategories || (isOffline && !categoryRules?.isCached);
    const [rule] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${adminPolicyID}`, {
        selector: (policy) =>
            arePolicyRulesEnabled(policy, undefined, categoryRules?.hasAny) && !categoryRules?.overridesViolation && !(isReceiptViolation && areCategoriesUnknown)
                ? getInsightsViolationRule(violation, policy)
                : undefined,
    });
    const requiredFieldsList = useRequiredFieldsList(rule?.setting === INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS ? rule.policyID : undefined);

    if (!rule) {
        return null;
    }

    const getSetting = () => {
        switch (rule.setting) {
            case INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_RECEIPTS:
                return {
                    label: translate('workspace.rules.generalTab.receiptRequirements'),
                    value: translate('workspace.rules.generalTab.receiptRequirementsSummary', {
                        regularAmount: rule.regularAmount === undefined ? undefined : convertToDisplayString(rule.regularAmount, rule.currency),
                        itemizedAmount: rule.itemizedAmount === undefined ? undefined : convertToDisplayString(rule.itemizedAmount, rule.currency),
                    }),
                };
            case INSIGHTS_VIOLATION_RULE_SETTING.MAX_EXPENSE_AMOUNT:
                return {
                    label: translate('workspace.rules.generalTab.expensesAboveAmount'),
                    value: rule.amount === undefined ? undefined : convertToDisplayString(rule.amount, rule.currency),
                };
            case INSIGHTS_VIOLATION_RULE_SETTING.MAX_EXPENSE_AGE:
                return {
                    label: translate('workspace.rules.generalTab.expensesOlderThan'),
                    value: rule.days === undefined ? undefined : translate('workspace.rules.individualExpenseRules.maxExpenseAgeDays', {count: rule.days}),
                };
            case INSIGHTS_VIOLATION_RULE_SETTING.PROHIBITED_EXPENSES:
                return {
                    label: translate('workspace.rules.generalTab.flagReceiptLineItems'),
                    value: rule.prohibitedExpenses.map((prohibitedExpense) => translate(`workspace.rules.individualExpenseRules.${prohibitedExpense}`)).join(', '),
                };
            case INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_COMPANY_CARD:
                return {label: translate('workspace.rules.individualExpenseRules.requireCompanyCard'), value: undefined};
            case INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_FIELDS:
                return {label: translate('workspace.rules.generalTab.requireFieldsForAllExpenses'), value: requiredFieldsList};
            default: {
                // TypeScript fails here when a setting has no case above
                const exhaustiveCheck: never = rule;
                return exhaustiveCheck;
            }
        }
    };
    const setting = getSetting();

    return (
        <OfflineWithFeedback
            pendingAction={rule.pendingAction}
            style={style}
            contentContainerStyle={[styles.flexRow, styles.alignItemsCenter, styles.gap3]}
        >
            <View style={[styles.flex1, styles.gap1]}>
                <Text
                    variant="label"
                    style={styles.textSupporting}
                >
                    {setting.label}
                </Text>
                {!!setting.value && <Text>{setting.value}</Text>}
            </View>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={() => Navigation.navigate(rule.setting === INSIGHTS_VIOLATION_RULE_SETTING.REQUIRE_COMPANY_CARD ? rule.route : createDynamicRoute(rule.route))}
                accessibilityLabel={translate('insightsPage.editRule')}
                sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.DETAILS_EDIT_RULE}
            >
                <Button.Text>{translate('insightsPage.editRule')}</Button.Text>
            </Button>
        </OfflineWithFeedback>
    );
}

export default InsightsViolationRule;
