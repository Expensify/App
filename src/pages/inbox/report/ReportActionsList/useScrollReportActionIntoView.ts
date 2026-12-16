/**
 * Scrolls a message into view when it is revealed for focus or edited, unless it is already on screen.
 */
import useReportScrollManager from '@hooks/useReportScrollManager';

import useScrollToEditingReportAction from '@pages/inbox/report/useScrollToEditingReportAction';

import {useEffect, useRef} from 'react';

import type {UseScrollReportActionIntoViewParams} from './types';

function useScrollReportActionIntoView({renderedVisibleReportActions: listData, reportActionIDToDisplayIndex, focusRequestedReportActionID, listRef}: UseScrollReportActionIntoViewParams) {
    const reportScrollManager = useReportScrollManager();

    // Which rows are on screen, tracked so an edit started on a message the user can already see doesn't move the list.
    const viewableRowIndexesRef = useRef<Set<number>>(new Set());

    const expandedFocusIndex = focusRequestedReportActionID ? (reportActionIDToDisplayIndex.get(focusRequestedReportActionID) ?? -1) : -1;
    useEffect(() => {
        const shouldSkipExpandedActionScroll = expandedFocusIndex < 0 || viewableRowIndexesRef.current.has(expandedFocusIndex);
        if (shouldSkipExpandedActionScroll) {
            return;
        }

        // An off-window revealed message must mount before it can hand off focus.
        const frame = requestAnimationFrame(() => {
            listRef.current?.scrollToIndex({index: expandedFocusIndex, animated: false, viewPosition: 0.5});
        });
        return () => cancelAnimationFrame(frame);
    }, [expandedFocusIndex, focusRequestedReportActionID, listRef]);

    // The rendered indexes are known here, so scrolling the row into view mounts it and keeps the message visible while it's edited.
    useScrollToEditingReportAction({
        visibleReportActions: listData,
        scrollToIndex: (index) => {
            // Already on screen, so its editor has mounted and taken focus — scrolling would only yank the user.
            if (viewableRowIndexesRef.current.has(index)) {
                return;
            }

            reportScrollManager.scrollToIndex(index, {animated: false, viewPosition: 0.5});
        },
    });

    return viewableRowIndexesRef;
}

export default useScrollReportActionIntoView;
