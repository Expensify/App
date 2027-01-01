/**
 * The dot on the Concierge item. It is red while a Concierge conversation has an error. It is green while one needs the
 * user to act, like an open onboarding task, or has something the user hasn't read: a thread with an unread reply, or a
 * Concierge message posted after the user last read the DM that they haven't opened yet. The DM itself only starts new
 * conversations on the Concierge page, so its own read state isn't counted.
 */
import {getLatestUnreadConciergeThread, isUnreadConciergeMessage} from '@libs/ConciergeConversationUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import type {BrickRoad} from '@libs/WorkspacesSettingsUtils';
import {getChatTabBrickRoad} from '@libs/WorkspacesSettingsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {getReportLastReadTime} from '@selectors/Report';

import useOnyx from './useOnyx';
import {useReportAttributesSelector} from './useReportAttributes';
import useTheme from './useTheme';

type ConciergeTabIndicatorStatusResult = {
    /** Undefined when no Concierge conversation needs attention */
    status: BrickRoad;

    /** Undefined without a status */
    indicatorColor: string | undefined;
};

function useConciergeTabIndicatorStatus(): ConciergeTabIndicatorStatusResult {
    const theme = useTheme();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);

    const [conciergeThreads] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_CONCIERGE_THREADS);
    const hasUnreadThreadSelector = (reports: OnyxCollection<Report>) => !!getLatestUnreadConciergeThread(reports, conciergeThreads);
    const [hasUnreadThread = false] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: hasUnreadThreadSelector});

    const [conciergeLastReadTime] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(conciergeReportID)}`, {selector: getReportLastReadTime});
    const hasUnreadMessageSelector = (reportActions: OnyxEntry<ReportActions>) =>
        Object.values(reportActions ?? {}).some((reportAction) => isUnreadConciergeMessage(reportAction, conciergeLastReadTime));
    const [hasUnreadMessage = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(conciergeReportID)}`, {selector: hasUnreadMessageSelector});

    // The Inbox hides these chats, so their errors and open tasks have to show here. Open tasks set the status of the DM, which has no row of its own.
    const brickRoad = useReportAttributesSelector((attributes) =>
        conciergeReportID ? getChatTabBrickRoad([conciergeReportID, ...Object.keys(conciergeThreads?.lastActivities ?? {})], attributes.reports) : undefined,
    );

    const status = brickRoad ?? (hasUnreadThread || hasUnreadMessage ? CONST.BRICK_ROAD_INDICATOR_STATUS.INFO : undefined);
    if (!status) {
        return {status, indicatorColor: undefined};
    }
    return {status, indicatorColor: status === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR ? theme.danger : theme.iconSuccessFill};
}

export default useConciergeTabIndicatorStatus;
