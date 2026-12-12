import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getContinuousChain} from '@libs/PaginationUtils';
import {getSortedReportActionsForDisplay} from '@libs/ReportActionsUtils';
import {canUserPerformWriteAction} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useState} from 'react';

import useInitial from './useInitial';
import useOneTransactionThreadLinkedAction from './useOneTransactionThreadLinkedAction';
import useOnyx from './useOnyx';
import useReportIsArchived from './useReportIsArchived';

type UsePaginatedReportActionsOptions = {
    /** Whether to link to the oldest unread report action, if no other report action id is provided. */
    shouldLinkToOldestUnreadReportAction?: boolean;

    /** When true, pagination anchors to the newest window only (ignores route and unread-derived anchors). */
    treatAsNoPaginationAnchor?: boolean;

    /**
     * When true, the unread anchor snapshots the first *defined* lastReadTime (via `useInitial`) instead of the
     * first-render ref value. This is needed for the Concierge cold-open flow (https://github.com/Expensify/App/issues/93196),
     * where the report can be undefined on first render and a plain ref would latch `undefined`, preventing the unread
     * anchor from ever resolving. Scoped to Concierge so regular inbox chat pagination keeps the first-render ref behavior.
     */
    shouldSnapshotInitialLastReadTime?: boolean;
};

/**
 * Get the longest continuous chunk of reportActions including the linked reportAction. If not linking to a specific action, returns the continuous chunk of newest reportActions.
 */
function usePaginatedReportActions(reportID: string | undefined, reportActionID?: string, options?: UsePaginatedReportActionsOptions) {
    const {shouldLinkToOldestUnreadReportAction = false, treatAsNoPaginationAnchor = false, shouldSnapshotInitialLastReadTime = false} = options ?? {};

    const nonEmptyStringReportID = getNonEmptyStringOnyxID(reportID);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${nonEmptyStringReportID}`);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const hasWriteAccess = canUserPerformWriteAction(report, isReportArchived);

    const getSortedAllReportActionsSelector = (allReportActions: OnyxEntry<ReportActions>): ReportAction[] => {
        return getSortedReportActionsForDisplay(allReportActions, hasWriteAccess, true, undefined, nonEmptyStringReportID);
    };

    const [sortedAllReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${nonEmptyStringReportID}`, {
        selector: getSortedAllReportActionsSelector,
    });
    const [reportActionPages] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${nonEmptyStringReportID}`);

    // Default (regular inbox chats): snapshot lastReadTime at first render.
    const [firstRenderLastReadTime] = useState(report?.lastReadTime);
    // Concierge only: snapshot the first non-undefined lastReadTime. On a cold open the report can be
    // undefined on first render; useInitial waits for the first defined (pre-read) value instead of
    // latching undefined like a first-render snapshot, so the unread anchor can still resolve after the report loads.
    const firstDefinedLastReadTime = useInitial(report?.lastReadTime);

    // A one-expense report also shows the comments of its transaction thread. A linked comment of that thread is not one of
    // this report's actions, so it can't anchor this report's pages: they would come back empty for every caller (the action
    // list, the receipt panel, the fetch handler). The thread's comments are read whole, so the comment still shows and is highlighted.
    // Nothing is looked up when the linked comment is ignored anyway.
    const {linkedAction: oneTransactionThreadLinkedAction, transactionThreadReportID} = useOneTransactionThreadLinkedAction(reportID, treatAsNoPaginationAnchor ? undefined : reportActionID);
    const isLinkedActionInOneTransactionThread = !!oneTransactionThreadLinkedAction;

    const getPaginationAnchorID = () => {
        if (treatAsNoPaginationAnchor) {
            return undefined;
        }

        if (reportActionID) {
            return isLinkedActionInOneTransactionThread ? undefined : reportActionID;
        }

        if (!shouldLinkToOldestUnreadReportAction) {
            return undefined;
        }

        const initialLastReadTime = shouldSnapshotInitialLastReadTime ? firstDefinedLastReadTime : firstRenderLastReadTime;
        if (!initialLastReadTime || !sortedAllReportActions?.length) {
            return undefined;
        }

        return sortedAllReportActions.findLast((reportAction) => reportAction.created > initialLastReadTime)?.reportActionID;
    };
    const id = getPaginationAnchorID();

    const getChain = (anchorID: string | undefined) =>
        sortedAllReportActions?.length
            ? getContinuousChain(sortedAllReportActions, reportActionPages ?? [], (reportAction) => reportAction.reportActionID, anchorID)
            : {data: [], hasNextPage: false, hasPreviousPage: false, resourceItem: undefined};
    let chain = getChain(id);

    // The thread's comments are found through the expense's IOU action, so that action has to be on the pages shown, or the
    // linked comment disappears. The newest pages usually have it. When it sits on older pages that aren't connected to
    // them, the pages around it are shown instead.
    if (isLinkedActionInOneTransactionThread) {
        const iouActionID = sortedAllReportActions?.find((reportAction) => reportAction.childReportID === transactionThreadReportID)?.reportActionID;
        if (iouActionID && !chain.data.some((reportAction) => reportAction.reportActionID === iouActionID)) {
            chain = getChain(iouActionID);
        }
    }

    const {data: reportActions, hasNextPage, hasPreviousPage, resourceItem} = chain;

    // When `treatAsNoPaginationAnchor` is set, we intentionally ignore `reportActionID` for pagination
    // (same as `id` above), so we must not surface a "linked" action from that id either.
    const linkedAction = !treatAsNoPaginationAnchor && reportActionID && !isLinkedActionInOneTransactionThread ? resourceItem?.item : undefined;

    const oldestUnreadReportAction = !treatAsNoPaginationAnchor && shouldLinkToOldestUnreadReportAction && resourceItem && !reportActionID ? resourceItem.item : undefined;

    return {
        reportActions,
        linkedAction,
        oldestUnreadReportAction,
        sortedAllReportActions,
        hasOlderActions: hasNextPage,
        hasNewerActions: hasPreviousPage,
        report,
    };
}

export default usePaginatedReportActions;
