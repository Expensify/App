import {useMemo} from 'react';
import {useOnyx} from 'react-native-onyx';
import CONST from '../../constants';

/**
 * Reset the inbox unread badge count cache after deep link navigation.
 * This ensures the badge reflects the actual unread state rather than a stale value.
 * @param {object} onyx - Onyx store instance (injected for testability)
 */
export function refreshInboxUnreadCount(onyx) {
    if (!onyx) {
        return;
    }
    // Clear cached inbox unread count so it recalculates from reports on next render
    onyx.merge(CONST.ONYX_KEY.INBOX_UNREAD_COUNT, {count: undefined});
}

/**
 * Get the current inbox unread count from reports.
 * @param {Array} reports
 * @returns {number}
 */
export function getInboxUnreadCount(reports) {
    return reports.reduce((total, report) => {
        if (report?.reportID === CONST.REPORT.ID_INBOX || report?.isInboxReport) {
            return total + (report.unreadActionCount || 0);
        }
        return total;
    }, 0);
}

/**
 * Hook: Use the live inbox unread count.
 * @returns {number}
 */
export function useInboxUnreadCount() {
    const [reports] = useOnyx(CONST.ONYX_KEY.REPORT, []);
    const [inboxBadge] = useOnyx(CONST.ONYX_KEY.INBOX_UNREAD_COUNT, {});

    return useMemo(() => {
        // Prefer recalculated value over stale cache
        const calculated = getInboxUnreadCount(reports);
        return calculated !== 0 ? calculated : (inboxBadge?.count ?? 0);
    }, [reports, inboxBadge]);
}