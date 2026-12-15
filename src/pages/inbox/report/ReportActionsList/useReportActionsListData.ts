import {getReportActionMessage, isTransactionThread} from '@libs/ReportActionsUtils';
import {isExpenseOrBillReport, isIOUReport, isInvoiceReport} from '@libs/ReportUtils';

import {useReportActionsListState} from '@pages/inbox/report/ReportActionsListContext';
import useReportActionsPresentation from '@pages/inbox/report/useReportActionsPresentation';

import type * as OnyxTypes from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {UseReportActionsListDataParams} from './types';

import useReportActionsWithStreamedReply from './useReportActionsWithStreamedReply';

/** Prepares the rendered report rows, including streamed Concierge drafts and collapsed system messages. */
function useReportActionsListData({sortedVisibleReportActions, linkedReportActionID, unreadMarkerReportActionID}: UseReportActionsListDataParams) {
    const {report, sortedAllReportActions, parentReportAction} = useReportActionsListState();
    const {renderedVisibleReportActions, isSyntheticDraftVisible, draftReportAction, isDraftPendingCompletion} = useReportActionsWithStreamedReply(
        sortedVisibleReportActions,
        sortedAllReportActions,
    );

    const shouldCollapseSystemMessages = isExpenseOrBillReport(report) || isIOUReport(report) || isInvoiceReport(report) || isTransactionThread(parentReportAction);
    const {
        displayReportActions,
        canonicalIndexByReportActionID,
        runsByAnchorReportActionID,
        reportActionIDToDisplayIndex,
        expandedSystemMessageReportActionIDs,
        unreadMarkerReportActionIndex,
        expandSystemMessageRun,
        focusRequestedReportActionID,
        onExpandedSystemMessageReady,
    } = useReportActionsPresentation({
        // Chats collapse nothing. The shared empty list keeps the presentation's maps from being rebuilt on every render.
        visibleReportActions: shouldCollapseSystemMessages ? renderedVisibleReportActions : getEmptyArray<OnyxTypes.ReportAction>(),
        linkedReportActionID,
        unreadMarkerReportActionID,
    });
    const listData = shouldCollapseSystemMessages ? displayReportActions : renderedVisibleReportActions;
    const unreadMarkerListIndex = shouldCollapseSystemMessages
        ? unreadMarkerReportActionIndex
        : renderedVisibleReportActions.findIndex((action) => action.reportActionID === unreadMarkerReportActionID);

    const draftMessageHTML = draftReportAction ? getReportActionMessage(draftReportAction)?.html : undefined;
    const draftReportActionID = draftReportAction?.reportActionID;
    const draftAutoScrollKey = isSyntheticDraftVisible && draftReportAction ? `${draftReportAction.reportActionID}:${draftMessageHTML ?? ''}` : '';

    return {
        renderedVisibleReportActions,
        listData,
        canonicalIndexByReportActionID,
        runsByAnchorReportActionID,
        reportActionIDToDisplayIndex,
        expandedSystemMessageReportActionIDs,
        unreadMarkerListIndex,
        expandSystemMessageRun,
        focusRequestedReportActionID,
        onExpandedSystemMessageReady,
        draftMessageHTML,
        draftReportActionID,
        draftAutoScrollKey,
        isDraftPendingCompletion,
    };
}

export default useReportActionsListData;
