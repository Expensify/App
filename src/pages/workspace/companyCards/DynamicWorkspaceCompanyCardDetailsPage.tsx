import UserAvatar from '@components/Avatar/UserAvatar';
import CardUnsubmittedTransactionsPrompt from '@components/CardUnsubmittedTransactionsPrompt';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ImageSVG from '@components/ImageSVG';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PlaidCardFeedIcon from '@components/PlaidCardFeedIcon';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useActiveServer from '@hooks/useActiveServer';
import useCardFeeds from '@hooks/useCardFeeds';
import useCardsList from '@hooks/useCardsList';
import {useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useConfirmModal from '@hooks/useConfirmModal';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';

import {isUsingNonProductionAPI} from '@libs/ApiUtils';
import navigateToCardTransactions from '@libs/CardNavigationUtils';
import {
    getCardFeedIcon,
    getCardFeedTextColor,
    getCardLastUpdated,
    getCompanyCardFeed,
    getCompanyFeeds,
    getDefaultCardName,
    getDomainOrWorkspaceAccountID,
    getPlaidInstitutionIconUrl,
    maskCardNumber,
} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {getConnectedIntegration} from '@libs/PolicyUtils';
import {getIntegrationIcon} from '@libs/ReportUtils';

import Navigation from '@navigation/Navigation';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import CardDetailsActionButtons, {CardDetailsActionButton} from '@pages/settings/Wallet/CardDetailsActionButtons';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import variables from '@styles/variables';

import {clearCompanyCardErrorField, unassignWorkspaceCompanyCard, updateWorkspaceCompanyCard} from '@userActions/CompanyCards';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {CompanyCardFeedWithDomainID} from '@src/types/onyx';

import {authTokenTypeSelector} from '@selectors/Session';
import {format, parseISO} from 'date-fns';
import React, {useState} from 'react';
import {View} from 'react-native';

import {getExportMenuItem} from './utils';

type DynamicWorkspaceCompanyCardDetailsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS>;

function DynamicWorkspaceCompanyCardDetailsPage({route}: DynamicWorkspaceCompanyCardDetailsPageProps) {
    const {policyID, feed, cardID} = route.params;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.path);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Server feeds can have commercial names such as cdfbmo that the company feed types do not cover.
    const feedName = decodeURIComponent(feed) as CompanyCardFeedWithDomainID;
    const bank = getCompanyCardFeed(feedName);

    const {translate, formatPhoneNumber, getLocalDateFromDatetime} = useLocalize();
    const styles = useThemeStyles();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'MoneySearch',
        'RemoveMembers',
        'Sync',
        'Trashcan',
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
    const {isOffline} = useNetwork();
    const {showConfirmModal} = useConfirmModal();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();

    const policy = usePolicy(policyID);
    const {canWrite: canWriteCompanyCards} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS);
    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`);
    const {activeServer} = useActiveServer();
    const [allBankCards] = useCardsList(feedName);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [cardFeeds] = useCardFeeds(policyID);

    const [isUnassigning, setIsUnassigning] = useState(false);

    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;
    const syncingAccountingIntegration = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.find((integration) => integration === connectionSyncProgress?.connectionName);
    const connectedIntegration = getConnectedIntegration(policy, CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES) ?? syncingAccountingIntegration;

    // Prefer feed-scoped card from WORKSPACE_CARDS_LIST to maintain proper access control.
    // Only use CARD_LIST as fallback if card is being unassigned (has pendingAction: DELETE).
    // This prevents showing cards from other feeds/workspaces via deep links while still
    // preventing NotHerePage flash during the unassignment flow.
    const feedScopedCard = allBankCards?.[cardID];
    const globalCard = cardList?.[cardID];
    const isCardBeingUnassigned = globalCard?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    const card = feedScopedCard ?? (isCardBeingUnassigned ? globalCard : undefined);

    const [cardholder] = usePersonalDetail(card?.accountID);
    const displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: cardholder, translate, formatPhoneNumber});
    const exportMenuItem = getExportMenuItem(connectedIntegration, policyID, translate, styles, policy, card);

    const companyFeeds = getCompanyFeeds(cardFeeds);
    const domainOrWorkspaceAccountID = getDomainOrWorkspaceAccountID(workspaceAccountID, companyFeeds[feedName]);
    const plaidUrl = getPlaidInstitutionIconUrl(feedName);

    // Show "Break connection" only when Mock Bank requests target non-production APIs.
    const isMockBank = bank?.includes(CONST.COMPANY_CARDS.BANK_CONNECTIONS.MOCK_BANK);
    const shouldShowBreakConnection = isMockBank && isUsingNonProductionAPI(activeServer);

    const lastUpdatedText = card ? getCardLastUpdated(card, translate, getLocalDateFromDatetime).text : translate('workspace.moreFeatures.companyCards.neverUpdated');

    const errorRowStyles = [styles.ph5, styles.mb3];

    const unassignCard = () => {
        if (card) {
            setIsUnassigning(true);
            unassignWorkspaceCompanyCard(domainOrWorkspaceAccountID, bank, card);
        }
        Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.goBack());
    };

    const confirmUnassignCard = () => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (!card) {
            return;
        }

        showConfirmModal({
            shouldSetModalVisibility: false,
            title: translate('common.areYouSure'),
            prompt: (
                <CardUnsubmittedTransactionsPrompt
                    cardIDs={[card.cardID]}
                    descriptionKey="workspace.moreFeatures.companyCards.unassignCardDescription"
                />
            ),
            confirmText: translate('workspace.moreFeatures.companyCards.unassign'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            unassignCard();
        });
    };

    const updateCard = () => {
        updateWorkspaceCompanyCard(domainOrWorkspaceAccountID, cardID, bank, card?.lastScrapeResult);
    };

    const breakConnection = () => {
        updateWorkspaceCompanyCard(domainOrWorkspaceAccountID, cardID, bank, card?.lastScrapeResult, true);
    };

    const navigateToTransactions = () => navigateToCardTransactions(cardID);

    const cardExportRoute = buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_EXPORT.getRoute(feedName, cardID));

    const openExportAccountPicker = () => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        Navigation.navigate(cardExportRoute);
    };

    // Don't show NotFoundPage while this page is unassigning the card.
    if (!isUnassigning && (!card || isCardBeingUnassigned)) {
        return <NotFoundPage />;
    }

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="DynamicWorkspaceCompanyCardDetailsPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.moreFeatures.companyCards.cardDetails')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <ScrollView addBottomSafeAreaPadding>
                    <View style={[styles.walletCard, styles.mb3]}>
                        {plaidUrl ? (
                            <PlaidCardFeedIcon
                                plaidUrl={plaidUrl}
                                isLarge
                            />
                        ) : (
                            <ImageSVG
                                contentFit="contain"
                                src={getCardFeedIcon(card?.bank, illustrations, companyCardFeedIcons)}
                                pointerEvents="none"
                                height={variables.cardPreviewHeight}
                                width={variables.cardPreviewWidth}
                            />
                        )}
                        <Text
                            style={[styles.walletCardHolder, {color: getCardFeedTextColor(feedName)}]}
                            numberOfLines={1}
                            ellipsizeMode="tail"
                        >
                            {displayName}
                        </Text>
                    </View>
                    <Text style={[styles.textLabelSupporting, styles.textAlignCenter, styles.ph5, styles.mb3]}>
                        {`${translate('workspace.moreFeatures.companyCards.lastUpdated')}: ${lastUpdatedText}`}
                    </Text>
                    <OfflineWithFeedback
                        pendingAction={card?.pendingFields?.lastScrape}
                        errorRowStyles={errorRowStyles}
                        errors={getLatestErrorField(card ?? {}, 'lastScrape')}
                        onClose={() => clearCompanyCardErrorField(domainOrWorkspaceAccountID, cardID, bank, 'lastScrape', true)}
                    >
                        <CardDetailsActionButtons>
                            {canWriteCompanyCards && (
                                <CardDetailsActionButton
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.UPDATE_CARD}
                                    onPress={updateCard}
                                    isDisabled={isOffline || card?.isLoadingLastUpdated}
                                    isLoading={card?.isLoadingLastUpdated}
                                    style={styles.flexShrink0}
                                >
                                    <CardDetailsActionButton.Icon src={expensifyIcons.Sync} />
                                    <CardDetailsActionButton.Text>{translate('workspace.moreFeatures.companyCards.updateCard')}</CardDetailsActionButton.Text>
                                </CardDetailsActionButton>
                            )}
                            <CardDetailsActionButton
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.VIEW_TRANSACTIONS}
                                onPress={navigateToTransactions}
                                style={styles.flexShrink0}
                            >
                                <CardDetailsActionButton.Icon src={expensifyIcons.MoneySearch} />
                                <CardDetailsActionButton.Text>{translate('workspace.common.viewTransactions')}</CardDetailsActionButton.Text>
                            </CardDetailsActionButton>
                        </CardDetailsActionButtons>
                    </OfflineWithFeedback>
                    <OfflineWithFeedback
                        pendingAction={card?.nameValuePairs?.pendingFields?.cardTitle}
                        errorRowStyles={errorRowStyles}
                        errors={getLatestErrorField(card?.nameValuePairs ?? {}, 'cardTitle')}
                        onClose={() => clearCompanyCardErrorField(domainOrWorkspaceAccountID, cardID, bank, 'cardTitle')}
                    >
                        <MenuItemField
                            name={translate('workspace.moreFeatures.companyCards.cardName')}
                            onPress={canWriteCompanyCards ? () => Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARD_EDIT_CARD_NAME.getRoute(policyID, cardID, feedName)) : undefined}
                            linkRoute={ROUTES.WORKSPACE_COMPANY_CARD_EDIT_CARD_NAME.getRoute(policyID, cardID, feedName)}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.CARD_NAME}
                            value={card?.nameValuePairs?.cardTitle ?? getDefaultCardName(cardholder?.displayName)}
                        >
                            {!!card?.nameValuePairs?.errorFields?.cardTitle && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                        </MenuItemField>
                    </OfflineWithFeedback>
                    <MenuItemField
                        name={translate('workspace.moreFeatures.companyCards.cardNumber')}
                        value={maskCardNumber(card?.cardName ?? '', bank, true)}
                        numberOfLinesValue={3}
                    />
                    <OfflineWithFeedback
                        pendingAction={card?.pendingFields?.scrapeMinDate}
                        errorRowStyles={errorRowStyles}
                        errors={getLatestErrorField(card ?? {}, 'scrapeMinDate')}
                        onClose={() => clearCompanyCardErrorField(domainOrWorkspaceAccountID, cardID, bank, 'scrapeMinDate', true)}
                    >
                        <MenuItemField
                            name={translate('workspace.moreFeatures.companyCards.transactionStartDate')}
                            onPress={
                                canWriteCompanyCards ? () => Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARD_EDIT_TRANSACTION_START_DATE.getRoute(policyID, cardID, feedName)) : undefined
                            }
                            linkRoute={ROUTES.WORKSPACE_COMPANY_CARD_EDIT_TRANSACTION_START_DATE.getRoute(policyID, cardID, feedName)}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.TRANSACTION_START_DATE}
                            value={card?.scrapeMinDate ? format(parseISO(card.scrapeMinDate), CONST.DATE.FNS_FORMAT_STRING) : ''}
                        >
                            {!!card?.errorFields?.scrapeMinDate && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                        </MenuItemField>
                    </OfflineWithFeedback>
                    {canWriteCompanyCards && shouldShowBreakConnection && (
                        <MenuItemAction
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.BREAK_CONNECTION}
                            icon={expensifyIcons.Trashcan}
                            isDisabled={isOffline || card?.isLoadingLastUpdated}
                            title="Break connection (Testing)"
                            onPress={breakConnection}
                        />
                    )}
                    {canWriteCompanyCards && (
                        <View style={styles.mb1}>
                            <MenuItemAction
                                icon={expensifyIcons.RemoveMembers}
                                title={translate('workspace.moreFeatures.companyCards.unassignCard')}
                                onPress={confirmUnassignCard}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.UNASSIGN_CARD}
                            />
                        </View>
                    )}
                    {exportMenuItem?.shouldShowMenuItem ? (
                        <>
                            <View style={[styles.mh5, styles.pt3, styles.borderTop]}>
                                <Text style={[styles.textNormal, styles.textStrong, styles.mv3]}>{translate('workspace.common.accounting')}</Text>
                            </View>
                            <OfflineWithFeedback
                                pendingAction={exportMenuItem?.exportType ? card?.nameValuePairs?.pendingFields?.[exportMenuItem.exportType] : undefined}
                                errorRowStyles={errorRowStyles}
                                errors={exportMenuItem.exportType ? getLatestErrorField(card?.nameValuePairs ?? {}, exportMenuItem.exportType) : undefined}
                                onClose={() => {
                                    if (!exportMenuItem.exportType) {
                                        return;
                                    }
                                    clearCompanyCardErrorField(domainOrWorkspaceAccountID, cardID, bank, exportMenuItem.exportType);
                                }}
                            >
                                <MenuItem.Root
                                    onPress={canWriteCompanyCards ? callIfAuthenticated(openExportAccountPicker, session) : undefined}
                                    // A link would let Cmd+click open the picker in a new tab and skip the no-access modal.
                                    linkRoute={isDelegateAccessRestricted ? undefined : getLinkRouteIfAuthenticated(cardExportRoute, session)}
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
                                        {canWriteCompanyCards && (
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

export default DynamicWorkspaceCompanyCardDetailsPage;
