import type useReportActionsScrollBehavior from '@hooks/useReportActionsScrollBehavior';

import type {useActionListRef} from '@pages/inbox/ActionListContext';
import type {useReportActionsListActions, useReportActionsListState} from '@pages/inbox/report/ReportActionsListContext';
import type useReportActionsPresentation from '@pages/inbox/report/useReportActionsPresentation';

import type * as OnyxTypes from '@src/types/onyx';

import type {LayoutChangeEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import type useReportActionsListData from './useReportActionsListData';

type ReportActionsListProps = {
    /** The ID of the report to display actions for */
    reportID: string;

    /** Whether the expense view has the owner's complete, linked draft available locally. */
    canShowCachedExpense?: boolean;

    onLayout?: (event: LayoutChangeEvent) => void;
};

type UseReportActionsListDataParams = {
    sortedVisibleReportActions: OnyxTypes.ReportAction[];
    linkedReportActionID: string | undefined;
    unreadMarkerReportActionID: string | null;
};

type UseReportActionsListPropsParams = Pick<
    Parameters<typeof useReportActionsScrollBehavior>[0],
    | 'reportID'
    | 'sortedVisibleReportActions'
    | 'renderedVisibleReportActions'
    | 'hasScrolledOverThreshold'
    | 'markNewestActionAsRead'
    | 'completeSkippedMarkAsRead'
    | 'unreadMarkerReportActionID'
    | 'unreadMarkerReportActionIndex'
    | 'draftAutoScrollKey'
> &
    Pick<ReturnType<typeof useReportActionsPresentation>, 'reportActionIDToDisplayIndex' | 'focusRequestedReportActionID'> &
    Pick<UseReportActionsListDataParams, 'linkedReportActionID'> &
    Pick<ReportActionsListProps, 'onLayout'> & {
        actionBadgeTargetID: string | undefined;
        onScrolledOverThresholdChange: (isOverThreshold: boolean) => void;
    };

type UseReportActionsListPagingParams = Pick<UseReportActionsListPropsParams, 'reportID'> &
    Pick<ReturnType<typeof useReportActionsListState>, 'hasNewerActions'> &
    Pick<ReturnType<typeof useReportActionsListActions>, 'loadOlderChats' | 'loadNewerChats'> & {
        listRef: ReturnType<typeof useActionListRef>;
    };

type UseScrollReportActionIntoViewParams = Pick<UseReportActionsListPropsParams, 'renderedVisibleReportActions' | 'reportActionIDToDisplayIndex' | 'focusRequestedReportActionID'> & {
    listRef: ReturnType<typeof useActionListRef>;
};

type UseReportActionsListRenderItemParams = Pick<
    ReturnType<typeof useReportActionsListData>,
    | 'renderedVisibleReportActions'
    | 'listData'
    | 'canonicalIndexByReportActionID'
    | 'runsByAnchorReportActionID'
    | 'expandedSystemMessageReportActionIDs'
    | 'expandSystemMessageRun'
    | 'focusRequestedReportActionID'
    | 'onExpandedSystemMessageReady'
    | 'draftMessageHTML'
    | 'draftReportActionID'
    | 'isDraftPendingCompletion'
> &
    Pick<UseReportActionsListDataParams, 'linkedReportActionID' | 'unreadMarkerReportActionID'> &
    Pick<ReportActionsListProps, 'reportID'> & {
        reportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
        isReportArchived: boolean;
        isOffline: boolean;
        sortedReportActions: OnyxTypes.ReportAction[];
    };

type UseReportActionsListTelemetryParams = Pick<ReportActionsListProps, 'reportID' | 'onLayout'>;

export type {
    ReportActionsListProps,
    UseReportActionsListDataParams,
    UseReportActionsListPropsParams,
    UseReportActionsListPagingParams,
    UseScrollReportActionIntoViewParams,
    UseReportActionsListRenderItemParams,
    UseReportActionsListTelemetryParams,
};
