import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import Header from '@components/Header';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import SpendRuleRestrictionTypeToggleRevamp from '@components/SpendRules/SpendRuleRestrictionTypeToggleRevamp';

import useCanWriteCardSpendRules from '@hooks/useCanWriteCardSpendRules';
import useConfirmModal from '@hooks/useConfirmModal';
import useControlOnlyRuleUpgradeRedirect from '@hooks/useControlOnlyRuleUpgradeRedirect';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDefaultFundID from '@hooks/useDefaultFundID';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import usePressLoading from '@hooks/usePressLoading';
import useThemeStyles from '@hooks/useThemeStyles';

import {deleteExpensifyCardRule, setExpensifyCardRule} from '@libs/actions/Card';
import Tab from '@libs/actions/Tab';
import {clearDraftSpendRule, setDraftSpendRule, updateDraftSpendRule} from '@libs/actions/User';
import {filterInactiveCards, getCardDescriptionForSearchTable, getSelectedCardsSharedCurrency} from '@libs/CardUtils';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {
    getEligibleSpendRuleCards,
    getSpendRuleDraftFromGeneratedValues,
    getSpendRuleFormValuesFromCardRule,
    getTruncatedSpendRuleSummary,
    hasSpendRuleMerchantRestrictions,
} from '@libs/SpendRulesUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import DescribeRuleButton from '@pages/workspace/rules/DescribeRuleButton';
import useRuleDeleteHeaderProps from '@pages/workspace/rules/useRuleDeleteHeaderProps';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/SpendRuleForm';
import type {SpendRuleCategory, SpendRuleForm} from '@src/types/form/SpendRuleForm';
import type {GeneratedRuleValues} from '@src/types/onyx/GeneratedRule';
import type IconAsset from '@src/types/utils/IconAsset';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ValueOf} from 'type-fest';

import {authTokenTypeSelector} from '@selectors/Session';
import {deepEqual} from 'fast-equals';
import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';

const SPEND_RULE_FIELDS = Object.values(INPUT_IDS);

type SpendRulePageBaseProps = {
    policyID: string;
    ruleID?: string;
    testID: string;

    /** Where the Control upgrade page should return to. Defaults to the workspace Rules page. */
    upgradeBackTo?: Route;
};

function getErrorMessage(hasSelectedCards: boolean, hasAnyRuleApplied: boolean, translate: (path: TranslationPaths) => string) {
    if (!hasSelectedCards && !hasAnyRuleApplied) {
        return translate('workspace.rules.spendRules.confirmErrorCardRequired');
    }
    if (!hasSelectedCards) {
        return translate('workspace.rules.spendRules.confirmErrorApplyAtLeastOneSpendRuleToOneCard');
    }
    if (!hasAnyRuleApplied) {
        return translate('workspace.rules.spendRules.confirmErrorApplyAtLeastOneSpendRule');
    }
    return '';
}

function SpendRulePageBase({policyID, ruleID, testID, upgradeBackTo}: SpendRulePageBaseProps) {
    const {convertToDisplayString} = useCurrencyListActions();
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const policy = usePolicy(policyID);

    const {showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.RULES);
    const canWriteSpendRules = useCanWriteCardSpendRules(policyID);
    useControlOnlyRuleUpgradeRedirect(policyID, upgradeBackTo);
    const icons = useMemoizedLazyExpensifyIcons(['CreditCardHourglass', 'MoneyCircle', 'CoinsButton', 'Basket']);
    const domainAccountID = useDefaultFundID(policyID);
    const [spendRuleForm] = useOnyx(ONYXKEYS.FORMS.SPEND_RULE_FORM);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const [expensifyCardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`);
    const [personalDetails] = useAllPersonalDetails();
    const [cardsList] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainAccountID}_${CONST.EXPENSIFY_CARD.BANK}`, {selector: filterInactiveCards});
    const {isLoading, startWithLoading} = usePressLoading();

    const currentRuleID = ruleID ?? ROUTES.NEW;
    const isNewRule = currentRuleID === ROUTES.NEW;
    const isEditingRule = currentRuleID !== ROUTES.NEW;
    const existingRule = isEditingRule ? expensifyCardSettings?.cardRules?.[currentRuleID] : undefined;
    const existingFormValues = getSpendRuleFormValuesFromCardRule(existingRule);

    const [isErrorVisible, setIsErrorVisible] = useState(false);
    const [editedIsRestrictMerchantsOff, setEditedIsRestrictMerchantsOff] = useState<boolean>();
    // Saving with this off removes the merchants of the rule, so it has to follow a stored rule that arrives late
    const isRestrictMerchantsOff = editedIsRestrictMerchantsOff ?? !hasSpendRuleMerchantRestrictions(isNewRule ? spendRuleForm : existingFormValues);

    useEffect(() => () => clearDraftSpendRule(), []);

    const applyGeneratedRule = (values: GeneratedRuleValues) => {
        const eligibleCardIDs = expensifyCardSettings ? getEligibleSpendRuleCards(cardsList, expensifyCardSettings).map((card) => String(card.cardID)) : undefined;
        const draft = getSpendRuleDraftFromGeneratedValues(values, eligibleCardIDs, spendRuleForm?.cardIDs);
        setDraftSpendRule(draft);
        setEditedIsRestrictMerchantsOff(!hasSpendRuleMerchantRestrictions(draft));
    };

    const storedRuleInDraftRef = useRef<SpendRuleForm | undefined>(undefined);
    const putStoredRuleInDraft = useEffectEvent((storedRule: SpendRuleForm) => {
        const previousRule = storedRuleInDraftRef.current;
        storedRuleInDraftRef.current = storedRule;
        const isEdited = (key: keyof SpendRuleForm) => !!previousRule && !!spendRuleForm && !deepEqual(spendRuleForm[key], previousRule[key]);
        const areMerchantsEdited = isEdited(INPUT_IDS.MERCHANT_NAMES) || isEdited(INPUT_IDS.MERCHANT_MATCH_TYPES);

        setDraftSpendRule({
            ...storedRule,
            ...(isEdited(INPUT_IDS.CARD_IDS) && {cardIDs: spendRuleForm?.cardIDs}),
            ...(isEdited(INPUT_IDS.RESTRICTION_ACTION) && {restrictionAction: spendRuleForm?.restrictionAction}),
            ...(areMerchantsEdited && {merchantNames: spendRuleForm?.merchantNames, merchantMatchTypes: spendRuleForm?.merchantMatchTypes}),
            ...(isEdited(INPUT_IDS.CATEGORIES) && {categories: spendRuleForm?.categories}),
            ...(isEdited(INPUT_IDS.CURRENCIES) && {currencies: spendRuleForm?.currencies}),
            ...(isEdited(INPUT_IDS.MAX_AMOUNT) && {maxAmount: spendRuleForm?.maxAmount}),
        });
    });

    useEffect(() => {
        if (!isEditingRule || !existingFormValues) {
            return;
        }

        // The stored rule can change while the user edits it, so only the parts they haven't edited follow it
        putStoredRuleInDraft(existingFormValues);
    }, [existingFormValues, isEditingRule]);

    const cardIDs = spendRuleForm?.cardIDs;
    const restrictionAction = spendRuleForm?.restrictionAction ?? CONST.SPEND_RULES.ACTION.ALLOW;
    const merchantNames = spendRuleForm?.merchantNames ?? [];
    const categories = spendRuleForm?.categories ?? [];
    const currencies = spendRuleForm?.currencies ?? [];
    const maxAmount = spendRuleForm?.maxAmount ?? '';

    const selectedCurrency = getSelectedCardsSharedCurrency(cardIDs, cardsList);
    const parsedMaxAmount = Number.parseFloat(maxAmount);
    const maxAmountMenuTitle = Number.isFinite(parsedMaxAmount) ? convertToDisplayString(convertToBackendAmount(parsedMaxAmount), selectedCurrency ?? CONST.CURRENCY.USD) : '';

    const clearError = () => {
        setIsErrorVisible(false);
    };

    const openMaxAmountCurrencyMismatchModal = () => {
        showConfirmModal({
            id: 'spend-rule-max-amount-currency-mismatch-modal',
            title: translate('workspace.rules.spendRules.maxAmountCurrencyMismatchTitle'),
            prompt: translate('workspace.rules.spendRules.maxAmountCurrencyMismatchPrompt'),
            confirmText: translate('workspace.rules.spendRules.reviewSelectedCards'),
            cancelText: translate('common.cancel'),
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }

            Navigation.navigate(ROUTES.RULES_SPEND_CARD.getRoute(policyID, currentRuleID));
        });
    };

    const openCurrenciesCurrencyMismatchModal = () => {
        showConfirmModal({
            id: 'spend-rule-currencies-currency-mismatch-modal',
            title: translate('workspace.rules.spendRules.currenciesCurrencyMismatchTitle'),
            prompt: translate('workspace.rules.spendRules.currenciesCurrencyMismatchPrompt'),
            confirmText: translate('workspace.rules.spendRules.reviewSelectedCards'),
            cancelText: translate('common.cancel'),
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }

            Navigation.navigate(ROUTES.RULES_SPEND_CARD.getRoute(policyID, currentRuleID));
        });
    };

    const getCardsMenuTitle = (cardIDsToSummarize: string[] | undefined) => {
        const activeCardIDs = cardIDsToSummarize?.filter((id) => cardsList?.[id] !== undefined);
        return getTruncatedSpendRuleSummary(
            activeCardIDs?.map((id) => {
                const card = cardsList?.[id];
                if (card === undefined) {
                    return id;
                }
                const accountID = card.accountID ?? CONST.DEFAULT_NUMBER_ID;
                const displayName = temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: personalDetails?.[accountID],
                    defaultValue: '',
                    shouldFallbackToHidden: false,
                    translate,
                    formatPhoneNumber,
                });
                return getCardDescriptionForSearchTable(card, translate, displayName || undefined) || id;
            }),
            (summary, count) => translate('workspace.rules.spendRules.summaryMoreCount', {summary, count}),
        );
    };

    const getMerchantMenuTitle = (merchantNamesToSummarize: string[] | undefined) => {
        return getTruncatedSpendRuleSummary(merchantNamesToSummarize, (summary, count) => translate('workspace.rules.spendRules.summaryMoreCount', {summary, count}));
    };

    const getCategoryMenuTitle = (categoriesToSummarize: SpendRuleCategory[] | undefined) => {
        return getTruncatedSpendRuleSummary(
            categoriesToSummarize?.map((category) => translate(`workspace.rules.spendRules.categoryOptions.${category}`)),
            (summary, count) => translate('workspace.rules.spendRules.summaryMoreCount', {summary, count}),
        );
    };

    const cardsMenuTitle = getCardsMenuTitle(cardIDs);
    const categoriesMenuTitle = getCategoryMenuTitle(categories);
    const merchantsMenuTitle = getMerchantMenuTitle(merchantNames);
    const currenciesMenuTitle = currencies.length > 0 ? currencies.join(', ') : translate('workspace.rules.spendRules.allCurrencies');

    const hasSelectedCards = !!cardIDs?.length;
    const hasMaxAmount = maxAmount.trim() !== '';
    const hasAnyCurrency = currencies.length > 0;
    const hasAnyCategory = categories.length > 0 && !isRestrictMerchantsOff;
    const hasAnyMerchant = merchantNames.some((name) => name.trim() !== '') && !isRestrictMerchantsOff;
    const hasAnyRuleApplied = hasAnyMerchant || hasAnyCategory || hasMaxAmount || hasAnyCurrency;
    const errorMessage = getErrorMessage(hasSelectedCards, hasAnyRuleApplied, translate);

    const saveRule = () => {
        if (!canWriteSpendRules) {
            return;
        }

        if (errorMessage) {
            setIsErrorVisible(true);
            return;
        }

        if (!cardIDs) {
            return;
        }

        const updatedSpendRuleForm = {
            ...spendRuleForm,
            categories: !isRestrictMerchantsOff ? categories : [],
            merchantNames: !isRestrictMerchantsOff ? spendRuleForm.merchantNames : [],
            merchantMatchTypes: !isRestrictMerchantsOff ? spendRuleForm.merchantMatchTypes : [],
        };

        if (existingFormValues && SPEND_RULE_FIELDS.every((field) => deepEqual(updatedSpendRuleForm[field], existingFormValues[field]))) {
            Navigation.goBack();
            return;
        }

        startWithLoading(() => {
            clearError();
            setExpensifyCardRule(domainAccountID, isEditingRule ? currentRuleID : rand64(), updatedSpendRuleForm, existingRule);
            clearDraftSpendRule();

            if (!isEditingRule) {
                Tab.setSelectedTab(CONST.TAB.RULES_TAB_TYPE, CONST.TAB.RULES.CARD_RESTRICTIONS);
                Navigation.goBack(ROUTES.WORKSPACE_RULES.getRoute(policyID));
                return;
            }

            Navigation.goBack();
        });
    };

    const deleteRule = () => {
        if (!existingRule) {
            return false;
        }

        deleteExpensifyCardRule(domainAccountID, currentRuleID, existingRule);
        clearDraftSpendRule();
        return true;
    };

    const isRuleBeingDeleted = existingRule?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    const canDeleteRule = canWriteSpendRules && isEditingRule && !!existingRule && !isRuleBeingDeleted;

    const {deleteIconButtonProps} = useRuleDeleteHeaderProps({
        canDelete: canDeleteRule,
        onDelete: deleteRule,
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.SPEND_RULE_DELETE,
        titleKey: 'workspace.rules.spendRules.deleteRule',
        promptKey: 'workspace.rules.spendRules.deleteRuleConfirmation',
    });

    const setSpendRuleRestrictionType = (action: ValueOf<typeof CONST.SPEND_RULES.ACTION> | null) => {
        if (!canWriteSpendRules) {
            showReadOnlyModal();
            return;
        }

        clearError();

        if (action === null) {
            setEditedIsRestrictMerchantsOff(true);
            return;
        }

        setEditedIsRestrictMerchantsOff(false);
        updateDraftSpendRule({restrictionAction: action});
    };

    const chooseCards = () => {
        if (!canWriteSpendRules) {
            return;
        }

        clearError();
        Navigation.navigate(ROUTES.RULES_SPEND_CARD.getRoute(policyID, currentRuleID));
    };

    const chooseCurrencies = () => {
        if (!canWriteSpendRules) {
            return;
        }

        clearError();

        if (!selectedCurrency) {
            openCurrenciesCurrencyMismatchModal();
            return;
        }

        Navigation.navigate(ROUTES.RULES_SPEND_CURRENCIES.getRoute(policyID, currentRuleID));
    };

    const chooseMaxAmount = () => {
        if (!canWriteSpendRules) {
            return;
        }

        clearError();

        if (!selectedCurrency) {
            openMaxAmountCurrencyMismatchModal();
            return;
        }

        Navigation.navigate(ROUTES.RULES_SPEND_MAX_AMOUNT.getRoute(policyID, currentRuleID));
    };

    const chooseMerchants = () => {
        if (!canWriteSpendRules) {
            return;
        }

        clearError();
        Navigation.navigate(ROUTES.RULES_SPEND_MERCHANTS.getRoute(policyID, currentRuleID));
    };

    const chooseCategories = () => {
        if (!canWriteSpendRules) {
            return;
        }

        clearError();
        Navigation.navigate(ROUTES.RULES_SPEND_CATEGORY.getRoute(policyID, currentRuleID));
    };

    const isAllowRestriction = restrictionAction === CONST.SPEND_RULES.ACTION.ALLOW;
    const merchantsDescription = isAllowRestriction ? translate('workspace.rules.spendRules.allowedMerchants') : translate('workspace.rules.spendRules.blockedMerchants');
    const merchantTypeDescription = isAllowRestriction ? translate('workspace.rules.spendRules.allowedMerchantTypes') : translate('workspace.rules.spendRules.blockedMerchantTypes');

    if (isEditingRule && !existingRule) {
        return <NotFoundPage />;
    }

    if (!isEditingRule && !!policy && !canWriteSpendRules) {
        return <NotFoundPage />;
    }

    const handleRestrictionActionSelect = setSpendRuleRestrictionType;

    const spendRuleSectionSentryLabel = CONST.SENTRY_LABEL.WORKSPACE.RULES.SPEND_RULE_SECTION_ITEM;

    const renderEditableMenuItem = ({
        description,
        title,
        onPress,
        sentryLabel,
        icon,
    }: {
        description: string;
        title: string;
        onPress: () => void;
        sentryLabel: SentryLabel;
        icon?: IconAsset;
    }) => (
        <MenuItem.Root
            onPress={canWriteSpendRules ? callIfAuthenticated(onPress, session) : undefined}
            sentryLabel={sentryLabel}
        >
            <MenuItem.Row>
                {!!icon && (
                    <MenuItem.Leading>
                        <MenuItem.IconNarrow src={icon} />
                    </MenuItem.Leading>
                )}
                <MenuItemField.Content name={description}>{!!title && <MenuItem.FieldValue numberOfLines={2}>{title}</MenuItem.FieldValue>}</MenuItemField.Content>
                {canWriteSpendRules && (
                    <MenuItem.Trailing>
                        <MenuItem.Chevron />
                    </MenuItem.Trailing>
                )}
            </MenuItem.Row>
        </MenuItem.Root>
    );

    const cardsMenuItem = renderEditableMenuItem({
        description: translate('workspace.rules.spendRules.cardPageTitle'),
        title: cardsMenuTitle,
        onPress: chooseCards,
        sentryLabel: spendRuleSectionSentryLabel,
        icon: icons.CreditCardHourglass,
    });

    const merchantMenuItem = renderEditableMenuItem({
        description: merchantsDescription,
        title: merchantsMenuTitle,
        onPress: chooseMerchants,
        sentryLabel: spendRuleSectionSentryLabel,
        icon: icons.Basket,
    });

    const categoryMenuItem = renderEditableMenuItem({
        description: merchantTypeDescription,
        title: categoriesMenuTitle,
        onPress: chooseCategories,
        sentryLabel: spendRuleSectionSentryLabel,
        icon: icons.Basket,
    });

    const maxAmountMenuItem = renderEditableMenuItem({
        description: translate('workspace.rules.spendRules.maxAmount'),
        title: maxAmountMenuTitle ? translate('workspace.rules.spendRules.maxAmountAbove', {amount: maxAmountMenuTitle}) : maxAmountMenuTitle,
        onPress: chooseMaxAmount,
        sentryLabel: spendRuleSectionSentryLabel,
        icon: icons.CoinsButton,
    });

    const currenciesMenuItem = renderEditableMenuItem({
        description: translate('workspace.rules.spendRules.permittedCurrencies'),
        title: currenciesMenuTitle,
        onPress: chooseCurrencies,
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.CURRENCY_SELECTOR,
        icon: icons.MoneyCircle,
    });

    const revampFormContent = (
        <>
            {cardsMenuItem}
            <View style={[styles.sectionDividerLine, styles.mh5, styles.mv3]} />
            {currenciesMenuItem}
            {maxAmountMenuItem}
            <View style={[styles.ph5, styles.pv3]}>
                <SpendRuleRestrictionTypeToggleRevamp
                    restrictionAction={!isRestrictMerchantsOff ? restrictionAction : null}
                    onSelect={handleRestrictionActionSelect}
                />
            </View>
            {!isRestrictMerchantsOff && (
                <>
                    {merchantMenuItem}
                    {categoryMenuItem}
                </>
            )}
        </>
    );

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.PAID]}
            shouldBeBlocked={!!policy?.id && !canWriteSpendRules}
        >
            <ScreenWrapper
                testID={testID}
                offlineIndicatorStyle={styles.mtAuto}
                includeSafeAreaPaddingBottom
                shouldEnableKeyboardAvoidingView={false}
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.rules.spendRules.restrictCardSpendTitle')}>
                    {!!deleteIconButtonProps && <Header.IconButton {...deleteIconButtonProps} />}
                </HeaderWithBackButtonAndTitle>
                <ScrollView contentContainerStyle={[styles.flexGrow1]}>{revampFormContent}</ScrollView>
                {canWriteSpendRules && (
                    <FormAlertWithSubmitButton
                        buttonText={translate('workspace.rules.spendRules.saveRule')}
                        containerStyles={[styles.m4, styles.mb5]}
                        message={errorMessage}
                        isAlertVisible={isErrorVisible}
                        onSubmit={saveRule}
                        isLoading={isLoading}
                        shouldShowLoadingImmediatelyOnPress={false}
                        enabledWhenOffline
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.SPEND_RULE_SAVE}
                        buttonStyles={styles.flex1}
                        buttonAndFooterContainerStyles={[styles.flexRow, styles.gap2]}
                        shouldRenderFooterAboveSubmit
                        footerContent={
                            isNewRule && (
                                <DescribeRuleButton
                                    policyID={policyID}
                                    ruleType={CONST.GENERATED_RULE.RULE_TYPE.RESTRICT_CARD_SPEND}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.SPEND_RULE_DESCRIBE}
                                    onRuleGenerated={applyGeneratedRule}
                                />
                            )
                        }
                    />
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

SpendRulePageBase.displayName = 'SpendRulePageBase';

export default SpendRulePageBase;
