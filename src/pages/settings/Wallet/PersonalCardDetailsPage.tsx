import Button from '@components/Button';
import CardUnsubmittedTransactionsPrompt from '@components/CardUnsubmittedTransactionsPrompt';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ImageSVG from '@components/ImageSVG';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PlaidCardFeedIcon from '@components/PlaidCardFeedIcon';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useActiveServer from '@hooks/useActiveServer';
import {useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';

import {isUsingNonProductionAPI} from '@libs/ApiUtils';
import navigateToCardTransactions from '@libs/CardNavigationUtils';
import {getCardFeedIcon, getPlaidInstitutionIconUrl, hasCardConnectionIssue, isPersonalCard} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';

import Navigation from '@navigation/Navigation';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import variables from '@styles/variables';

import {clearCardErrorField, deletePersonalCard, syncCard, unassignCard} from '@userActions/Card';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {cardByIdSelector} from '@selectors/Card';
import {format} from 'date-fns';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import CardDetailsActionButtons, {CardDetailsActionButton} from './CardDetailsActionButtons';
import PersonalCardDetailsHeaderMenu from './PersonalCardDetailsHeaderMenu';

type PersonalCardDetailsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.DYNAMIC_PERSONAL_CARD_DETAILS>;

function PersonalCardDetailsPage({route}: PersonalCardDetailsPageProps) {
    const {cardID} = route.params;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.PERSONAL_CARD_DETAILS.path);
    const [customCardNames] = useOnyx(ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES);
    const {activeServer} = useActiveServer();
    const {translate, formatPhoneNumber, getLocalDateFromDatetime} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const styles = useThemeStyles();
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['MoneySearch', 'RemoveMembers', 'Sync']);

    const {isOffline} = useNetwork();

    const [card] = useOnyx(ONYXKEYS.CARD_LIST, {selector: cardByIdSelector(cardID)});

    const cardBank = card?.bank ?? '';
    // Matches the wallet row, so a card the wallet says to fix also offers the fix here.
    const isCardBroken = card ? hasCardConnectionIssue(card) : false;
    const isUserPersonalCard = !!(card && isPersonalCard(card));

    const [cardholderPersonalDetails] = usePersonalDetail(card?.accountID);

    // Personal cards always belong to the current user, so fall back to the current user's personal details
    // if the personal details list doesn't yet have an entry for the card's accountID.
    const cardholder = cardholderPersonalDetails ?? (isUserPersonalCard ? currentUserPersonalDetails : undefined);
    const displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: cardholder, translate, formatPhoneNumber});
    const reimbursableSetting = card?.reimbursable ?? true;
    const isCSVImportedPersonalCard = !!(isUserPersonalCard && card && (card.bank === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD || card.bank.includes(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV)));

    const removeCardFromUser = () => {
        if (!card) {
            return;
        }
        showConfirmModal({
            title: translate('common.areYouSure'),
            prompt: (
                <CardUnsubmittedTransactionsPrompt
                    cardIDs={[card.cardID]}
                    descriptionKey="workspace.moreFeatures.companyCards.removeCardDescription"
                />
            ),
            confirmText: translate('workspace.moreFeatures.companyCards.remove'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
            unassignCard(card);
            Navigation.goBack();
        });
    };

    const updateCard = () => {
        if (!card) {
            return;
        }
        syncCard(card.cardID, card.lastScrapeResult);
    };

    const breakConnection = () => {
        if (!card) {
            return;
        }
        syncCard(card.cardID, card.lastScrapeResult, true);
    };

    const confirmDeleteCard = () => {
        if (!card) {
            return;
        }
        showConfirmModal({
            title: translate('walletPage.deleteCard'),
            prompt: translate('walletPage.deleteCardConfirmation'),
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
            Navigation.goBack(backPath, {
                afterTransition: async () => {
                    // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- this settings page never renders inside a SearchScopeProvider, so its old useOnyx already read the live transactions and reports
                    const [savedColumnLayouts, allTransactions, allReports] = await Onyx.multiGet([
                        ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST,
                        ONYXKEYS.COLLECTION.TRANSACTION,
                        ONYXKEYS.COLLECTION.REPORT,
                    ]);
                    const savedColumnLayout = savedColumnLayouts?.[card.cardID];
                    deletePersonalCard({cardID: card.cardID, card, allTransactions, allReports, savedColumnLayout});
                },
            });
        });
    };

    // Show "Break connection" only when Mock Bank requests target non-production APIs.
    const isMockBank = cardBank.includes(CONST.COMPANY_CARDS.BANK_CONNECTIONS.MOCK_BANK);
    const shouldShowBreakConnection = isMockBank && isUsingNonProductionAPI(activeServer);

    const lastScrape = card?.lastScrape
        ? format(getLocalDateFromDatetime(card.lastScrape), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING)
        : translate('workspace.moreFeatures.companyCards.neverUpdated');

    const getCardIconSource = () => {
        return getCardFeedIcon(card?.bank, illustrations, companyCardFeedIcons);
    };

    const navigateToTransactions = () => navigateToCardTransactions(cardID);

    if (!card) {
        return <NotFoundPage />;
    }

    // If somehow a non-personal card is accessed via this route, show not found
    if (card && !isUserPersonalCard) {
        return <NotFoundPage />;
    }

    const plaidUrl = getPlaidInstitutionIconUrl(card?.bank);

    return (
        <ScreenWrapper
            enableEdgeToEdgeBottomSafeAreaPadding
            testID="PersonalCardDetailsPage"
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
                            src={getCardIconSource()}
                            pointerEvents="none"
                            height={variables.cardPreviewHeight}
                            width={variables.cardPreviewWidth}
                        />
                    )}
                    <Text
                        style={styles.walletCardHolder}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                    >
                        {displayName}
                    </Text>
                </View>
                <Text style={[styles.textLabelSupporting, styles.textAlignCenter, styles.ph5, styles.mb3]}>
                    {`${translate('workspace.moreFeatures.companyCards.lastUpdated')}: ${card?.isLoadingLastUpdated ? translate('workspace.moreFeatures.companyCards.updating') : lastScrape}`}
                </Text>
                <OfflineWithFeedback
                    pendingAction={card?.pendingFields?.lastScrape}
                    errorRowStyles={[styles.ph5, styles.mb3]}
                    errors={getLatestErrorField(card ?? {}, 'lastScrape')}
                    onClose={() => {
                        if (!card) {
                            return;
                        }
                        clearCardErrorField(card.cardID, 'lastScrape');
                    }}
                >
                    <CardDetailsActionButtons style={styles.mb0}>
                        {!isCSVImportedPersonalCard && (
                            <CardDetailsActionButton
                                sentryLabel={CONST.SENTRY_LABEL.PERSONAL_CARD.UPDATE}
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
                            sentryLabel={CONST.SENTRY_LABEL.PERSONAL_CARD.VIEW_TRANSACTIONS}
                            onPress={navigateToTransactions}
                            style={styles.flexShrink0}
                        >
                            <CardDetailsActionButton.Icon src={expensifyIcons.MoneySearch} />
                            <CardDetailsActionButton.Text>{translate('workspace.common.viewTransactions')}</CardDetailsActionButton.Text>
                        </CardDetailsActionButton>
                    </CardDetailsActionButtons>
                </OfflineWithFeedback>
                {isCardBroken && (
                    <OfflineWithFeedback
                        pendingAction={card?.pendingFields?.lastScrape}
                        errorRowStyles={[styles.ph5, styles.mb3]}
                        errors={getLatestErrorField(card ?? {}, 'lastScrape')}
                        onClose={() => {
                            if (!card) {
                                return;
                            }
                            clearCardErrorField(card.cardID, 'lastScrape');
                        }}
                    >
                        <View style={[styles.ph5, styles.pv3, styles.mt1, styles.mb6, styles.flexRow, styles.alignItemsCenter, styles.gap3]}>
                            <FormHelpMessage
                                isError
                                shouldShowRedDotIndicator
                                message={translate('personalCard.brokenConnection')}
                                style={[styles.flex1, styles.mb0]}
                            />
                            <Button
                                sentryLabel={CONST.SENTRY_LABEL.PERSONAL_CARD.FIX_CONNECTION}
                                variant={CONST.BUTTON_VARIANT.DANGER}
                                size={CONST.BUTTON_SIZE.SMALL}
                                onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PERSONAL_CARD_FIX_CONNECTION.path))}
                                isDisabled={isOffline || card?.isLoadingLastUpdated}
                                style={[styles.mb0, styles.alignSelfStart]}
                            >
                                <Button.Text>{translate('personalCard.fixCard')}</Button.Text>
                            </Button>
                        </View>
                    </OfflineWithFeedback>
                )}
                {!!card && (
                    <View style={isCardBroken ? undefined : styles.mt4}>
                        <PersonalCardDetailsHeaderMenu
                            card={card}
                            cardID={cardID}
                            cardholder={cardholder}
                            customCardNames={customCardNames}
                            expensifyIcons={expensifyIcons}
                            isCSVImportedPersonalCard={isCSVImportedPersonalCard}
                            reimbursableSetting={reimbursableSetting}
                            isOffline={isOffline}
                            shouldShowBreakConnection={shouldShowBreakConnection}
                            onBreakConnection={breakConnection}
                            onUnassignCard={removeCardFromUser}
                            onDeleteCard={confirmDeleteCard}
                        />
                    </View>
                )}
            </ScrollView>
        </ScreenWrapper>
    );
}

PersonalCardDetailsPage.displayName = 'PersonalCardDetailsPage';

export default PersonalCardDetailsPage;
