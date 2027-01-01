import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DomainMemberBulkActionType, DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import FeatureList from '@components/FeatureList';
import FullscreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import SectionSubtitleHTML from '@components/SectionSubtitleHTML';
import type {DomainMemberRowData, DomainMembersMergeRequestRowData} from '@components/Tables/DomainMembersTable';

import useCleanupSelectedOptions from '@hooks/useCleanupSelectedOptions';
import useClearSelectedDomainMembersOnMoveComplete from '@hooks/useClearSelectedDomainMembersOnMoveComplete';
import useCloseDomainAccountModal from '@hooks/useCloseDomainAccountModal';
import useConfirmModal from '@hooks/useConfirmModal';
import useDomainDocumentTitle from '@hooks/useDomainDocumentTitle';
import useDomainGroupFilter from '@hooks/useDomainGroupFilter';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    approveDomainAccountMergeRequest,
    clearDomainAccountMergeRequestError,
    clearDomainAccountMergeRequestSuccess,
    clearDomainMemberError,
    closeUserAccount,
    denyDomainAccountMergeRequest,
    exportMembersToCSV,
    setDomainMembersSelectedForMove,
} from '@libs/actions/Domain';
import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {getMemberCustomRowProps, hasDomainMembersSettingsErrors} from '@libs/DomainUtils';
import {getLatestError} from '@libs/ErrorUtils';
import filterSet from '@libs/filterSet';
import Growl from '@libs/Growl';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {DomainSplitNavigatorParamList} from '@navigation/types';

import BaseDomainMembersPage from '@pages/domain/BaseDomainMembersPage';
import DomainNotFoundPageWrapper from '@pages/domain/DomainNotFoundPageWrapper';

import colors from '@styles/theme/colors';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {
    accountMergeRequestApproveSuccessSelector,
    accountMergeRequestDenySuccessSelector,
    accountMergeRequestPendingActionSelector,
    domainIsLoadingMembersSelector,
    domainNameSelector,
    domainValidatedSelector,
    memberAccountIDsSelector,
    memberPendingActionSelector,
    selectSecurityGroupForAccount,
} from '@selectors/Domain';
import {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type DomainMembersPageProps = PlatformStackScreenProps<DomainSplitNavigatorParamList, typeof SCREENS.DOMAIN.MEMBERS>;

// Guards double-tap approvals and denials in the same tick, before the optimistic pendingAction lands.
const submittingMergeRequests = new Set<string>();

// Keeps the merge-request row's selection key in one place, so the row and its deselection on resolution never drift apart.
const getMergeRequestRowKey = (requestID: string) => `merge-request-${requestID}`;

function DomainMembersPage({route}: DomainMembersPageProps) {
    const {domainAccountID} = route.params;
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const theme = useTheme();
    const illustrations = useMemoizedLazyIllustrations(['LaptopWithMembers', 'LockClosed', 'BuildingCross', 'Encryption']);
    const icons = useMemoizedLazyExpensifyIcons(['Plus', 'Gear', 'DotIndicator', 'RemoveMembers', 'Download', 'Transfer', 'Exclamation', 'Close']);
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const [selectedMembers, setSelectedMembers] = useState<ReadonlySet<string>>(() => new Set());
    const clearSelectedMembers = () => {
        setSelectedMembers((prevSelectedMembers) => (prevSelectedMembers.size > 0 ? new Set() : prevSelectedMembers));
    };
    const isMobileSelectionModeEnabled = useMobileSelectionMode(clearSelectedMembers);
    const {isOffline} = useNetwork();

    const canSelectMultiple = shouldUseNarrowLayout ? isMobileSelectionModeEnabled : true;
    const selectionModeHeader = isMobileSelectionModeEnabled && shouldUseNarrowLayout;
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    const [domainErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`);
    const [domainPendingActions] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {selector: memberPendingActionSelector});
    const {showConfirmModal} = useConfirmModal();
    const {showCloseAccountModal: showCloseDomainAccountModal} = useCloseDomainAccountModal();
    const [isDomainValidated] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainValidatedSelector});
    const [domainName] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainNameSelector});
    useDomainDocumentTitle(domainName, 'domain.domainMembers');

    const [memberIDs] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: memberAccountIDsSelector,
    });

    const {isBetaEnabled} = usePermissions();
    const canUseMergeDomainAccounts = isBetaEnabled(CONST.BETAS.MERGE_DOMAIN_ACCOUNTS);

    const [mergeRequestsToReviewFromOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW}${domainAccountID}`);
    const mergeRequestsToReview = canUseMergeDomainAccounts ? mergeRequestsToReviewFromOnyx : undefined;
    // The resolution pending action and errors live on the pending-actions/errors keys, not on the review entry, so the OpenDomainPage response cannot clear an action still in flight or a failed action's error.
    const [mergeRequestPendingActions] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {selector: accountMergeRequestPendingActionSelector});
    // successData on a resolution sets these markers, so a confirmed resolution is observable here even after reconnect, unlike the write promise which resolves at enqueue.
    const [mergeRequestDenySuccess] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {selector: accountMergeRequestDenySuccessSelector});
    const [mergeRequestApproveSuccess] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {selector: accountMergeRequestApproveSuccessSelector});

    // Merge-request source and target accounts can live outside this domain, so pull their personal details in alongside the members'
    const personalDetailsAccountIDs = [
        ...(memberIDs ?? []),
        ...Object.values(mergeRequestsToReview ?? {})
            .filter((request): request is NonNullable<typeof request> => !!request)
            .flatMap((request) => [request.sourceAccountID, request.targetAccountID]),
    ];
    const [personalDetails] = usePersonalDetailsByIDs(personalDetailsAccountIDs);

    // Merge-request account details arrive in the OpenDomainPage response, so block the page on that read instead of flashing "Hidden".
    const [isLoadingMembers] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainIsLoadingMembersSelector});

    const {filterConfig, isItemInFilter, shouldShowGroupFilter, shouldShowGroupColumn, groups} = useDomainGroupFilter(domainAccountID);

    useClearSelectedDomainMembersOnMoveComplete(clearSelectedMembers);
    useCleanupSelectedOptions(clearSelectedMembers);

    useSearchBackPress({
        onClearSelection: clearSelectedMembers,
        onNavigationCallBack: () => Navigation.goBack(),
    });

    // Which resolution this page instance submitted for each request. In-memory, so it never crosses tabs: only the tab that pressed the button reacts to the shared marker.
    const submittedResolutions = useRef(new Map<string, boolean>());
    const hasConsumedInitialResolutionMarkers = useRef(false);

    // The resolution's successData writes a marker that Onyx syncs across tabs. Only the tab that submitted it toasts and clears it, so a second open tab can neither steal the confirmation nor clear the marker before this tab reads it. A marker already present on the first run is from a resolution confirmed while this page was away, so consume it silently.
    useEffect(() => {
        const isInitialRun = !hasConsumedInitialResolutionMarkers.current;
        hasConsumedInitialResolutionMarkers.current = true;
        const confirmedRequestIDs = new Set([...Object.keys(mergeRequestDenySuccess ?? {}), ...Object.keys(mergeRequestApproveSuccess ?? {})]);
        for (const requestID of confirmedRequestIDs) {
            const isApproved = !!mergeRequestApproveSuccess?.[requestID];
            if (!isApproved && !mergeRequestDenySuccess?.[requestID]) {
                continue;
            }
            // Clear a stale marker left on mount, since the tab that submitted it is gone; otherwise leave it for the submitting tab.
            if (submittedResolutions.current.get(requestID) !== isApproved) {
                if (isInitialRun) {
                    clearDomainAccountMergeRequestSuccess(domainAccountID, requestID, isApproved);
                }
                continue;
            }
            submittedResolutions.current.delete(requestID);
            clearDomainAccountMergeRequestSuccess(domainAccountID, requestID, isApproved);
            if (isApproved) {
                Growl.success({bodyText: translate('domain.members.accountMergeRequestApproved'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
            } else {
                Growl.error({bodyText: translate('domain.members.accountMergeRequestDenied'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT, icon: icons.Close});
            }
        }
    }, [mergeRequestDenySuccess, mergeRequestApproveSuccess, domainAccountID, translate, icons]);

    const accountMergeRequestErrors = domainErrors?.accountMergeRequestErrors;
    // A failed resolution never yields a success marker, so stop awaiting its toast once its retryable error shows, or its id would linger in the map until the page unmounts.
    useEffect(() => {
        for (const requestID of submittedResolutions.current.keys()) {
            if (isEmptyObject(accountMergeRequestErrors?.[requestID]?.errors)) {
                continue;
            }
            submittedResolutions.current.delete(requestID);
        }
    }, [accountMergeRequestErrors]);

    // Account details land with the OpenDomainPage response, so block the page until every request has its source details rather than flashing "Hidden". Gated behind the merge-accounts beta.
    const hasRequestMissingDetails = Object.values(mergeRequestsToReview ?? {}).some((request) => !!request && !personalDetails?.[request.sourceAccountID]);
    const isLoadingMergeRequests = canUseMergeDomainAccounts && isLoadingMembers && hasRequestMissingDetails;

    if (isLoadingMergeRequests) {
        return <FullscreenLoadingIndicator shouldUseGoBackButton />;
    }

    const resolveMergeRequest = (requestID: string, isApproval: boolean) => {
        const submissionKey = `${domainAccountID}-${requestID}`;
        if (!canUseMergeDomainAccounts || submittingMergeRequests.has(submissionKey) || !!mergeRequestPendingActions?.[requestID]?.pendingAction) {
            return;
        }
        submittingMergeRequests.add(submissionKey);
        // Deselect the request so its soon-to-be-disabled checkbox cannot linger in the selection and block the members' bulk actions.
        const rowKey = getMergeRequestRowKey(requestID);
        setSelectedMembers((prevSelectedMembers) => {
            if (!prevSelectedMembers.has(rowKey)) {
                return prevSelectedMembers;
            }
            const nextSelectedMembers = new Set(prevSelectedMembers);
            nextSelectedMembers.delete(rowKey);
            return nextSelectedMembers;
        });
        // The confirmation toast fires from the successData marker, not here, so it reflects the real server outcome; track the submission so only this tab toasts it.
        submittedResolutions.current.set(requestID, isApproval);
        const resolveRequest = isApproval ? approveDomainAccountMergeRequest : denyDomainAccountMergeRequest;
        resolveRequest(domainAccountID, requestID).finally(() => submittingMergeRequests.delete(submissionKey));
    };

    const mergeRequests: DomainMembersMergeRequestRowData[] = Object.values(mergeRequestsToReview ?? {})
        // Guard against partial entries from server updates
        .filter((request): request is NonNullable<typeof request> => !!request?.requestID)
        .map((request) => {
            const sourceDetails = personalDetails?.[request.sourceAccountID];
            const sourceEmail = formatPhoneNumber(sourceDetails?.login ?? '');
            const targetEmail = formatPhoneNumber(personalDetails?.[request.targetAccountID]?.login ?? '');
            const pendingAction = mergeRequestPendingActions?.[request.requestID]?.pendingAction;

            return {
                keyForList: getMergeRequestRowKey(request.requestID),
                rowType: CONST.DOMAIN.MEMBERS.ROW_TYPE.MERGE_REQUEST,
                groupOrder: CONST.DOMAIN.MEMBERS.GROUP_ORDER.MERGE_REQUESTS,
                accountID: request.sourceAccountID,
                name: temporaryGetDisplayNameOrDefault({passedPersonalDetails: sourceDetails, translate, formatPhoneNumber}),
                email: `${sourceEmail} → ${targetEmail}`,
                approve: () => resolveMergeRequest(request.requestID, true),
                deny: () => resolveMergeRequest(request.requestID, false),
                disabled: pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                pendingAction,
                errors: getLatestError(domainErrors?.accountMergeRequestErrors?.[request.requestID]?.errors),
                dismissError: () => clearDomainAccountMergeRequestError(domainAccountID, request.requestID),
            };
        });

    const members: DomainMemberRowData[] = (memberIDs ?? [])
        .filter((accountID) => {
            const details = personalDetails?.[accountID];
            return !!details?.login || !!details?.displayName;
        })
        .map((accountID) => {
            const details = personalDetails?.[accountID];
            const login = details?.login ?? '';
            const customProps = getMemberCustomRowProps(accountID, domainPendingActions, domainErrors, login);
            const isPendingActionDelete = customProps?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            const group = groups?.find((securityGroup) => String(accountID) in securityGroup.details.shared);

            return {
                keyForList: String(accountID),
                accountID,
                login,
                name: temporaryGetDisplayNameOrDefault({passedPersonalDetails: details, translate, formatPhoneNumber}),
                email: formatPhoneNumber(login),
                groupName: group?.details.name ?? '-',
                errors: getLatestError(customProps?.errors),
                pendingAction: customProps?.pendingAction,
                disabled: isPendingActionDelete || !!details?.isOptimisticPersonalDetail,
                action: () => Navigation.navigate(ROUTES.DOMAIN_MEMBER_DETAILS.getRoute(domainAccountID, accountID)),
                dismissError: () => clearDomainMemberError(domainAccountID, accountID, login, group?.id, !!details?.isOptimisticPersonalDetail),
            };
        });

    // Requests can disappear in another session, so only count selections that still have a row.
    const validKeys = new Set([...members, ...mergeRequests].map((row) => row.keyForList));
    const visibleSelectedKeys = filterSet(selectedMembers, (key) => validKeys.has(key));

    // Merge-request rows share the table's selection, but the bulk actions only apply to members, so split out the selected members
    const memberKeys = new Set(members.map((member) => member.keyForList));
    const selectedMemberIDs = Array.from(visibleSelectedKeys).filter((key) => memberKeys.has(key));
    const areAllSelectedRowsMembers = visibleSelectedKeys.size > 0 && selectedMemberIDs.length === visibleSelectedKeys.size;

    const showCloseAccountModal = async () => {
        const shouldForceCloseAccount = await showCloseDomainAccountModal(selectedMemberIDs.length);
        if (shouldForceCloseAccount === undefined) {
            return;
        }

        const domain = await Onyx.get(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`);
        for (const accountIDString of selectedMemberIDs) {
            const accountID = Number(accountIDString);
            const memberLogin = personalDetails?.[accountID]?.login;
            if (!memberLogin || !domainName) {
                continue;
            }
            const securityGroupData = selectSecurityGroupForAccount(accountID)(domain);
            closeUserAccount(domainAccountID, domainName, memberLogin, accountID, securityGroupData, shouldForceCloseAccount);
        }

        clearSelectedMembers();
    };

    const getBulkActionsButtonOptions: () => Array<DropdownOption<DomainMemberBulkActionType>> = () => {
        if (!areAllSelectedRowsMembers) {
            return [
                {
                    text: translate('domain.members.noBulkActionsAvailable'),
                    value: undefined,
                    sentryLabel: CONST.SENTRY_LABEL.DOMAIN.MEMBERS.BULK_ACTIONS_NO_OPTIONS_AVAILABLE,
                    icon: icons.Exclamation,
                    interactive: false,
                    iconFill: theme.icon,
                    iconHeight: variables.iconSizeLarge,
                    iconWidth: variables.iconSizeLarge,
                    numberOfLinesTitle: 2,
                    titleStyle: [styles.colorMuted, styles.fontWeightNormal, styles.textWrap],
                },
            ];
        }

        return [
            {
                text: translate('domain.members.closeAccount', {count: selectedMemberIDs.length}),
                value: CONST.DOMAIN.MEMBERS.BULK_ACTION_TYPES.CLOSE_ACCOUNT,
                sentryLabel: CONST.SENTRY_LABEL.DOMAIN.MEMBERS.BULK_ACTIONS_MENU_CLOSE_ACCOUNT,
                icon: icons.RemoveMembers,
                shouldSkipFocusRestore: true,
                onSelected: () => {
                    showCloseAccountModal();
                },
            },
            {
                text: translate('domain.members.moveToGroup'),
                value: CONST.DOMAIN.MEMBERS.BULK_ACTION_TYPES.MOVE_TO_GROUP,
                sentryLabel: CONST.SENTRY_LABEL.DOMAIN.MEMBERS.BULK_ACTIONS_MENU_MOVE_TO_GROUP,
                icon: icons.Transfer,
                onSelected: () => {
                    setDomainMembersSelectedForMove(selectedMemberIDs);
                    Navigation.navigate(ROUTES.DOMAIN_MEMBERS_MOVE_TO_GROUP.getRoute(domainAccountID));
                },
            },
        ];
    };

    const onDownloadCSV = () => {
        if (isOffline) {
            showConfirmModal({
                title: translate('common.youAppearToBeOffline'),
                prompt: translate('common.thisFeatureRequiresInternet'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
                shouldHandleNavigationBack: true,
            });
            return;
        }
        exportMembersToCSV(
            domainAccountID,
            () => {
                showConfirmModal({
                    title: translate('common.downloadFailedTitle'),
                    prompt: translate('common.downloadFailedDescription'),
                    confirmText: translate('common.buttonConfirm'),
                    shouldShowCancelButton: false,
                    shouldHandleNavigationBack: true,
                });
            },
            translate,
        );
    };

    const hasSettingsErrors = hasDomainMembersSettingsErrors(domainErrors);
    const getHeaderButtons = () => {
        // The wide layout offers these actions in the floating bar over the table instead, so its header keeps the
        // page's own buttons no matter what is selected.
        return shouldUseNarrowLayout && canSelectMultiple ? (
            <ButtonWithDropdownMenu<DomainMemberBulkActionType>
                sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.BULK_ACTIONS_DROPDOWN}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                shouldAlwaysShowDropdownMenu
                customText={translate('workspace.common.selected', {count: visibleSelectedKeys.size})}
                size={CONST.BUTTON_SIZE.MEDIUM}
                onPress={() => null}
                options={getBulkActionsButtonOptions()}
                isSplitButton={false}
                style={shouldDisplayButtonsInSeparateLine && [styles.flexGrow1, styles.mb3]}
                isDisabled={!visibleSelectedKeys.size}
                testID="DomainMembersPage-header-dropdown-menu-button"
                wrapperStyle={shouldDisplayButtonsInSeparateLine && styles.flexGrow1}
            />
        ) : (
            <View style={[styles.flexRow, styles.gap2]}>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.ADD_MEMBER}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => Navigation.navigate(ROUTES.DOMAIN_ADD_MEMBER.getRoute(domainAccountID))}
                    innerStyles={[shouldDisplayButtonsInSeparateLine && styles.alignItemsCenter]}
                    style={shouldDisplayButtonsInSeparateLine ? [styles.flexGrow1, styles.mb3] : undefined}
                >
                    <Button.Icon src={icons.Plus} />
                    <Button.Text>{translate('domain.members.addMember')}</Button.Text>
                </Button>
                <ButtonWithDropdownMenu
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.MORE_DROPDOWN}
                    onPress={() => {}}
                    shouldAlwaysShowDropdownMenu
                    customText={translate('common.more')}
                    brickRoadIndicator={hasSettingsErrors ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined}
                    options={[
                        {
                            value: CONST.DOMAIN.MEMBERS.SECONDARY_ACTIONS.SETTINGS,
                            sentryLabel: CONST.SENTRY_LABEL.DOMAIN.MEMBERS.MORE_MENU_SETTINGS,
                            text: translate('domain.common.settings'),
                            icon: icons.Gear,
                            onSelected: () => Navigation.navigate(ROUTES.DOMAIN_MEMBERS_SETTINGS.getRoute(domainAccountID)),
                            brickRoadIndicator: hasSettingsErrors ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
                        },
                        {
                            text: translate('spreadsheet.downloadCSV'),
                            icon: icons.Download,
                            onSelected: onDownloadCSV,
                            value: CONST.DOMAIN.MEMBERS.SECONDARY_ACTIONS.SAVE_TO_CSV,
                            sentryLabel: CONST.SENTRY_LABEL.DOMAIN.MEMBERS.MORE_MENU_DOWNLOAD_CSV,
                        },
                    ]}
                    isSplitButton={false}
                    wrapperStyle={styles.flexGrow0}
                />
            </View>
        );
    };

    if (!isDomainValidated) {
        return (
            <DomainNotFoundPageWrapper domainAccountID={domainAccountID}>
                <ScreenWrapper
                    enableEdgeToEdgeBottomSafeAreaPadding
                    shouldEnableMaxHeight
                    shouldShowOfflineIndicatorInWideScreen
                    testID="DomainMembersPage"
                >
                    <HeaderCentralPane title={translate('domain.domainMembers')} />
                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        addBottomSafeAreaPadding
                        style={[styles.settingsPageBackground, styles.flex1, styles.w100]}
                    >
                        <View style={shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection}>
                            <FeatureList
                                title={translate('domain.domainMembers')}
                                renderSubtitle={() => (
                                    <SectionSubtitleHTML
                                        html={translate('domain.members.membersFeatureList.subtitle', {domainName: `@${domainName ?? ''}`})}
                                        wrapperStyle={styles.pt3}
                                    />
                                )}
                                ctaText={translate('domain.verifyDomain.title')}
                                ctaAccessibilityLabel={translate('domain.verifyDomain.title')}
                                onCtaPress={() => {
                                    Navigation.navigate(ROUTES.DOMAIN_MEMBERS_VERIFY.getRoute(domainAccountID));
                                }}
                                illustrationBackgroundColor={colors.ice800}
                                illustration={illustrations.LaptopWithMembers}
                                illustrationStyle={styles.emptyStateSamlIllustration}
                                illustrationContainerStyle={[styles.cardSectionIllustrationContainer, styles.justifyContentCenter, styles.pv5]}
                                titleStyles={styles.textHeadlineH1}
                            >
                                <FeatureList.Item icon={illustrations.BuildingCross}>{translate('domain.members.membersFeatureList.controlPolicyCreation')}</FeatureList.Item>
                                <FeatureList.Item icon={illustrations.LockClosed}>{translate('domain.members.membersFeatureList.enableSamlSso')}</FeatureList.Item>
                                <FeatureList.Item icon={illustrations.Encryption}>{translate('domain.members.membersFeatureList.enforce2FA')}</FeatureList.Item>
                            </FeatureList>
                        </View>
                    </ScrollView>
                </ScreenWrapper>
            </DomainNotFoundPageWrapper>
        );
    }

    return (
        <BaseDomainMembersPage
            domainAccountID={domainAccountID}
            members={members}
            mergeRequests={mergeRequests}
            headerTitle={translate('domain.members.title')}
            headerContent={getHeaderButtons()}
            selectedMembers={visibleSelectedKeys}
            setSelectedMembers={setSelectedMembers}
            useSelectionModeHeader={selectionModeHeader}
            filterConfig={filterConfig}
            isItemInFilter={isItemInFilter}
            shouldShowGroupFilter={shouldShowGroupFilter}
            shouldShowGroupColumn={shouldShowGroupColumn}
            bulkActionOptions={getBulkActionsButtonOptions()}
            onBackButtonPress={() => {
                if (isMobileSelectionModeEnabled) {
                    clearSelectedMembers();
                    turnOffMobileSelectionMode();
                    return;
                }
                Navigation.popToSidebar();
            }}
        />
    );
}

export default DomainMembersPage;
