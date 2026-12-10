import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import PlaidCardFeedIcon from '@components/PlaidCardFeedIcon';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import Text from '@components/Text';

import useCardFeedErrors from '@hooks/useCardFeedErrors';
import type {CompanyCardFeedWithDomainID} from '@hooks/useCardFeeds';
import {useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useCompanyCards from '@hooks/useCompanyCards';
import useIsBlockedToAddFeed from '@hooks/useIsBlockedToAddFeed';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOtherFeedsForFeedSelector from '@hooks/useOtherFeedsForFeedSelector';
import type {CardFeedListItem, OtherWorkspaceCardFeedListItem} from '@hooks/useOtherFeedsForFeedSelector';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import usePrimaryContactMethod from '@hooks/usePrimaryContactMethod';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {getLinkedPolicyName} from '@libs/CardFeedUtils';
import {getCardFeedIcon, getCardFeedWithDomainID, getCustomOrFormattedFeedName, getPlaidInstitutionIconUrl} from '@libs/CardUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {isEmailPublicDomain} from '@libs/LoginUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {expensifyLoginsSelector} from '@libs/UserUtils';

import Navigation from '@navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import variables from '@styles/variables';

import {updateSelectedFeed} from '@userActions/Card';
import {clearAddNewCardFlow, linkCardFeedToPolicy} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {CardFeedWithDomainID, CardFeedWithNumber, CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import {Str} from 'expensify-common';
import React, {useState} from 'react';
import {View} from 'react-native';

type WorkspaceCompanyCardFeedSelectorPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARDS_SELECT_FEED>;

const isCompanyCardFeedWithDomainID = (feedName: CardFeedWithDomainID): feedName is CompanyCardFeedWithDomainID => !feedName.startsWith(CONST.EXPENSIFY_CARD.BANK);
const isCompanyCardFeed = (feed: CardFeedWithNumber): feed is CompanyCardFeedWithNumber => !feed.startsWith(CONST.EXPENSIFY_CARD.BANK);

function WorkspaceCompanyCardFeedSelectorPage({route}: WorkspaceCompanyCardFeedSelectorPageProps) {
    const {policyID} = route.params;
    const policy = usePolicy(policyID);

    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const [allDomains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const styles = useThemeStyles();
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();
    const {isBlockedToAddNewFeeds} = useIsBlockedToAddFeed(policyID);
    const {canWrite: canWriteCompanyCards} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS);
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const [feedWithError, setFeedWithError] = useState<{feed?: string; error?: Errors} | undefined>(undefined);

    const {companyCardFeeds: liveCompanyCardFeeds, feedName: selectedFeedName} = useCompanyCards({policyID});
    const {shouldShowRbrForFeedNameWithDomainID} = useCardFeedErrors();
    const liveOtherFeeds = useOtherFeedsForFeedSelector(policyID);

    // The link response reaches Onyx before the RHP starts closing, so the lists are frozen while linking to keep the feed from jumping between sections.
    const [frozenFeeds, setFrozenFeeds] = useState<{companyCardFeeds: typeof liveCompanyCardFeeds; otherFeeds: OtherWorkspaceCardFeedListItem[]}>();
    const companyCardFeeds = frozenFeeds ? frozenFeeds.companyCardFeeds : liveCompanyCardFeeds;
    const otherFeeds = frozenFeeds?.otherFeeds ?? liveOtherFeeds;
    const primaryContactMethod = usePrimaryContactMethod();

    // A feed key, or the feed id of a feed from another workspace that has no key in this policy yet
    const [draftFeed, setDraftFeed] = useState<string>();
    const currentSelectedFeed = draftFeed ?? selectedFeedName;

    const isUserFromPublicDomain = isEmailPublicDomain(primaryContactMethod);

    const feeds: CardFeedListItem[] = (companyCardFeeds ? ObjectUtils.typedEntries(companyCardFeeds) : []).flatMap(([feedName, feedSettings]) => {
        const feed = feedSettings.feed;
        // getCompanyFeeds already leaves out Expensify Card feeds, so this only narrows the key and the feed to company card types
        if (!isCompanyCardFeedWithDomainID(feedName) || !isCompanyCardFeed(feed)) {
            return [];
        }
        const plaidUrl = getPlaidInstitutionIconUrl(feedSettings.feed);
        const domain = allDomains?.[`${ONYXKEYS.COLLECTION.DOMAIN}${feedSettings.domainID}`];
        const domainName = domain?.email ? Str.extractEmailDomain(domain.email) : undefined;

        const shouldShowRBR = shouldShowRbrForFeedNameWithDomainID[feedName];

        const policyName = getLinkedPolicyName(allPolicies, feedSettings?.preferredPolicy, policyID, policy?.name);

        return {
            value: feedName,
            feed,
            alternateText: domainName ?? policyName,
            text: getCustomOrFormattedFeedName(translate, feedSettings.feed, feedSettings.customFeedName),
            keyForList: feedName,
            isSelected: feedName === currentSelectedFeed,
            isDisabled: feedSettings.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            pendingAction: feedSettings.pendingAction,
            brickRoadIndicator: shouldShowRBR ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            canShowSeveralIndicators: shouldShowRBR,
            leftElement: plaidUrl ? (
                <PlaidCardFeedIcon
                    plaidUrl={plaidUrl}
                    style={styles.mr3}
                />
            ) : (
                <Icon
                    src={getCardFeedIcon(feedSettings.feed, illustrations, companyCardFeedIcons)}
                    height={variables.cardIconHeight}
                    width={variables.cardIconWidth}
                    additionalStyles={[styles.mr3, styles.cardIcon]}
                />
            ),
        };
    });

    const continueAddCardsFlow = () => {
        clearAddNewCardFlow();
        if (isBlockedToAddNewFeeds) {
            Navigation.navigate(
                ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCards.alias, ROUTES.WORKSPACE_COMPANY_CARDS_SELECT_FEED.getRoute(policyID)),
            );
            return;
        }
        // Pass an explicit base path: this also runs as the verify-account resume callback, when the active route is whatever the verify page navigated back to.
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ADD_NEW.path, ROUTES.WORKSPACE_COMPANY_CARDS_SELECT_FEED.getRoute(policyID)));
    };

    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume(() => continueAddCardsFlow());

    const onAddCardsPress = () => {
        if (!isUserValidated) {
            verifyAccountAndResume(undefined);
            return;
        }
        continueAddCardsFlow();
    };

    const goBack = () => Navigation.goBack(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID));

    /** The user may first have to add or validate a work email, in which case that flow carries the feed and finishes the selection on its own. */
    const linkOtherWorkspaceFeed = (feed: OtherWorkspaceCardFeedListItem) => {
        if (isUserFromPublicDomain) {
            Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARD_ADD_WORK_EMAIL.getRoute(policyID, feed.value));
            return;
        }
        const primaryLoginKey = primaryContactMethod ? Object.keys(loginList ?? {}).find((login) => login.toLowerCase() === primaryContactMethod.toLowerCase()) : undefined;
        const isPrimaryContactValidated = primaryLoginKey ? !!loginList?.[primaryLoginKey]?.validatedDate : !primaryContactMethod;
        if (!isPrimaryContactValidated) {
            Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARD_VERIFY_WORK_EMAIL.getRoute(policyID, feed.value));
            return;
        }
        if (!feed.fundID) {
            return;
        }
        const feedValue = getCardFeedWithDomainID(feed.feed, feed.fundID);
        setFrozenFeeds({companyCardFeeds: liveCompanyCardFeeds, otherFeeds: liveOtherFeeds});
        linkCardFeedToPolicy(feed.fundID, policyID, CONST.COMPANY_CARD.LINK_FEED_TYPE.COMPANY_CARD, feed?.country, feed.feed)
            .then(() => {
                updateSelectedFeed(feedValue, policyID);
                goBack();
            })
            .catch((error: TranslationPaths) => {
                setFrozenFeeds(undefined);
                setFeedWithError({
                    feed: feed.value,
                    error: getMicroSecondOnyxErrorWithTranslationKey(error),
                });
            });
    };

    // Other-workspace feeds are selected by the key they get in the main list once linked, so the checkmark follows the feed when it moves there on Save.
    const getSelectionValue = (feed: CardFeedListItem<string>) => feed.selectionValue ?? feed.value;

    const selectFeed = (feed: CardFeedListItem<string>) => {
        setFeedWithError(undefined);
        setDraftFeed(getSelectionValue(feed));
    };

    const stagedOtherWorkspaceFeed = otherFeeds.find((feed) => getSelectionValue(feed) === currentSelectedFeed);
    const stagedFeed = feeds.find((feed) => feed.value === currentSelectedFeed);
    const isStagedFeedOnPage = !!stagedOtherWorkspaceFeed || !!stagedFeed;

    const saveFeed = () => {
        if (!currentSelectedFeed) {
            return;
        }
        if (stagedOtherWorkspaceFeed) {
            linkOtherWorkspaceFeed(stagedOtherWorkspaceFeed);
            return;
        }
        if (!stagedFeed) {
            return;
        }
        updateSelectedFeed(stagedFeed.value, policyID);
        goBack();
    };

    // Linking an other-workspace feed has to be something the user picked, and it needs a connection because the link request never settles offline.
    const isSaveDisabled = !isStagedFeedOnPage || (!!stagedOtherWorkspaceFeed && (draftFeed === undefined || isOffline));

    const confirmButtonOptions = {
        showButton: true,
        text: translate('common.save'),
        onConfirm: saveFeed,
        isDisabled: isSaveDisabled,
    };

    const onDismissError = () => {
        setFeedWithError(undefined);
    };

    // Without any available feed the page renders a plain ScrollView instead of a SelectionList, so it has to supply its own Save button.
    const shouldShowOtherFeedsSaveButton = canWriteCompanyCards && otherFeeds.length > 0;

    const otherMenuItemFeeds = canWriteCompanyCards ? (
        <View style={[styles.w100, styles.flexColumn]}>
            <MenuItemAction
                title={translate('workspace.companyCards.addCards')}
                icon={icons.Plus}
                onPress={onAddCardsPress}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CARD_SECTION_ADD_BUTTON}
            />
            {otherFeeds.length > 0 && (
                <>
                    <Text style={[styles.ph5, styles.mv2, styles.textLabelSupporting]}>{translate('workspace.companyCards.fromOtherWorkspaces')}</Text>
                    {otherFeeds.map((feed) => {
                        const item = {
                            ...feed,
                            // The hook marks the committed feed as selected, but the checkmark has to follow the staged one.
                            isSelected: getSelectionValue(feed) === currentSelectedFeed,
                            errors: feedWithError?.feed === feed.value ? feedWithError.error : undefined,
                        };
                        return (
                            <SingleSelectListItem
                                isDisabled={isOffline}
                                onDismissError={onDismissError}
                                key={feed.keyForList}
                                showTooltip={false}
                                item={item}
                                onSelectRow={selectFeed}
                                alternateTextNumberOfLines={2}
                                titleNumberOfLines={2}
                                // SingleSelectListItem defaults to flex1 on the row; inside a column footer that makes rows split height and overlap. Size rows to content instead.
                                wrapperStyle={[styles.flexReset, styles.w100]}
                            />
                        );
                    })}
                </>
            )}
        </View>
    ) : null;

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
        >
            <ScreenWrapper
                testID="WorkspaceCompanyCardFeedSelectorPage"
                shouldEnablePickerAvoiding={false}
                shouldEnableMaxHeight
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.companyCards.selectCards')}
                    onBackButtonPress={goBack}
                />
                {feeds.length ? (
                    <SelectionList
                        ListItem={SingleSelectListItem}
                        onSelectRow={selectFeed}
                        data={feeds}
                        alternateNumberOfSupportedLines={2}
                        initiallyFocusedItemKey={selectedFeedName}
                        confirmButtonOptions={confirmButtonOptions}
                        addBottomSafeAreaPadding
                        listFooterContent={otherMenuItemFeeds}
                    />
                ) : (
                    <>
                        <ScrollView
                            // The Save button below carries the bottom safe area padding whenever it is rendered.
                            addBottomSafeAreaPadding={!shouldShowOtherFeedsSaveButton}
                            style={styles.flex1}
                            keyboardShouldPersistTaps="handled"
                        >
                            {otherMenuItemFeeds}
                        </ScrollView>
                        {shouldShowOtherFeedsSaveButton && (
                            <FixedFooter
                                style={styles.mtAuto}
                                addBottomSafeAreaPadding
                            >
                                <Button
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.FEED_SELECTOR_SAVE}
                                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                                    size="large"
                                    style={styles.w100}
                                    onPress={saveFeed}
                                    isDisabled={isSaveDisabled}
                                >
                                    <Button.Text>{translate('common.save')}</Button.Text>
                                </Button>
                            </FixedFooter>
                        )}
                    </>
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceCompanyCardFeedSelectorPage;
