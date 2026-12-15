import useOnyxState from '@hooks/useOnyxState';

import NotificationPermission from '@libs/Notification/notificationPermission';
import type {NotificationPermissionStatus} from '@libs/Notification/notificationPermission/types';
import {isAddCommentAction} from '@libs/ReportActionsUtils';
import {isConciergeChatReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect, useState} from 'react';

function useShouldShowEnableNotificationsBanner(report: OnyxEntry<Report>, currentUserAccountID: number): boolean {
    const isEligibleForBanner = useOnyxState((state) => {
        if (!isConciergeChatReport(report, state[ONYXKEYS.CONCIERGE_REPORT_ID]) || !currentUserAccountID) {
            return false;
        }
        if (state[ONYXKEYS.RAM_ONLY_HAS_DISMISSED_CONCIERGE_NOTIFICATION_BANNER]) {
            return false;
        }
        const actions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.reportID}`];
        // Only acknowledged adds count; later edits, deletions or their errors must not undo eligibility.
        return Object.values(actions ?? {}).some(
            (action) =>
                isAddCommentAction(action) &&
                action.actorAccountID === currentUserAccountID &&
                !action.isOptimisticAction &&
                action.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        );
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
