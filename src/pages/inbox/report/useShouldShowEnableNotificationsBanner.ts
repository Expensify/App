import useOnyxState from '@hooks/useOnyxState';

import NotificationPermission from '@libs/Notification/notificationPermission';
import type {NotificationPermissionStatus} from '@libs/Notification/notificationPermission/types';
import {isAddCommentAction, isCreatedTaskReportAction} from '@libs/ReportActionsUtils';
import {isConciergeChatReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isConciergeDescendant} from '@selectors/Report';
import {useEffect, useState} from 'react';

function hasAcknowledgedCommentFrom(actions: OnyxEntry<ReportActions>, accountID: number): boolean {
    // Only acknowledged adds count; later edits, deletions or their errors must not undo eligibility.
    // Creating a task also adds a comment, but it doesn't ask Concierge anything, so there is no response to wait for.
    return Object.values(actions ?? {}).some(
        (action) =>
            isAddCommentAction(action) &&
            action.actorAccountID === accountID &&
            !action.isOptimisticAction &&
            action.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD &&
            !isCreatedTaskReportAction(action),
    );
}

function useShouldShowEnableNotificationsBanner(report: OnyxEntry<Report>, currentUserAccountID: number): boolean {
    const isEligibleForBanner = useOnyxState((state) => {
        const conciergeReportID = state[ONYXKEYS.CONCIERGE_REPORT_ID];
        if (!report?.reportID || !conciergeReportID || !currentUserAccountID) {
            return false;
        }
        if (state[ONYXKEYS.RAM_ONLY_HAS_DISMISSED_CONCIERGE_NOTIFICATION_BANNER]) {
            return false;
        }
        // Sending from the Concierge chat opens a thread where the user waits for Concierge's response.
        const isConciergeChat = isConciergeChatReport(report, conciergeReportID);
        if (!isConciergeChat && !isConciergeDescendant(report.reportID, conciergeReportID, (reportID) => state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.parentReportID)) {
            return false;
        }
        // The question that opened a thread is stored in the Concierge chat, while follow-ups stay in the thread.
        if (hasAcknowledgedCommentFrom(state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeReportID}`], currentUserAccountID)) {
            return true;
        }
        return !isConciergeChat && hasAcknowledgedCommentFrom(state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`], currentUserAccountID);
    });
    // Reserve the banner's space before the report list makes its initial scroll-to-end measurement.
    const [permissionStatus, setPermissionStatus] = useState<NotificationPermissionStatus>(() => NotificationPermission.getStatusSync());

    useEffect(() => {
        if (!isEligibleForBanner) {
            return;
        }
        let isMounted = true;
        const checkStatus = () => {
            NotificationPermission.getStatus().then((status) => {
                if (!isMounted) {
                    return;
                }
                setPermissionStatus(status);
            });
        };
        checkStatus();
        // Permission can change in the browser's site settings while the tab stays open, so re-probe on focus.
        const canListen = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
        if (canListen) {
            window.addEventListener('focus', checkStatus);
        }
        return () => {
            isMounted = false;
            if (canListen) {
                window.removeEventListener('focus', checkStatus);
            }
        };
    }, [isEligibleForBanner]);

    return isEligibleForBanner && permissionStatus === 'default';
}

export default useShouldShowEnableNotificationsBanner;
