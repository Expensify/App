import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import CategoryFlagLimitsLoadError from '@components/Rule/CategoryFlagLimitsLoadError';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useFlagLimitsForCategory} from '@hooks/useCategoryFlagLimits';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLoadPolicyCategories from '@hooks/useLoadPolicyCategories';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDraftValues} from '@libs/actions/FormActions';
import {deleteRule, setRule} from '@libs/actions/Policy/Rules';
import {getDecodedCategoryName} from '@libs/CategoryUtils';
import {convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import {
    buildFlagForReviewRule,
    canMatchFlagRuleCategory,
    getCategoryFlagLimit,
    getFlagForReviewConditions,
    getFlagForReviewRuleAmountError,
    getFlagForReviewRulePriority,
} from '@libs/FlagForReviewRulesUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/WorkspaceCategoryFlagAmountsOverForm';
import type {PolicyCategoryExpenseLimitType} from '@src/types/onyx/PolicyCategory';

import React, {useEffect} from 'react';
import {View} from 'react-native';

type DynamicCategoryFlagAmountsOverPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_CATEGORY_FLAG_AMOUNTS_OVER>;

type CategoryFlagAmountFieldsProps = {
    categoryName: string;
    expenseLimitType: PolicyCategoryExpenseLimitType;
    currency: string;
    amount: number | undefined;
    isDisabled: boolean;
};

function CategoryFlagAmountFields({categoryName, expenseLimitType, currency, amount, isDisabled}: CategoryFlagAmountFieldsProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const defaultValue = convertToFrontendAmountAsString(amount, getCurrencyDecimals(currency));

    return (
        <>
            <View style={[styles.mb4, styles.pt3, styles.ph5]}>
                <Text style={styles.pb5}>{translate('workspace.rules.categoryRules.flagAmountsOverDescription', getDecodedCategoryName(categoryName))}</Text>
                <InputWrapper
                    label={translate('iou.amount')}
                    InputComponent={AmountFormInline}
                    inputID={INPUT_IDS.MAX_EXPENSE_AMOUNT}
                    currency={currency}
                    defaultValue={defaultValue}
                    disabled={isDisabled}
                    ref={inputCallbackRef}
                />
                <Text style={[styles.mutedTextLabel, styles.mt2]}>
                    {expenseLimitType === CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY
                        ? translate('workspace.rules.categoryRules.expenseLimitTypes.dailySubtitle')
                        : translate('workspace.rules.categoryRules.flagAmountsOverSubtitle')}
                </Text>
            </View>
            <View style={styles.mt3}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.FLAG_AMOUNTS_OVER_TYPE}
                    name={translate('common.type')}
                    value={translate(`workspace.rules.categoryRules.expenseLimitTypes.${expenseLimitType}`)}
                    onPress={isDisabled ? undefined : () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.EXPENSE_LIMIT_TYPE_SELECTOR.path))}
                />
            </View>
        </>
    );
}

function DynamicCategoryFlagAmountsOverPage({
    route: {
        params: {policyID, categoryName},
    },
}: DynamicCategoryFlagAmountsOverPageProps) {
    const policy = usePolicy(policyID);
    const categorySettingsBackPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER.path);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const [formDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER_FORM_DRAFT);
    const category = policyCategories?.[categoryName];
    const {categoryFlagLimits, areRulesLoading, haveRulesLoaded, hasRulesFetchFailed} = useFlagLimitsForCategory(policyID, category);
    const {isLoadingCompletePolicyCategories} = useLoadPolicyCategories(!category && policy?.areCategoriesEnabled ? policyID : undefined);

    useEffect(() => {
        return () => {
            clearDraftValues(ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER_FORM);
        };
    }, []);

    const policyCurrency = policy?.outputCurrency ?? CONST.CURRENCY.USD;
    const flagLimit = getCategoryFlagLimit(category, categoryFlagLimits);
    const ruleID = flagLimit?.ruleID;
    const [rule] = useOnyx(`${ONYXKEYS.COLLECTION.RULE}${ruleID}`);
    const existingRule = rule?.scope === CONST.RULES.SCOPE.POLICY && rule.scopeID === policyID ? rule : undefined;
    const conditions = getFlagForReviewConditions(existingRule);
    const expenseLimitType = formDraft?.expenseLimitType ?? flagLimit?.expenseLimitType ?? CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE;
    const isRuleWritePending = !!existingRule?.pendingAction && !existingRule.errors;
    const isLimitUnavailable = hasRulesFetchFailed || !canMatchFlagRuleCategory(category) || (flagLimit ? !conditions : !haveRulesLoaded);
    const currency = flagLimit?.currency ?? policyCurrency;
    if (areRulesLoading || isLoadingCompletePolicyCategories) {
        return <FullScreenLoadingIndicator shouldUseGoBackButton />;
    }

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={styles.defaultModalContainer}
                testID="DynamicCategoryFlagAmountsOverPage"
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.rules.categoryRules.flagAmountsOver')}
                    onBackButtonPress={() => Navigation.goBack(categorySettingsBackPath)}
                />
                {isLimitUnavailable ? (
                    <CategoryFlagLimitsLoadError
                        policyID={policyID}
                        shouldLoadCategories={!category}
                    />
                ) : (
                    <FormProvider
                        style={[styles.flexGrow1]}
                        formID={ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER_FORM}
                        validate={({maxExpenseAmount}) => {
                            if (!maxExpenseAmount?.trim()) {
                                return {};
                            }
                            const error = getFlagForReviewRuleAmountError(maxExpenseAmount, translate, expenseLimitType);
                            return error ? {maxExpenseAmount: error} : {};
                        }}
                        onSubmit={({maxExpenseAmount}) => {
                            if (!category || isRuleWritePending || isLimitUnavailable) {
                                return;
                            }
                            if (!maxExpenseAmount?.trim()) {
                                if (ruleID && existingRule) {
                                    deleteRule(ruleID, existingRule);
                                }
                            } else {
                                const ruleBody = buildFlagForReviewRule(
                                    {category: category.name, maxExpenseAmount, expenseLimitType},
                                    currency,
                                    conditions ? conditions.enforcement : CONST.RULES.FLAG_FOR_REVIEW.ENFORCEMENT.WARNING,
                                );
                                if (!ruleBody) {
                                    return;
                                }
                                setRule(policyID, ruleBody, getFlagForReviewRulePriority(ruleID, policyCategories), ruleID, existingRule);
                            }
                            Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.goBack(categorySettingsBackPath));
                        }}
                        submitButtonText={translate('workspace.editor.save')}
                        isSubmitDisabled={isRuleWritePending}
                        enabledWhenOffline
                        submitButtonStyles={styles.ph5}
                        shouldHideFixErrorsAlert
                        addBottomSafeAreaPadding
                    >
                        <CategoryFlagAmountFields
                            categoryName={categoryName}
                            expenseLimitType={expenseLimitType}
                            currency={currency}
                            amount={flagLimit?.amount}
                            isDisabled={isRuleWritePending}
                        />
                    </FormProvider>
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicCategoryFlagAmountsOverPage;
