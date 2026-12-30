import type useReportActionsScrollBehavior from '@hooks/useReportActionsScrollBehavior';

import type {useActionListRef} from '@pages/inbox/ActionListContext';
import type {useReportActionsListActions, useReportActionsListState} from '@pages/inbox/report/ReportActionsListContext';
import type useReportActionsPresentation from '@pages/inbox/report/useReportActionsPresentation';

import type * as OnyxTypes from '@src/types/onyx';

import type {LegendListRef} from '@legendapp/list/react-native';
import type {RefObject} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import type useReportActionsListData from './useReportActionsListData';

type ReportActionsListProps = {
    /** The ID of the report to display actions for */
    reportID: string;

    onLayout?: (event: LayoutChangeEvent) => void;
};

type UseReportActionsListDataParams = {
    sortedVisibleReportActions: OnyxTypes.ReportAction[];
    isOffline: boolean;
    linkedReportActionID: string | undefined;
    unreadMarkerReportActionID: string | null;
};

type UseReportActionsListPropsParams = Pick<
    Parameters<typeof useReportActionsScrollBehavior>[0],
    | 'reportID'
    | 'sortedVisibleReportActions'
    | 'renderedVisibleReportActions'
    | 'markNewestActionAsRead'
    | 'completeSkippedMarkAsRead'
    | 'unreadMarkerReportActionID'
    | 'unreadMarkerReportActionIndex'
> &
    Pick<ReturnType<typeof useReportActionsPresentation>, 'reportActionIDToDisplayIndex' | 'focusRequestedReportActionID'> &
    Pick<UseReportActionsListDataParams, 'isOffline' | 'linkedReportActionID'> &
    Pick<ReportActionsListProps, 'onLayout'> & {
        isDraftPendingCompletion: boolean;
        actionBadgeTargetID: string | undefined;
        onScrolledOverThresholdChange: (isOverThreshold: boolean) => void;
    };

type UseReportActionsListPagingParams = Pick<UseReportActionsListPropsParams, 'reportID' | 'renderedVisibleReportActions' | 'isOffline'> &
    Pick<
        ReturnType<typeof useReportActionsListState>,
        'hasOlderActions' | 'hasNewerActions' | 'oldestReportActionID' | 'hasLoadingOlderReportActionsError' | 'hasLoadingNewerReportActionsError'
    > &
    Pick<ReturnType<typeof useReportActionsListActions>, 'loadOlderChats' | 'loadNewerChats'> &
    Pick<UseReportActionsListTelemetryParams, 'listID' | 'loadedInitialViewportListID'> &
    Pick<ReturnType<typeof useReportActionsScrollBehavior>, 'shouldShowNewerActionsSkeleton'> & {
        /** Set once this list's initial scroll has landed; until then, offsets near an edge must not load a page */
        readyEndListIDRef: RefObject<string | undefined>;

        /** Height of the list footer, which holds the newer-messages skeleton */
        footerSizeRef: RefObject<number>;

        /** Tells whether the reader is still near the newest message when a page arrives without a scroll */
        legendListRef: RefObject<LegendListRef | null>;
    };

type UseScrollReportActionIntoViewParams = Pick<UseReportActionsListPropsParams, 'renderedVisibleReportActions' | 'reportActionIDToDisplayIndex' | 'focusRequestedReportActionID'> & {
    listRef: ReturnType<typeof useActionListRef>;
};

type UseReportActionsListWebInputParams = Pick<UseReportActionsListTelemetryParams, 'listID' | 'loadedInitialViewportListID'> &
    Pick<ReturnType<typeof useReportActionsScrollBehavior>, 'scrollToLatest' | 'stopLinkedMessagePositioning'> & {
        legendListRef: RefObject<LegendListRef | null>;
    };

type UseReportActionsListRenderItemParams = Pick<
    ReturnType<typeof useReportActionsListData>,
    | 'renderedVisibleReportActions'
    | 'reportActionsToRender'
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
    Pick<UseReportActionsListDataParams, 'isOffline' | 'linkedReportActionID' | 'unreadMarkerReportActionID'> &
    Pick<ReportActionsListProps, 'reportID'> & {
        reportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
        isReportArchived: boolean;
        sortedReportActions: OnyxTypes.ReportAction[];
        shouldShowSkeletonBelowLinkedAction: boolean;
        hasRowsBelowLinkedAction: boolean;
        hideSkeletonBelowLinkedAction: () => void;
    };

type UseReportActionsListTelemetryParams = {
    reportID: string;
    listID: string;
    loadedInitialViewportListID: string | undefined;
    shouldShowInitialViewportSkeleton: boolean;
};

export type {
    ReportActionsListProps,
    UseReportActionsListDataParams,
    UseReportActionsListPropsParams,
    UseReportActionsListPagingParams,
    UseScrollReportActionIntoViewParams,
    UseReportActionsListWebInputParams,
    UseReportActionsListRenderItemParams,
    UseReportActionsListTelemetryParams,
};
