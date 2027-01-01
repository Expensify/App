import cardScarf from '@assets/images/card-scarf.svg';

import UserAvatar from '@components/Avatar/UserAvatar';
import Badge from '@components/Badge';
import FrozenCardHeader from '@components/FrozenCardHeader';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ImageSVG from '@components/ImageSVG';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useAlertModals from '@hooks/useAlertModals';
import useCardFeeds from '@hooks/useCardFeeds';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrencyForExpensifyCard from '@hooks/useCurrencyForExpensifyCard';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultFundID from '@hooks/useDefaultFundID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useExpensifyCardFeeds from '@hooks/useExpensifyCardFeeds';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearCompanyCardErrorField} from '@libs/actions/CompanyCards';
import {openPolicyExpensifyCardsPage} from '@libs/actions/Policy/Policy';
import navigateToCardTransactions from '@libs/CardNavigationUtils';
import {
    getAllCardsForWorkspace,
    getCardFeedTextColor,
    getCardFeedWithDomainID,
    getCardHintText,
    getIssueNewCardDataFromCard,
    getTranslationKeyForLimitType,
    isCardFrozen,
    maskCard,
    shouldShowShippingAddressStep,
} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {parsePhoneNumber} from '@libs/PhoneNumber';
import {arePolicyRulesEnabled, canMemberWrite, getConnectedIntegration, isArchivedPolicy} from '@libs/PolicyUtils';
import {getIntegrationIcon} from '@libs/ReportUtils';
import {getSpendRuleByCardID, getSpendRuleSummaryText} from '@libs/SpendRulesUtils';

import Navigation from '@navigation/Navigation';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import CardDetailsActionButtons, {CardDetailsActionButton} from '@pages/settings/Wallet/CardDetailsActionButtons';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import {getExportMenuItem} from '@pages/workspace/companyCards/utils';

import variables from '@styles/variables';

import {
    clearIssueNewCardFlow,
    clearIssueNewCardFormData,
    deactivateCard as deactivateCardAction,
    freezeCard as freezeCardAction,
    openCardDetailsPage,
    setIssueNewCardStepAndData,
    unfreezeCard as unfreezeCardAction,
    updateSelectedExpensifyCardFeed,
} from '@userActions/Card';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationProp} from '@react-navigation/native';

import {useNavigation} from '@react-navigation/native';
import {cardByIdSelector} from '@selectors/Card';
import {Str} from 'expensify-common';
import React, {useEffect} from 'react';
import {View} from 'react-native';

type DynamicWorkspaceExpensifyCardDetailsPageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.WORKSPACE.DYNAMIC_EXPENSIFY_CARD_DETAILS | typeof SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_DETAILS
>;

type LimitHintTranslationKey = 'cardPage.smartLimit.title' | 'cardPage.monthlyLimit.title' | 'cardPage.fixedLimit.title';

function getLimitHintTranslationKey(limitType?: string): LimitHintTranslationKey | undefined {
    switch (limitType) {
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART:
            return 'cardPage.smartLimit.title';
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY:
            return 'cardPage.monthlyLimit.title';
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED:
            return 'cardPage.fixedLimit.title';
        default:
            return undefined;
    }
}

function DynamicWorkspaceExpensifyCardDetailsPage({route}: DynamicWorkspaceExpensifyCardDetailsPageProps) {
    const navigation = useNavigation<NavigationProp<SettingsNavigatorParamList>>();
    const {policyID, cardID} = route.params;
    const quickSettingsBackPath = useDynamicBackPath(DYNAMIC_ROUTES.EXPENSIFY_CARD_DETAILS.path);
    const workspaceBackPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DETAILS.path);
    const isQuickSettingsFlow = route.name === SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_DETAILS;
    const backPath = isQuickSettingsFlow ? quickSettingsBackPath : workspaceBackPath;
    const {convertToDisplayString} = useCurrencyListActions();
    const defaultFundID = useDefaultFundID(policyID);

    const {translate, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'FreezeCard',
        'MoneySearch',
        'Trashcan',
        'CreditCardLock',
        'XeroSquare',
        'QBOSquare',
        'IntuitSquare',
        'NetSuiteSquare',
        'IntacctSquare',
        'QBDSquare',
        'CertiniaSquare',
        'RilletSquare',
        'DualEntrySquare',
        'CampfireSquare',
        'DigitsSquare',
        'ZohoBooksSquare',
        'BusinessCentralSquare',
        'OdooSquare',
        'CountSquare',
        'GustoSquare',
    ]);
    const illustrations = useMemoizedLazyIllustrations(['ExpensifyCardImage']);
    const styles = useThemeStyles();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const StyleUtils = useStyleUtils();
    const {showConfirmModal} = useConfirmModal();
    const {showOfflineModal} = useAlertModals();

    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const [cardFromCardList] = useOnyx(ONYXKEYS.CARD_LIST, {
        selector: cardByIdSelector(cardID),
    });
    const [cardFeeds] = useCardFeeds(policyID);
    const expensifyCardSettings = useExpensifyCardFeeds(policyID);
    const [fundCardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${defaultFundID}`);
    const [allFeedsCards] = useOnyx(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST);
    const workspaceCards = getAllCardsForWorkspace(defaultFundID, allFeedsCards, cardFeeds, expensifyCardSettings, /* includeDeactivated */ true);

    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`);
    const syncingAccountingIntegration = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.find((integration) => integration === connectionSyncProgress?.connectionName);
    const connectedIntegration = getConnectedIntegration(policy, CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES) ?? syncingAccountingIntegration;

    const workspaceCard = workspaceCards?.[cardID];
    const card = workspaceCard ?? cardFromCardList;
    const cardFundID = card?.fundID ? Number(card.fundID) : defaultFundID;
    const currency = useCurrencyForExpensifyCard({
        policyID,
        fundID: cardFundID,
    });
    const [cardholder] = usePersonalDetail(card?.accountID);
    const cardholderLogin = cardholder?.login ?? '';
    const cardholderPhoneNumber = Str.isSMSLogin(cardholderLogin) ? Str.removeSMSDomain(cardholderLogin) : undefined;
    const cardholderContact = cardholderPhoneNumber ? (parsePhoneNumber(cardholderPhoneNumber).number?.international ?? cardholderPhoneNumber) : cardholderLogin;
    const isVirtual = !!card?.nameValuePairs?.isVirtual;
    const formattedAvailableSpendAmount = convertToDisplayString(card?.availableSpend, currency);
    const formattedLimit = convertToDisplayString(card?.nameValuePairs?.unapprovedExpenseLimit, currency);
    const displayName = temporaryGetDisplayNameOrDefault({
        passedPersonalDetails: cardholder,
        translate,
        formatPhoneNumber,
    });
    const exportMenuItem = getExportMenuItem(connectedIntegration, policyID, translate, styles, policy, card);
    const translationForLimitType = getTranslationKeyForLimitType(card?.nameValuePairs?.limitType);
    const remainingLimitHintTranslationKey = getLimitHintTranslationKey(card?.nameValuePairs?.limitType);
    const remainingLimitHint = remainingLimitHintTranslationKey ? translate(remainingLimitHintTranslationKey, formattedAvailableSpendAmount) : undefined;
    const canWriteExpensifyCard = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD);
    const canEditSpendRules = canWriteExpensifyCard && arePolicyRulesEnabled(policy, policyCategories);
    const isDeactivated = card?.state === CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED;
    const isCardOpen = card?.state === CONST.EXPENSIFY_CARD.STATE.OPEN;

    const fetchCardDetails = () => {
        openCardDetailsPage(Number(cardID));
    };

    const {isOffline} = useNetwork({onReconnect: fetchCardDetails});
    useEffect(() => fetchCardDetails(), [fetchCardDetails]);

    useEffect(() => {
        if (!canWriteExpensifyCard) {
            return;
        }
        if (!defaultFundID || defaultFundID === CONST.DEFAULT_NUMBER_ID) {
            return;
        }
        if (fundCardSettings?.isLoading) {
            return;
        }
        if (fundCardSettings?.hasOnceLoaded) {
            return;
        }

        openPolicyExpensifyCardsPage(policyID, defaultFundID);
    }, [canWriteExpensifyCard, defaultFundID, fundCardSettings?.hasOnceLoaded, fundCardSettings?.isLoading, policyID]);

    const deactivateCard = () => {
        showConfirmModal({
            title: translate('workspace.card.deactivateCardModal.deactivateCard'),
            shouldSetModalVisibility: false,
            prompt: translate('workspace.card.deactivateCardModal.deactivateConfirmation'),
            confirmText: translate('workspace.card.deactivateCardModal.deactivate'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }

            if (!card) {
                Navigation.goBack(undefined, {
                    afterTransition: () => deactivateCardAction(defaultFundID, card),
                });
                return;
            }

            // The issue card flow issues on the selected feed, so the new card goes on the old card's feed
            if (cardFundID !== defaultFundID) {
                updateSelectedExpensifyCardFeed(cardFundID, policyID);
            }

            // The card leaves Onyx as soon as it's deactivated, so its details are saved for the new card first
            const issueNewCardData = getIssueNewCardDataFromCard(
                card,
                cardholder?.login ?? '',
                currency,
                getSpendRuleByCardID(expensifyCardSettings, cardID)?.formValues,
                cardholder?.timezone?.selected,
            );

            // An unfinished issue card flow can hold another member's shipping address
            clearIssueNewCardFlow(policyID);
            clearIssueNewCardFormData();
            setIssueNewCardStepAndData({
                policyID,
                data: issueNewCardData,
                step: shouldShowShippingAddressStep(issueNewCardData) ? CONST.EXPENSIFY_CARD.STEP.SHIPPING_ADDRESS : CONST.EXPENSIFY_CARD.STEP.CONFIRMATION,
                isChangeAssigneeDisabled: true,
            });

            // The issue card flow only opens over workspace pages, so card details opened from a chat close first
            if (isQuickSettingsFlow) {
                Navigation.dismissModal({
                    afterTransition: () =>
                        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DEACTIVATED.path, ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID)), {
                            afterTransition: () => deactivateCardAction(defaultFundID, card),
                        }),
                });
                return;
            }

            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DEACTIVATED.path, workspaceBackPath), {
                forceReplace: true,
                afterTransition: () => deactivateCardAction(defaultFundID, card),
            });
        });
    };

    const handleFreezePress = () => {
        showConfirmModal({
            title: `${translate('cardPage.freezeCard')}?`,
            shouldSetModalVisibility: false,
            prompt: translate('cardPage.freezeDescription'),
            confirmText: translate('cardPage.freezeCard'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM || !card) {
                return;
            }
            freezeCardAction(Number(card?.fundID ?? defaultFundID ?? CONST.DEFAULT_NUMBER_ID), card, session?.accountID ?? CONST.DEFAULT_NUMBER_ID);
        });
    };

    const handleUnfreezePress = () => {
        showConfirmModal({
            title: `${translate('cardPage.unfreezeCard')}?`,
            shouldSetModalVisibility: false,
            prompt: translate('cardPage.unfreezeDescription'),
            confirmText: translate('cardPage.unfreezeCard'),
            cancelText: translate('common.cancel'),
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM || !card) {
                return;
            }
            unfreezeCardAction(Number(card?.fundID ?? defaultFundID ?? CONST.DEFAULT_NUMBER_ID), card, session?.accountID ?? CONST.DEFAULT_NUMBER_ID);
        });
    };

    const spendRule = getSpendRuleByCardID(expensifyCardSettings, cardID);
    const spendRulesSummary = spendRule ? getSpendRuleSummaryText(spendRule.formValues, currency, translate, convertToDisplayString) : [];

    const navigateToSpendRules = () => {
        if (!spendRule) {
            navigation.navigate(SCREENS.WORKSPACE.RULES_SPEND_NEW, {policyID});
            return;
        }

        navigation.navigate(SCREENS.WORKSPACE.RULES_SPEND_EDIT, {
            policyID,
            ruleID: spendRule.ruleID,
        });
    };

    const navigateToTransactions = () => navigateToCardTransactions(cardID);

    const spendRulesTitleComponent = (
        <View>
            {spendRulesSummary.map((summary) => (
                <Text
                    key={summary}
                    numberOfLines={2}
                >
                    {summary}
                </Text>
            ))}
        </View>
    );

    const canManageCardFreeze = canWriteExpensifyCard && !!card;
    const scarfOverlayStyle = {
        top: 0,
        left: (variables.cardPreviewWidth - variables.cardScarfOverlayWidth) / 2,
        zIndex: variables.cardScarfOverlayZIndex,
        width: variables.cardScarfOverlayWidth,
        height: variables.cardScarfOverlayHeight,
    };
    const workspaceCardImage = (
        <>
            <ImageSVG
                contentFit="contain"
                src={illustrations.ExpensifyCardImage}
                pointerEvents="none"
                height={variables.cardPreviewHeight}
                width={variables.cardPreviewWidth}
            />
            <Text
                style={[styles.walletCardHolder, {color: getCardFeedTextColor(CONST.EXPENSIFY_CARD.BANK)}]}
                numberOfLines={1}
                ellipsizeMode="tail"
            >
                {displayName}
            </Text>
            <Badge
                badgeStyles={styles.cardBadge}
                textStyles={styles.cardBadgeText}
                text={translate(isVirtual ? 'workspace.expensifyCard.virtual' : 'workspace.expensifyCard.physical')}
            />
        </>
    );
    // Archived workspaces don't show cards, so a direct link to one shouldn't open it either.
    if (isArchivedPolicy(policy) || !card) {
        return <NotFoundPage />;
    }

    const cardNameRoute = buildDynamicRoute(DYNAMIC_ROUTES.EXPENSIFY_CARD_NAME.path);
    const cardLimitRoute = buildDynamicRoute(DYNAMIC_ROUTES.EXPENSIFY_CARD_LIMIT.path);
    const cardExportRoute = buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_EXPORT.getRoute(getCardFeedWithDomainID(card.bank, card.fundID ?? defaultFundID), String(card.cardID)));

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="DynamicWorkspaceExpensifyCardDetailsPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('cardPage.expensifyCard')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <ScrollView addBottomSafeAreaPadding>
                    {canManageCardFreeze && isCardFrozen(card) ? (
                        <FrozenCardHeader
                            isWorkspaceAdmin={canWriteExpensifyCard}
                            frozenByAccountID={card?.nameValuePairs?.frozen?.byAccountID}
                            frozenDate={card?.nameValuePairs?.frozen?.date}
                            style={styles.mt8}
                            onUnfreezePress={handleUnfreezePress}
                            cardPreview={
                                <View
                                    style={[
                                        styles.pRelative,
                                        styles.alignSelfCenter,
                                        StyleUtils.getWidthStyle(variables.cardPreviewWidth),
                                        StyleUtils.getHeight(variables.cardScarfOverlayHeight),
                                    ]}
                                >
                                    <View style={styles.walletCard}>{workspaceCardImage}</View>
                                    <View
                                        pointerEvents="none"
                                        style={[styles.pAbsolute, scarfOverlayStyle]}
                                    >
                                        <ImageSVG
                                            src={cardScarf}
                                            contentFit="contain"
                                            width="100%"
                                            height="100%"
                                        />
                                    </View>
                                </View>
                            }
                            canUnfreezeCard={canManageCardFreeze}
                            onAskToUnfreezePress={() => {}}
                        >
                            <CardDetailsActionButton
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DETAILS_VIEW_TRANSACTIONS}
                                onPress={navigateToTransactions}
                                innerStyles={styles.ph2}
                                style={styles.w100}
                            >
                                <CardDetailsActionButton.Icon src={expensifyIcons.MoneySearch} />
                                <CardDetailsActionButton.Text>{translate('workspace.common.viewTransactions')}</CardDetailsActionButton.Text>
                            </CardDetailsActionButton>
                        </FrozenCardHeader>
                    ) : (
                        <View style={[styles.walletCard, styles.mb3, styles.mt8]}>{workspaceCardImage}</View>
                    )}
                    {(!isCardFrozen(card) || !canManageCardFreeze) && (
                        <CardDetailsActionButtons>
                            {canManageCardFreeze && isCardOpen && !isCardFrozen(card) && (
                                <CardDetailsActionButton
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DETAILS_FREEZE}
                                    onPress={handleFreezePress}
                                    isDisabled={isOffline}
                                >
                                    <CardDetailsActionButton.Icon src={expensifyIcons.FreezeCard} />
                                    <CardDetailsActionButton.Text>{translate('cardPage.freezeCard')}</CardDetailsActionButton.Text>
                                </CardDetailsActionButton>
                            )}
                            <CardDetailsActionButton
                                onPress={navigateToTransactions}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DETAILS_VIEW_TRANSACTIONS}
                            >
                                <CardDetailsActionButton.Icon src={expensifyIcons.MoneySearch} />
                                <CardDetailsActionButton.Text>{translate('workspace.common.viewTransactions')}</CardDetailsActionButton.Text>
                            </CardDetailsActionButton>
                        </CardDetailsActionButtons>
                    )}

                    <OfflineWithFeedback pendingAction={card?.nameValuePairs?.pendingFields?.cardTitle}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DETAILS_CARD_NAME}
                            name={translate('workspace.card.issueNewCard.cardName')}
                            onPress={canWriteExpensifyCard ? () => Navigation.navigate(cardNameRoute) : undefined}
                            linkRoute={cardNameRoute}
                            value={card?.nameValuePairs?.cardTitle}
                        />
                    </OfflineWithFeedback>
                    {!!cardholderContact && (
                        <MenuItemField
                            name={translate('workspace.card.issueNewCard.cardholderContact')}
                            value={cardholderContact}
                            numberOfLinesValue={0}
                            isValueSelectable
                        />
                    )}
                    <MenuItemField
                        name={translate(isVirtual ? 'cardPage.virtualCardNumber' : 'cardPage.physicalCardNumber')}
                        value={maskCard(card?.lastFourPAN)}
                    />
                    {spendRulesSummary.length > 0 && (
                        <MenuItem.Root accessibilityLabel={spendRulesSummary.join('. ')}>
                            <MenuItem.Row>
                                <MenuItemField.Content name={translate('cardPage.spendRules')}>{spendRulesTitleComponent}</MenuItemField.Content>
                            </MenuItem.Row>
                        </MenuItem.Root>
                    )}
                    <OfflineWithFeedback pendingAction={card?.pendingFields?.availableSpend}>
                        <MenuItem.Root>
                            <MenuItemField.Row
                                name={translate('cardPage.availableSpend')}
                                value={formattedAvailableSpendAmount}
                            />
                            {!!remainingLimitHint && <MenuItem.HelpText message={remainingLimitHint} />}
                        </MenuItem.Root>
                    </OfflineWithFeedback>
                    <OfflineWithFeedback pendingAction={card?.nameValuePairs?.pendingFields?.limitType}>
                        <MenuItem.Root
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DETAILS_LIMIT_TYPE}
                            onPress={
                                canWriteExpensifyCard ? callIfAuthenticated(() => Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.EXPENSIFY_CARD_LIMIT_TYPE.path)), session) : undefined
                            }
                            linkRoute={getLinkRouteIfAuthenticated(buildDynamicRoute(DYNAMIC_ROUTES.EXPENSIFY_CARD_LIMIT_TYPE.path), session)}
                        >
                            <MenuItemField.Row
                                name={translate('workspace.card.issueNewCard.limitType')}
                                value={translationForLimitType ? translate(translationForLimitType) : ''}
                            >
                                {!!canWriteExpensifyCard && <MenuItem.Chevron />}
                            </MenuItemField.Row>
                            <MenuItem.HelpText
                                message={getCardHintText(card?.nameValuePairs?.validFrom, card?.nameValuePairs?.validThru, cardholder?.timezone?.selected, dateFnsLocale, translate)}
                            />
                        </MenuItem.Root>
                    </OfflineWithFeedback>
                    <OfflineWithFeedback pendingAction={card?.nameValuePairs?.pendingFields?.unapprovedExpenseLimit}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DETAILS_LIMIT}
                            name={translate('workspace.expensifyCard.cardLimit')}
                            onPress={canWriteExpensifyCard ? () => Navigation.navigate(cardLimitRoute) : undefined}
                            linkRoute={cardLimitRoute}
                            value={formattedLimit}
                        />
                    </OfflineWithFeedback>
                    <View style={styles.mt6}>
                        {canEditSpendRules && (
                            <MenuItemAction
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DETAILS_EDIT_SPEND_RULES}
                                icon={expensifyIcons.CreditCardLock}
                                title={translate('cardPage.editSpendRules')}
                                onPress={navigateToSpendRules}
                            />
                        )}
                        {canWriteExpensifyCard && !isDeactivated && (
                            <View style={styles.mb1}>
                                <MenuItemAction
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DETAILS_DEACTIVATE}
                                    icon={expensifyIcons.Trashcan}
                                    title={translate('workspace.expensifyCard.deactivate')}
                                    onPress={() => (isOffline ? showOfflineModal() : deactivateCard())}
                                />
                            </View>
                        )}
                    </View>
                    {exportMenuItem?.shouldShowMenuItem ? (
                        <>
                            <View style={[styles.mh5, styles.pt3, styles.borderTop]}>
                                <Text style={[styles.textNormal, styles.textStrong, styles.mv3]}>{translate('workspace.common.accounting')}</Text>
                            </View>
                            <OfflineWithFeedback
                                pendingAction={exportMenuItem?.exportType ? card?.nameValuePairs?.pendingFields?.[exportMenuItem.exportType] : undefined}
                                errorRowStyles={[styles.ph5, styles.mb3]}
                                errors={exportMenuItem.exportType ? getLatestErrorField(card?.nameValuePairs ?? {}, exportMenuItem.exportType) : undefined}
                                onClose={() => {
                                    if (!exportMenuItem.exportType) {
                                        return;
                                    }
                                    clearCompanyCardErrorField(Number(card?.fundID ?? defaultFundID), cardID, CONST.EXPENSIFY_CARD.BANK, exportMenuItem.exportType);
                                }}
                            >
                                <MenuItem.Root
                                    onPress={canWriteExpensifyCard ? callIfAuthenticated(() => Navigation.navigate(cardExportRoute), session) : undefined}
                                    linkRoute={canWriteExpensifyCard ? getLinkRouteIfAuthenticated(cardExportRoute, session) : undefined}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.CARD_EXPORT}
                                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                                >
                                    <MenuItem.Row>
                                        {exportMenuItem.shouldShowMenuItemIcon && (
                                            <MenuItem.Leading>
                                                <UserAvatar
                                                    accountID={CONST.DEFAULT_NUMBER_ID}
                                                    source={getIntegrationIcon(connectedIntegration, expensifyIcons, policy)}
                                                    size={CONST.AVATAR_SIZE.X_SMALL}
                                                />
                                            </MenuItem.Leading>
                                        )}
                                        <MenuItem.Content>
                                            {!exportMenuItem.shouldHideMenuItemDescription && !!exportMenuItem.description && (
                                                <MenuItem.FieldName>{exportMenuItem.description}</MenuItem.FieldName>
                                            )}
                                            <MenuItem.FieldValue
                                                numberOfLines={2}
                                                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                                            >
                                                {exportMenuItem.title ?? ''}
                                            </MenuItem.FieldValue>
                                        </MenuItem.Content>
                                        {canWriteExpensifyCard && (
                                            <MenuItem.Trailing>
                                                <MenuItem.Chevron />
                                            </MenuItem.Trailing>
                                        )}
                                    </MenuItem.Row>
                                </MenuItem.Root>
                            </OfflineWithFeedback>
                        </>
                    ) : null}
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicWorkspaceExpensifyCardDetailsPage;
