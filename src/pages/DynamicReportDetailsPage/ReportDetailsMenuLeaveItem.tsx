import MenuItem from '@components/MenuItem';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConciergePageReportID from '@hooks/useConciergePageReportID';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {guideAccountIDsSelector} from '@hooks/useGuideAccountIDs';
import useIsAnonymousUser from '@hooks/useIsAnonymousUser';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {canMemberRead, isPolicyAdmin as isPolicyAdminUtil, isPolicyEmployee as isPolicyEmployeeUtil} from '@libs/PolicyUtils';
import {
    canLeaveChat,
    findLastAccessedReport,
    getParticipantsAccountIDsForDisplay,
    isRootGroupChat as isRootGroupChatUtil,
    isWorkspaceMemberLeavingWorkspaceRoom as isWorkspaceMemberLeavingWorkspaceRoomUtil,
} from '@libs/ReportUtils';

import {leaveGroupChat, leaveRoom} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {pendingChatMembersSelector} from '@selectors/ReportMetaData';
import React from 'react';
import Onyx from 'react-native-onyx';

type ReportDetailsMenuLeaveItemProps = {
    reportID: string;
};

function ReportDetailsMenuLeaveItem({reportID}: ReportDetailsMenuLeaveItemProps) {
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Exit']);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const parentReportAction = useParentReportAction(report);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [reportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: pendingChatMembersSelector});
    const [personalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserPersonalDetails?.accountID;
    const isAnonymousUser = useIsAnonymousUser();
    const conciergePageReportID = useConciergePageReportID();
    const isReportArchived = useReportIsArchived(reportID);
    const {showConfirmModal} = useConfirmModal();

    const shouldShowLeaveButton = canLeaveChat(report, policy, currentUserAccountID, isAnonymousUser, isReportArchived, parentReportAction);

    if (!report || !shouldShowLeaveButton) {
        return null;
    }

    const isPolicyAdmin = isPolicyAdminUtil(policy);
    const isPolicyEmployee = isPolicyEmployeeUtil(report.policyID, policy);
    const isRestrictedRoomMember = !canMemberRead(policy, currentUserPersonalDetails?.login ?? '', CONST.POLICY.POLICY_FEATURE.ROOMS);
    const isRootGroupChat = isRootGroupChatUtil(report, isReportArchived);

    const leaveChat = async () => {
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a module-level Onyx.connect used only by handlers, never read a snapshot
        const [allReportNameValuePairs, quickAction, conciergeReportID, introSelected, onboarding] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            ONYXKEYS.CONCIERGE_REPORT_ID,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.NVP_ONBOARDING,
        ]);
        const guideAccountIDs = guideAccountIDsSelector(getAllPersonalDetails());
        const {isSelfTourViewed, hasCompletedGuidedSetupFlow} = guidedSetupAndTourStatusSelector(onboarding);
        const lastAccessedReportID = findLastAccessedReport(
            false,
            guideAccountIDs,
            isAnonymousUser,
            false,
            report.reportID,
            allReportNameValuePairs,
            undefined,
            conciergePageReportID,
        )?.reportID;
        if (isRootGroupChat) {
            leaveGroupChat(
                report,
                quickAction?.chatReportID?.toString() === report.reportID,
                currentUserAccountID,
                conciergeReportID,
                introSelected,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                personalDetails,
                lastAccessedReportID,
            );
            return;
        }

        const isWorkspaceMemberLeavingWorkspaceRoom = isWorkspaceMemberLeavingWorkspaceRoomUtil(report, isPolicyEmployee, isPolicyAdmin, isRestrictedRoomMember);
        leaveRoom(
            report,
            currentUserAccountID,
            conciergeReportID,
            introSelected,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            personalDetails,
            isWorkspaceMemberLeavingWorkspaceRoom,
            lastAccessedReportID,
        );
    };

    const showLastMemberLeavingModal = async () => {
        const {action} = await showConfirmModal({
            title: translate('groupChat.lastMemberTitle'),
            prompt: translate('groupChat.lastMemberWarning'),
            confirmText: translate('common.leave'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            shouldHandleNavigationBack: false,
        });
        if (action !== ModalActions.CONFIRM) {
            return;
        }
        leaveChat();
    };

    return (
        <MenuItem.Root
            sentryLabel={CONST.SENTRY_LABEL.REPORT_DETAILS.LEAVE}
            onPress={() => {
                if (getParticipantsAccountIDsForDisplay(report, reportMetadata, false, true).length === 1 && isRootGroupChat) {
                    showLastMemberLeavingModal();
                    return;
                }

                leaveChat();
            }}
            accessibilityLabel={translate('common.leave')}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <MenuItem.Icon src={expensifyIcons.Exit} />
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{translate('common.leave')}</MenuItem.Title>
                </MenuItem.Content>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

export default ReportDetailsMenuLeaveItem;
