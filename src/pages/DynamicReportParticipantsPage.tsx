import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption, WorkspaceMemberBulkActionType} from '@components/ButtonWithDropdownMenu/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import type {TableHandle} from '@components/Table';
import type {ReportParticipantRowData, ReportParticipantsTableColumnKey} from '@components/Tables/ReportParticipantsTable';
import ReportParticipantsTable from '@components/Tables/ReportParticipantsTable';

import useConfirmModal from '@hooks/useConfirmModal';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useFilteredSelection from '@hooks/useFilteredSelection';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails, usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import {useReportName} from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useSelectedKeysArray from '@hooks/useSelectedKeysArray';
import useThemeStyles from '@hooks/useThemeStyles';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {openRoomMembersPage, removeFromGroupChat, updateGroupChatMemberRoles} from '@libs/actions/Report';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ParticipantsNavigatorParamList} from '@libs/Navigation/types';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {isPolicyGuest} from '@libs/PolicyUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {
    canInviteMembersToReport,
    canRemoveSupportTicketParticipant,
    getReportPersonalDetailsParticipants,
    isAnnounceRoom,
    isArchivedNonExpenseReport,
    isChatRoom,
    isChatThread,
    isGroupChatAdmin,
    isGroupChat as isGroupChatUtils,
    isMoneyRequestReport,
    isPolicyExpenseChat,
    isSelfDM,
    isTaskReport,
} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {accountIDSelector} from '@src/selectors/Session';
import type {PersonalDetails} from '@src/types/onyx';

import type {TupleToUnion, ValueOf} from 'type-fest';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import type {WithReportOrNotFoundProps} from './inbox/report/withReportOrNotFound';

import withReportOrNotFound from './inbox/report/withReportOrNotFound';

type DynamicReportParticipantsPageProps = WithReportOrNotFoundProps & PlatformStackScreenProps<ParticipantsNavigatorParamList, typeof SCREENS.REPORT_PARTICIPANTS.DYNAMIC_ROOT>;
function DynamicReportParticipantsPage({report}: DynamicReportParticipantsPageProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_PARTICIPANTS.path);
    const navigateBackToReportDetails = () => {
        Navigation.goBack(backPath);
    };
    const icons = useMemoizedLazyExpensifyIcons(['MakeAdmin', 'Plus', 'RemoveMembers', 'User']);
    const {translate, formatPhoneNumber} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();

    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to use the selection mode only on small screens
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth} = useResponsiveLayout();
    const tableRef = useRef<TableHandle<ReportParticipantRowData, ReportParticipantsTableColumnKey, string>>(null);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const [reportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`);
    const derivedReportName = useReportName(report?.reportID);
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [personalDetails] = useAllPersonalDetails();
    const isCurrentUserAdmin = currentUserAccountID !== undefined && isGroupChatAdmin(report, currentUserAccountID);
    const isGroupChat = isGroupChatUtils(report);
    const isCurrentUserGroupChatAdmin = isGroupChat && isCurrentUserAdmin;
    const policy = usePolicy(report?.policyID);
    const isGuestAnnounceRoom = isAnnounceRoom(report) && isPolicyGuest(policy);
    const shouldShowNotFoundView = !report || isArchivedNonExpenseReport(report, isReportArchived) || isSelfDM(report) || isGuestAnnounceRoom;
    const shouldShowInviteButton = canInviteMembersToReport(report, policy, isReportArchived, currentUserAccountID);
    const {isOffline} = useNetwork();
    const canSelectMultiple = isGroupChat && isCurrentUserAdmin && (isSmallScreenWidth ? isMobileSelectionModeEnabled : true);

    const {personalDetailsParticipants, participantsForDisplay} = getReportPersonalDetailsParticipants(report, personalDetails, reportMetadata);
    const participantsForDisplayMap = participantsForDisplay.reduce<Record<number, TupleToUnion<typeof participantsForDisplay>>>((acc, participant) => {
        acc[participant.accountID] = participant;
        return acc;
    }, {});

    const filterParticipants = (participant?: PersonalDetails) => {
        if (!participant) {
            return false;
        }
        return !!participantsForDisplayMap[participant.accountID] && !participantsForDisplayMap[participant.accountID].isPendingDelete;
    };

    const [selectedAccountIDs, setSelectedMembers] = useFilteredSelection(personalDetailsParticipants, filterParticipants);
    const selectedMembers = useSelectedKeysArray(selectedAccountIDs);
    // Bulk member actions (remove, change role) only exist for group chats, so expense reports always render the invite button instead.
    const shouldShowBulkActionsButton = isGroupChat && (isSmallScreenWidth ? canSelectMultiple : selectedMembers.length > 0);
    const firstSelectedMember = selectedMembers?.at(0);
    const [firstSelectedMemberDetails] = usePersonalDetail(firstSelectedMember);

    // The Table stores selection as string keys, while this page tracks accountIDs as numbers.
    const updateSelectedParticipants = (keys: ReadonlySet<string>) => setSelectedMembers(new Set(Array.from(keys, Number)));

    // Get the active chat members by filtering out the pending members with delete action
    const activeParticipants = participantsForDisplay.filter((participant) => isOffline || !participant.isPendingDelete);

    useEffect(() => {
        if (!isAnnounceRoom(report) || isGuestAnnounceRoom) {
            return;
        }
        openRoomMembersPage(report.reportID);
        // We only want to fetch room members once on mount, not when report changes
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useSearchBackPress({
        onClearSelection: () => setSelectedMembers(new Set()),
        onNavigationCallBack: () => {
            if (!report) {
                return;
            }

            navigateBackToReportDetails();
        },
    });

    const removeUsers = () => {
        const accountIDsToRemove = selectedMembers.filter((id) => id !== currentUserAccountID);
        removeFromGroupChat(report, accountIDsToRemove);
        setSelectedMembers(new Set());
    };

    const showRemoveMembersModal = async () => {
        const {action} = await showConfirmModal({
            title: translate('workspace.people.removeMembersTitle', {count: selectedMembers.length}),
            prompt: translate('workspace.people.removeMembersPrompt', {
                count: selectedMembers.length,
                memberName: formatPhoneNumber(firstSelectedMemberDetails?.displayName ?? ''),
            }),
            confirmText: translate('common.remove'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });

        if (action === ModalActions.CONFIRM) {
            removeUsers();
        }
    };

    const changeUserRole = (role: ValueOf<typeof CONST.REPORT.ROLE>) => {
        const accountIDsToUpdate = selectedMembers.filter((id) => report.participants?.[id].role !== role);
        updateGroupChatMemberRoles(report.reportID, accountIDsToUpdate, role);
        setSelectedMembers(new Set());
    };

    const openMemberDetails = (accountID: number) => {
        if ((isGroupChat && isCurrentUserAdmin) || canRemoveSupportTicketParticipant(report, isReportArchived, currentUserAccountID, accountID)) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_PARTICIPANTS_DETAILS.getRoute(accountID)));
            return;
        }
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(accountID)));
    };

    const participants: ReportParticipantRowData[] = activeParticipants.map((participantForDisplay) => {
        const {accountID, details, isDisabled, pendingAction, role} = participantForDisplay;

        return {
            keyForList: `${accountID}`,
            accountID,
            login: details?.login ?? '',
            name: temporaryGetDisplayNameOrDefault({passedPersonalDetails: details, translate, formatPhoneNumber}),
            email: formatPhoneNumber(details?.login ?? ''),
            isAdmin: role === CONST.REPORT.ROLE.ADMIN,
            isGroupChat,
            disabled: isDisabled,
            isSelectionDisabled: accountID === currentUserAccountID,
            pendingAction,
            action: () => openMemberDetails(accountID),
        };
    });

    const selectedKeys = new Set(Array.from(selectedAccountIDs, String));

    const isAtLeastOneAdminSelected = selectedMembers.some((accountId) => participantsForDisplayMap[accountId]?.role === CONST.REPORT.ROLE.ADMIN);
    const isAtLeastOneMemberSelected = selectedMembers.some((accountId) => participantsForDisplayMap[accountId]?.role === CONST.REPORT.ROLE.MEMBER);

    const bulkActionsButtonOptions: Array<DropdownOption<WorkspaceMemberBulkActionType>> = [
        {
            text: translate('workspace.people.removeMembersTitle', {count: selectedMembers.length}),
            value: CONST.POLICY.MEMBERS_BULK_ACTION_TYPES.REMOVE,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.PARTICIPANTS_SELECTION_MENU.REMOVE,
            icon: icons.RemoveMembers,
            shouldSkipFocusRestore: true,
            onSelected: showRemoveMembersModal,
        },
    ];

    if (isAtLeastOneAdminSelected) {
        bulkActionsButtonOptions.push({
            text: translate('workspace.people.makeMember', {count: selectedMembers.length}),
            value: CONST.POLICY.MEMBERS_BULK_ACTION_TYPES.MAKE_MEMBER,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.PARTICIPANTS_SELECTION_MENU.MAKE_MEMBER,
            icon: icons.User,
            onSelected: () => changeUserRole(CONST.REPORT.ROLE.MEMBER),
        });
    }

    if (isAtLeastOneMemberSelected) {
        bulkActionsButtonOptions.push({
            text: translate('workspace.people.makeGroupAdmin', {count: selectedMembers.length}),
            value: CONST.POLICY.MEMBERS_BULK_ACTION_TYPES.MAKE_ADMIN,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.PARTICIPANTS_SELECTION_MENU.MAKE_ADMIN,
            icon: icons.MakeAdmin,
            onSelected: () => changeUserRole(CONST.REPORT.ROLE.ADMIN),
        });
    }

    const selectionModeHeader = isMobileSelectionModeEnabled && isSmallScreenWidth;

    const headerTitle =
        isChatRoom(report) || isPolicyExpenseChat(report) || isChatThread(report) || isTaskReport(report) || isMoneyRequestReport(report) || isGroupChat
            ? translate('common.members')
            : translate('common.details');

    const reportParticipantsTableHeader = shouldShowInviteButton ? (
        <View style={[pageGutter, styles.w100]}>
            {shouldShowBulkActionsButton ? (
                <ButtonWithDropdownMenu<WorkspaceMemberBulkActionType>
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.PARTICIPANTS_SELECTION_DROPDOWN}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    shouldAlwaysShowDropdownMenu
                    pressOnEnter
                    customText={translate('workspace.common.selected', {count: selectedMembers.length})}
                    size={CONST.BUTTON_SIZE.MEDIUM}
                    onPress={() => null}
                    isSplitButton={false}
                    options={bulkActionsButtonOptions}
                    style={[shouldUseNarrowLayout && styles.flexGrow1, styles.mb5]}
                    isDisabled={!selectedMembers.length}
                />
            ) : (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.PARTICIPANTS_INVITE_BUTTON}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_PARTICIPANTS_INVITE.path))}
                    innerStyles={[shouldUseNarrowLayout && styles.alignItemsCenter]}
                    style={[shouldUseNarrowLayout && styles.flexGrow1, styles.mb5]}
                >
                    <Button.Icon src={icons.Plus} />
                    <Button.Text>{translate('workspace.invite.member')}</Button.Text>
                </Button>
            )}
        </View>
    ) : undefined;

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            style={[styles.defaultModalContainer]}
            testID="DynamicReportParticipantsPage"
        >
            <FullPageNotFoundView shouldShow={shouldShowNotFoundView}>
                <HeaderWithBackButtonAndTitle
                    title={selectionModeHeader ? translate('common.selectMultiple') : headerTitle}
                    onBackButtonPress={() => {
                        if (isMobileSelectionModeEnabled) {
                            setSelectedMembers(new Set());
                            turnOffMobileSelectionMode();
                            return;
                        }

                        if (report) {
                            navigateBackToReportDetails();
                        }
                    }}
                    subtitle={StringUtils.lineBreaksToSpaces(getReportName(report, derivedReportName))}
                />

                <View style={[styles.w100, styles.flex1]}>
                    <ReportParticipantsTable
                        ref={tableRef}
                        headerComponent={reportParticipantsTableHeader}
                        members={participants}
                        isGroupChat={isGroupChat}
                        selectionEnabled={isCurrentUserGroupChatAdmin}
                        selectedKeys={selectedKeys}
                        onRowSelectionChange={updateSelectedParticipants}
                    />
                </View>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default withReportOrNotFound()(DynamicReportParticipantsPage);
