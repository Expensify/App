import BlockingView from '@components/BlockingViews/BlockingView';
import Button from '@components/Button';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';
import Text from '@components/Text';

import useCanEnrollNewExpensifyCardProgram from '@hooks/useCanEnrollNewExpensifyCardProgram';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultFundID from '@hooks/useDefaultFundID';
import useExpensifyCardFeedsForFeedSelector from '@hooks/useExpensifyCardFeedsForFeedSelector';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import usePrimaryContactMethod from '@hooks/usePrimaryContactMethod';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearIssueNewCardFlow, clearIssueNewCardFormData, updateSelectedExpensifyCardFeed} from '@libs/actions/Card';
import {getErrorMessage, getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import type {ExpensifyCardFeedEntry} from '@libs/ExpensifyCardFeedSelectorUtils';
import {getExpensifyCardFeedDescription} from '@libs/ExpensifyCardFeedSelectorUtils';
import Log from '@libs/Log';
import {isEmailPublicDomain} from '@libs/LoginUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getIsOffline} from '@libs/NetworkState';
import {canEditWorkspaceSettings, canMemberWrite} from '@libs/PolicyUtils';
import {expensifyLoginsSelector} from '@libs/UserUtils';

import Navigation from '@navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import variables from '@styles/variables';

import {linkCardFeedToPolicy} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import {isUserValidatedSelector} from '@selectors/Account';
import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';

type ExpensifyFeedListItem = ListItem & {
    value: number;
};

type WorkspaceExpensifyCardFeedSelectorPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_SELECT_FEED>;

function WorkspaceExpensifyCardFeedSelectorPage({route, navigation}: WorkspaceExpensifyCardFeedSelectorPageProps) {
    const {policyID} = route.params;
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {showConfirmModal, closeModalByID} = useConfirmModal();
    const isSharingFeedRef = useRef(false);
    const [isLinkingFeed, setIsLinkingFeed] = useState(false);
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['ExpensifyCardImage', 'Telescope']);
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Plus']);
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const [lastSelectedExpensifyCardFeed] = useOnyx(`${ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED}${policyID}`);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isUserValidatedSelector});
    const primaryContactMethod = usePrimaryContactMethod();
    const defaultFundID = useDefaultFundID(policyID);
    const lastSelectedExpensifyCardFeedID = lastSelectedExpensifyCardFeed ?? defaultFundID;
    const [draftFundID, setDraftFundID] = useState<number>();
    const currentSelectedFundID = draftFundID ?? lastSelectedExpensifyCardFeedID;
    const [feedWithError, setFeedWithError] = useState<{fundID?: number; error?: Errors} | undefined>(undefined);
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();

    const {primaryFeeds, otherFeeds} = useExpensifyCardFeedsForFeedSelector(policyID);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [domains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const policy = usePolicy(policyID);
    const canWriteExpensifyCard = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD);
    const {canEnrollNewCardProgram} = useCanEnrollNewExpensifyCardProgram(policyID);
    const canStartBankAccountSetup = canEditWorkspaceSettings(policy, currentUserLogin);

    const closeShareFeedModal = useEffectEvent(() => closeModalByID(route.key));
    useEffect(() => {
        if (!canWriteExpensifyCard) {
            return;
        }
        // The global modal can outlive this picker when navigation or permissions change.
        const unsubscribe = navigation.addListener('blur', () => closeShareFeedModal());
        return () => {
            unsubscribe();
            closeShareFeedModal();
        };
    }, [canWriteExpensifyCard, navigation]);

    const getIssueCardFundID = () => {
        if (primaryFeeds.length === 0) {
            return undefined;
        }
        const matchingPrimary = primaryFeeds.find((entry) => entry.fundID === lastSelectedExpensifyCardFeedID);
        if (matchingPrimary) {
            return matchingPrimary.fundID;
        }
        if (primaryFeeds.length === 1) {
            return primaryFeeds.at(0)?.fundID;
        }
        return undefined;
    };

    const hasIssueCardFundID = getIssueCardFundID() !== undefined;

    /** When there is no primary feed for this workspace, mirror empty-state flow: bank account / new program setup (same as WORKSPACE_EXPENSIFY_CARD_BANK_ACCOUNT). */
    const handleSetUpNewProgramPress = () => {
        clearIssueNewCardFormData();
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_EXPENSIFY_CARD_BANK_ACCOUNT.getRoute(policyID));
    };

    const toListItem = (entry: ExpensifyCardFeedEntry, isOtherWorkspaceSection: boolean): ExpensifyFeedListItem => {
        const isFeedPendingDelete = entry.settings.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
        return {
            value: entry.fundID,
            text: getExpensifyCardFeedDescription(entry.settings, policies, domains, entry.fundID, cardList),
            keyForList: entry.fundID.toString(),
            isSelected: entry.fundID === currentSelectedFundID,
            isDisabled: isFeedPendingDelete || (isOtherWorkspaceSection && isOffline),
            pendingAction: entry.settings.pendingAction,
            errors: feedWithError?.fundID === entry.fundID ? feedWithError.error : undefined,
            leftElement: (
                <Icon
                    src={illustrations.ExpensifyCardImage}
                    height={variables.cardIconHeight}
                    width={variables.cardIconWidth}
                    additionalStyles={[styles.mr3, styles.cardIcon]}
                />
            ),
        };
    };

    const goBack = () => Navigation.goBack(ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID));

    const onDismissError = () => {
        setFeedWithError(undefined);
    };

    const resetCardFlowState = () => {
        clearIssueNewCardFlow(policyID);
        clearIssueNewCardFormData();
    };

    /** The user may first have to add or validate a work email, in which case that flow carries the fundID and finishes the selection on its own. */
    const linkOtherWorkspaceFeed = async (fundID: number) => {
        const isUserFromPublicDomain = isEmailPublicDomain(primaryContactMethod);
        if (!isUserValidated || isUserFromPublicDomain) {
            Navigation.navigate(ROUTES.WORKSPACE_EXPENSIFY_CARD_ADD_WORK_EMAIL.getRoute(policyID, fundID));
            return;
        }

        const primaryLoginKey = primaryContactMethod ? Object.keys(loginList ?? {}).find((login) => login.toLowerCase() === primaryContactMethod.toLowerCase()) : undefined;
        const isPrimaryContactValidated = primaryLoginKey ? !!loginList?.[primaryLoginKey]?.validatedDate : !primaryContactMethod;
        if (!isPrimaryContactValidated) {
            Navigation.navigate(ROUTES.WORKSPACE_EXPENSIFY_CARD_VERIFY_WORK_EMAIL.getRoute(policyID, fundID));
            return;
        }

        await linkCardFeedToPolicy(fundID, policyID, CONST.COMPANY_CARD.LINK_FEED_TYPE.EXPENSIFY_CARD);
        updateSelectedExpensifyCardFeed(fundID, policyID);
        if (navigation.isFocused()) {
            goBack();
        }
    };

    const selectFeed = (feed: ExpensifyFeedListItem) => {
        if (isSharingFeedRef.current) {
            return;
        }
        setFeedWithError(undefined);
        setDraftFundID(feed.value);
    };

    const isOtherWorkspaceFeedStaged = otherFeeds.some((entry) => entry.fundID === currentSelectedFundID);
    const isStagedFeedOnPage = isOtherWorkspaceFeedStaged || primaryFeeds.some((entry) => entry.fundID === currentSelectedFundID);

    // Membership rather than inequality, because with no primary feeds the default fund resolves to the workspace account ID rather than to any listed feed.
    // Linking an other-workspace feed has to be something the user picked, and it needs a connection because the link request never settles offline.
    const isSaveDisabled = isLinkingFeed || !isStagedFeedOnPage || (isOtherWorkspaceFeedStaged && (draftFundID === undefined || isOffline));

    const saveFeed = async () => {
        if (!currentSelectedFundID || isSaveDisabled || isSharingFeedRef.current) {
            return;
        }
        if (!isOtherWorkspaceFeedStaged) {
            resetCardFlowState();
            updateSelectedExpensifyCardFeed(currentSelectedFundID, policyID);
            goBack();
            return;
        }

        isSharingFeedRef.current = true;
        try {
            const {action} = await showConfirmModal({
                id: route.key,
                title: translate('workspace.expensifyCard.addCardFeed'),
                prompt: translate('workspace.expensifyCard.shareCardFeedPrompt'),
                confirmText: translate('common.confirm'),
                cancelText: translate('common.cancel'),
                shouldDisableConfirmButtonWhenOffline: true,
                shouldEnableConfirmShortcut: false,
            });
            if (action === ModalActions.CONFIRM && navigation.isFocused()) {
                if (getIsOffline()) {
                    setFeedWithError({
                        fundID: currentSelectedFundID,
                        error: getMicroSecondOnyxErrorWithTranslationKey('common.youAppearToBeOffline'),
                    });
                } else {
                    setIsLinkingFeed(true);
                    resetCardFlowState();
                    await linkOtherWorkspaceFeed(currentSelectedFundID);
                }
            }
        } catch (error) {
            Log.hmmm('Unable to share the Expensify card feed', {error: getErrorMessage(error)});
            setFeedWithError({
                fundID: currentSelectedFundID,
                error: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            });
        }
        isSharingFeedRef.current = false;
        setIsLinkingFeed(false);
    };

    const confirmButtonOptions = {
        showButton: true,
        text: translate('common.save'),
        onConfirm: saveFeed,
        isDisabled: isSaveDisabled,
        isLoading: isLinkingFeed,
    };

    const primaryListData = primaryFeeds.map((entry) => toListItem(entry, false));

    // Suppress the new-program branch on workspaces with unsupported currencies, and for members who cannot
    // reach the bank account setup page. These workspaces may only issue cards on existing feeds
    const shouldShowSetUpNewProgramButton = !hasIssueCardFundID && canEnrollNewCardProgram && canStartBankAccountSetup;
    const shouldShowFooter = canWriteExpensifyCard && (shouldShowSetUpNewProgramButton || otherFeeds.length > 0);

    // Without a primary feed the page renders a plain ScrollView instead of a SelectionList, so it has to supply its own Save button.
    const shouldShowOtherFeedsSaveButton = canWriteExpensifyCard && otherFeeds.length > 0;

    const issueNewCardAndOtherFeedsFooter = shouldShowFooter ? (
        <View style={[styles.w100, styles.flexColumn]}>
            {shouldShowSetUpNewProgramButton && (
                <MenuItemAction
                    title={translate('workspace.expensifyCard.issueNewCard')}
                    icon={expensifyIcons.Plus}
                    onPress={handleSetUpNewProgramPress}
                    isDisabled={isLinkingFeed}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.ISSUE_CARD_BUTTON}
                />
            )}
            {otherFeeds.length > 0 && (
                <>
                    <Text style={[styles.ph5, styles.mv2, styles.textLabelSupporting]}>{translate('workspace.companyCards.fromOtherWorkspaces')}</Text>
                    {otherFeeds.map((entry) => {
                        const item = toListItem(entry, true);
                        return (
                            <SingleSelectListItem
                                isDisabled={isOffline || isLinkingFeed}
                                onDismissError={onDismissError}
                                key={item.keyForList}
                                showTooltip={false}
                                item={item}
                                onSelectRow={selectFeed}
                                alternateTextNumberOfLines={2}
                                titleNumberOfLines={2}
                                wrapperStyle={[styles.flexReset, styles.w100]}
                            />
                        );
                    })}
                </>
            )}
        </View>
    ) : undefined;

    const renderFeedListContent = () => {
        if (primaryFeeds.length > 0) {
            return (
                <SelectionList
                    ListItem={SingleSelectListItem}
                    onSelectRow={selectFeed}
                    data={primaryListData}
                    alternateNumberOfSupportedLines={2}
                    initiallyFocusedItemKey={lastSelectedExpensifyCardFeedID.toString()}
                    confirmButtonOptions={confirmButtonOptions}
                    isDisabled={isLinkingFeed}
                    addBottomSafeAreaPadding
                    listFooterContent={issueNewCardAndOtherFeedsFooter}
                    onDismissError={onDismissError}
                />
            );
        }
        if (issueNewCardAndOtherFeedsFooter) {
            return (
                <>
                    <ScrollView
                        // The Save button below carries the bottom safe area padding whenever it is rendered.
                        addBottomSafeAreaPadding={!shouldShowOtherFeedsSaveButton}
                        style={styles.flex1}
                        keyboardShouldPersistTaps="handled"
                    >
                        {issueNewCardAndOtherFeedsFooter}
                    </ScrollView>
                    {shouldShowOtherFeedsSaveButton && (
                        <FixedFooter
                            style={styles.mtAuto}
                            addBottomSafeAreaPadding
                        >
                            <Button
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.FEED_SELECTOR_SAVE}
                                variant={CONST.BUTTON_VARIANT.SUCCESS}
                                size="large"
                                style={styles.w100}
                                onPress={saveFeed}
                                isDisabled={isSaveDisabled}
                                isLoading={isLinkingFeed}
                            >
                                <Button.Text>{translate('common.save')}</Button.Text>
                            </Button>
                        </FixedFooter>
                    )}
                </>
            );
        }
        return (
            <BlockingView
                addBottomSafeAreaPadding
                icon={illustrations.Telescope}
                iconWidth={variables.emptyListIconWidth}
                iconHeight={variables.emptyListIconHeight}
                title={translate('workspace.expensifyCard.noCardFeedsAvailable')}
                subtitle={translate('workspace.expensifyCard.noCardFeedsAvailableDescription')}
            />
        );
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD}
        >
            <ScreenWrapper
                testID="WorkspaceExpensifyCardFeedSelectorPage"
                shouldEnablePickerAvoiding={false}
                shouldEnableMaxHeight
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.companyCards.selectCards')}
                    onBackButtonPress={goBack}
                />
                {renderFeedListContent()}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceExpensifyCardFeedSelectorPage;
