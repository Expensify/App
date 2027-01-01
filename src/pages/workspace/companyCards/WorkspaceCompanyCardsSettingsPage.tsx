import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useCardFeeds from '@hooks/useCardFeeds';
import useCardsList from '@hooks/useCardsList';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListState} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {clearErrorField, deleteWorkspaceCompanyCardFeed, setAddNewCompanyCardStepAndData, setWorkspaceCompanyCardTransactionLiability} from '@libs/actions/CompanyCards';
import {
    getCompanyCardFeed,
    getCompanyFeeds,
    getCustomOrFormattedFeedName,
    getDomainOrWorkspaceAccountID,
    getEffectiveFeedReimbursable,
    getSelectedFeed,
    isCSVUploadFeed,
    isDirectFeed,
} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {startCardFeedRefresh} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {CompanyCardFeedWithDomainID} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

type WorkspaceCompanyCardsSettingsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARDS_SETTINGS>;

function WorkspaceCompanyCardsSettingsPage({
    route: {
        params: {policyID},
    },
}: WorkspaceCompanyCardsSettingsPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const policy = usePolicy(policyID);
    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;

    const [cardFeeds] = useCardFeeds(policyID);
    const [lastSelectedFeed] = useOnyx(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`);
    const [countryByIp] = useOnyx(ONYXKEYS.COUNTRY);
    const {currencyList} = useCurrencyListState();

    const selectedFeed = getSelectedFeed(lastSelectedFeed, cardFeeds);
    const feed = selectedFeed ? getCompanyCardFeed(selectedFeed) : undefined;
    const {showConfirmModal} = useConfirmModal();

    const [cardsList] = useCardsList(selectedFeed);
    const icons = useMemoizedLazyExpensifyIcons(['Sync', 'Trashcan', 'Table']);
    const feedName = selectedFeed ? getCustomOrFormattedFeedName(translate, feed, cardFeeds?.[selectedFeed]?.customFeedName) : undefined;
    const companyFeeds = getCompanyFeeds(cardFeeds);
    const selectedFeedData = selectedFeed ? companyFeeds[selectedFeed] : undefined;
    const liabilityType = selectedFeedData?.liabilityType;
    const isPersonal = liabilityType === CONST.COMPANY_CARDS.DELETE_TRANSACTIONS.ALLOW;
    const domainOrWorkspaceAccountID = getDomainOrWorkspaceAccountID(workspaceAccountID, selectedFeedData);
    const isPending = !!selectedFeedData?.pending;
    const isDirectFeedType = isDirectFeed(feed);
    const isCsvFeed = isCSVUploadFeed(feed);

    let statementCloseDate;
    if (!selectedFeedData?.statementPeriodEndDay) {
        statementCloseDate = undefined;
    } else if (typeof selectedFeedData?.statementPeriodEndDay === 'number') {
        statementCloseDate = selectedFeedData.statementPeriodEndDay;
    } else {
        statementCloseDate = translate(`workspace.companyCards.statementCloseDate.${selectedFeedData.statementPeriodEndDay}`);
    }

    const effectiveReimbursable = getEffectiveFeedReimbursable(selectedFeedData?.forceReimbursable);
    const reimbursable = effectiveReimbursable ? translate(`workspace.companyCards.reimbursable.${effectiveReimbursable}`) : '';

    const navigateToChangeFeedName = () => {
        Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_SETTINGS_FEED_NAME.getRoute(policyID));
    };

    const navigateToChangeStatementCloseDate = () => {
        Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_SETTINGS_STATEMENT_CLOSE_DATE.getRoute(policyID));
    };

    const navigateToChangeReimbursable = () => {
        Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_SETTINGS_REIMBURSABLE.getRoute(policyID));
    };

    const deleteCompanyCardFeed = () => {
        Navigation.goBack(undefined, {
            afterTransition: () => {
                if (!feed) {
                    return;
                }
                const {cardList, ...cards} = cardsList ?? {};
                const cardIDs = Object.keys(cards);
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Server feeds can have commercial names such as cdfbmo that the company feed types do not cover.
                const feedToOpen = (Object.keys(companyFeeds) as CompanyCardFeedWithDomainID[]).find(
                    (feedWithDomainID) => feedWithDomainID !== selectedFeed && companyFeeds[feedWithDomainID]?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                );
                deleteWorkspaceCompanyCardFeed(policyID, domainOrWorkspaceAccountID, feed, cardIDs, feedToOpen);
            },
        });
    };

    const refreshCardFeed = () => {
        if (!selectedFeed) {
            return;
        }
        startCardFeedRefresh({policyID, feed: selectedFeed, feedCountry: selectedFeedData?.country, outputCurrency: policy?.outputCurrency, currencyList, countryByIp});
    };

    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume(() => refreshCardFeed());

    const onToggleLiability = (isOn: boolean) => {
        if (!feed) {
            return;
        }
        setWorkspaceCompanyCardTransactionLiability(
            domainOrWorkspaceAccountID,
            policyID,
            feed,
            isOn ? CONST.COMPANY_CARDS.DELETE_TRANSACTIONS.ALLOW : CONST.COMPANY_CARDS.DELETE_TRANSACTIONS.RESTRICT,
            liabilityType,
        );
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="WorkspaceCompanyCardsSettingsPage"
                style={styles.defaultModalContainer}
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle title={translate('common.settings')} />
                <ScrollView
                    contentContainerStyle={styles.flexGrow1}
                    addBottomSafeAreaPadding
                >
                    <View style={styles.flex1}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.SETTINGS_FEED_NAME}
                            value={feedName}
                            name={translate('workspace.moreFeatures.companyCards.cardFeedName')}
                            onPress={navigateToChangeFeedName}
                            linkRoute={ROUTES.WORKSPACE_COMPANY_CARDS_SETTINGS_FEED_NAME.getRoute(policyID)}
                        />
                        <OfflineWithFeedback pendingAction={selectedFeedData?.pendingFields?.statementPeriodEndDay}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.SETTINGS_STATEMENT_CLOSE_DATE}
                                value={statementCloseDate?.toString()}
                                name={translate('workspace.moreFeatures.companyCards.statementCloseDateTitle')}
                                onPress={navigateToChangeStatementCloseDate}
                                linkRoute={ROUTES.WORKSPACE_COMPANY_CARDS_SETTINGS_STATEMENT_CLOSE_DATE.getRoute(policyID)}
                            >
                                {!!selectedFeedData?.errorFields?.statementPeriodEndDay && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                            </MenuItemField>
                        </OfflineWithFeedback>
                        <OfflineWithFeedback pendingAction={selectedFeedData?.pendingFields?.forceReimbursable}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.SETTINGS_REIMBURSABLE}
                                value={reimbursable}
                                name={translate('workspace.companyCards.reimbursable.title')}
                                onPress={navigateToChangeReimbursable}
                                linkRoute={ROUTES.WORKSPACE_COMPANY_CARDS_SETTINGS_REIMBURSABLE.getRoute(policyID)}
                            >
                                {!!selectedFeedData?.errorFields?.forceReimbursable && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                            </MenuItemField>
                        </OfflineWithFeedback>
                        <View style={[styles.mv3, styles.mh5]}>
                            <ToggleSettingOptionRow
                                title={translate('workspace.moreFeatures.companyCards.personal')}
                                subtitle={translate('workspace.moreFeatures.companyCards.setTransactionLiabilityDescription')}
                                subtitleStyle={[styles.mutedTextLabel, styles.mt2]}
                                shouldPlaceSubtitleBelowSwitch
                                switchAccessibilityLabel={translate('workspace.moreFeatures.companyCards.personal')}
                                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.PERSONAL_LIABILITY_SWITCH}
                                onToggle={onToggleLiability}
                                isActive={isPersonal}
                                disabled={isPending}
                                pendingAction={selectedFeedData?.pendingFields?.liabilityType}
                                errors={selectedFeedData?.errorFields?.liabilityType ?? undefined}
                                onCloseError={() => {
                                    if (!feed) {
                                        return;
                                    }
                                    clearErrorField(feed, domainOrWorkspaceAccountID, 'liabilityType');
                                }}
                            />
                        </View>
                        {isDirectFeedType && (
                            <MenuItem.Root
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.SETTINGS_REFRESH_FEED}
                                onPress={() => {
                                    if (!isUserValidated) {
                                        verifyAccountAndResume(undefined);
                                        return;
                                    }
                                    refreshCardFeed();
                                }}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Leading>
                                        <MenuItem.Icon src={icons.Sync} />
                                    </MenuItem.Leading>
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('workspace.companyCards.assignNewCards.title')}</MenuItem.Title>
                                        <MenuItem.Description>{translate('workspace.companyCards.assignNewCards.description')}</MenuItem.Description>
                                    </MenuItem.Content>
                                </MenuItem.Row>
                            </MenuItem.Root>
                        )}
                        {isCsvFeed && (
                            <MenuItemAction
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.SETTINGS_IMPORT_SPREADSHEET}
                                icon={icons.Table}
                                title={translate('spreadsheet.importSpreadsheet')}
                                onPress={() => {
                                    setAddNewCompanyCardStepAndData({
                                        data: {
                                            layoutType: feed,
                                            companyCardLayoutName: selectedFeedData?.customFeedName ?? feedName ?? '',
                                            existingInstanceID: selectedFeedData?.uploadLayoutSettings?.instanceID ?? null,
                                            domainAccountID: domainOrWorkspaceAccountID,
                                        },
                                    });
                                    Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_IMPORT_SPREADSHEET.getRoute(policyID));
                                }}
                            />
                        )}
                        <MenuItemAction
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.SETTINGS_REMOVE_FEED}
                            icon={icons.Trashcan}
                            title={translate('workspace.moreFeatures.companyCards.removeCardFeed')}
                            onPress={() => {
                                showConfirmModal({
                                    title: feedName && translate('workspace.moreFeatures.companyCards.removeCardFeedTitle', feedName),
                                    prompt: translate('workspace.moreFeatures.companyCards.removeCardFeedDescription'),
                                    confirmText: translate('common.delete'),
                                    cancelText: translate('common.cancel'),
                                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                                }).then((result) => {
                                    if (result.action !== ModalActions.CONFIRM) {
                                        return;
                                    }
                                    deleteCompanyCardFeed();
                                });
                            }}
                        />
                    </View>
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceCompanyCardsSettingsPage;
