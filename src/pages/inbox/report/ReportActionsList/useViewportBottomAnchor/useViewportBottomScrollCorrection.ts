/**
 * Keeps the content at the bottom edge of the report-actions list in place when the list viewport changes height,
 * for example when the keyboard opens or the composer grows. Content size changes are not handled here.
 *
 * The list scrolls to the new offset once the platform reports the resized viewport. iOS and Android pin the scroll
 * view of an end-aligned list instead, see `useBottomPinnedScrollView`.
 */
import {getReportActionKey} from '@pages/inbox/report/ReportActionsList/reportActionListUtils';

import CONST from '@src/CONST';

import {useEffect, useRef} from 'react';

import type {ScrollEvent, UseViewportBottomAnchorParams, ViewportBottomAnchor} from './types';

type UseViewportBottomScrollCorrectionParams = Pick<UseViewportBottomAnchorParams, 'legendListRef' | 'listData' | 'listID'>;

// Native reports a viewport correction within a few frames. Scroll events deferred while waiting for it are
// replayed after this delay, so a correction that native never reports cannot hold them back for longer.
const VIEWPORT_CORRECTION_SETTLE_DELAY = 200;

/** The content at the bottom edge of the list, kept in place when the viewport changes height. */
type ViewportAnchor = {
    height: number;
    bottom: number;

    /** Whether the bottom edge was the end of the content when it was recorded. */
    isAtContentEnd: boolean;

    /** Whether LegendList followed the end when the anchor started, so a resize keeps the end in view. */
    isFollowingEnd?: boolean;

    /** A row near the bottom edge and its position when the bottom was recorded. */
    rowKey?: string;
    rowTop?: number;

    /** Set from a resize correction until native reports it, because earlier keyboard frames can still arrive. */
    awaitingScroll?: boolean;
};

/**
 * A correction that moved the offset past the end of the taller viewport. At the next input, Chrome on Android can move
 * the offset back to that end without the reader scrolling, which leaves the list short of its end.
 */
type ClampedCorrection = {
    previousMaxOffset: number;
    offset: number;
};

function useViewportBottomScrollCorrection({legendListRef, listData, listID}: UseViewportBottomScrollCorrectionParams): Omit<ViewportBottomAnchor, 'renderScrollComponent'> {
    const viewportAnchorRef = useRef<ViewportAnchor | undefined>(undefined);
    const viewportCorrectionTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const deferredScrollEventRef = useRef<ScrollEvent | undefined>(undefined);
    const clampedCorrectionRef = useRef<ClampedCorrection | undefined>(undefined);

    useEffect(
        () => () => {
            // A remounted list must not wait for, or replay, scroll events of the list it replaces.
            clearTimeout(viewportCorrectionTimeoutRef.current);
            viewportCorrectionTimeoutRef.current = undefined;
            deferredScrollEventRef.current = undefined;
            viewportAnchorRef.current = undefined;
            clampedCorrectionRef.current = undefined;
        },
        [listID],
    );

    const recordViewportBottom = (height: number, bottom: number, awaitingScroll = false) => {
        const state = legendListRef.current?.getState();
        const anchorRow = state ? listData.at(state.end) : undefined;
        const rowKey = anchorRow ? getReportActionKey(anchorRow) : undefined;
        const viewport: ViewportAnchor = {
            height,
            bottom,
            // Content shorter than the viewport ends above its bottom edge.
            isAtContentEnd: !!state && state.contentLength - bottom <= 1,
            rowKey,
            rowTop: rowKey === undefined ? undefined : state?.positionByKey(rowKey),
            awaitingScroll,
        };
        viewportAnchorRef.current = viewport;
        return viewport;
    };

    // Rows above the bottom edge can be measured after the bottom was recorded, without a scroll event reaching
    // this hook first. LegendList keeps the visible rows in place by moving the offset, so follow that row.
    const getAnchoredViewportBottom = (viewport: ViewportAnchor) => {
        const rowTop = viewport.rowKey === undefined ? undefined : legendListRef.current?.getState()?.positionByKey(viewport.rowKey);
        return rowTop === undefined || viewport.rowTop === undefined ? viewport.bottom : viewport.bottom + rowTop - viewport.rowTop;
    };

    /** Stops waiting for native to report a correction, but keeps a correction the browser can still move back. */
    const stopAwaitingViewportCorrection = () => {
        clearTimeout(viewportCorrectionTimeoutRef.current);
        viewportCorrectionTimeoutRef.current = undefined;
        deferredScrollEventRef.current = undefined;
        if (viewportAnchorRef.current) {
            viewportAnchorRef.current.awaitingScroll = false;
        }
    };

    /** Stops correcting the offset, for example because the reader starts dragging. */
    const finishViewportCorrection = () => {
        stopAwaitingViewportCorrection();
        // The reader can drag the list to the end of the taller viewport, which is not the browser moving it back.
        clampedCorrectionRef.current = undefined;
    };

    /** Anchors the current bottom edge once LegendList has positioned the list. */
    const startViewportAnchor = () => {
        const state = legendListRef.current?.getState();
        viewportAnchorRef.current = undefined;
        clampedCorrectionRef.current = undefined;
        if (state) {
            // A chat that returns from behind a thread is still hidden here. LegendList keeps following the end of the
            // hidden scroller, which has no height, so the offset and the row at the bottom edge read as the top of the chat.
            recordViewportBottom(state.scrollLength, state.scroll + state.scrollLength).isFollowingEnd = state.isFollowingEnd;
        }
    };

    /** Applies a correction again once when the browser moved the offset back to the end of the taller viewport. */
    const restoreClampedCorrection = (scrollOffset: number) => {
        const clampedCorrection = clampedCorrectionRef.current;
        if (!clampedCorrection) {
            return false;
        }
        const isClampedToPreviousEnd = Math.abs(scrollOffset - clampedCorrection.previousMaxOffset) <= 1;
        // Any other offset than the corrected one means something else moved the list, such as the reader.
        if (isClampedToPreviousEnd || Math.abs(scrollOffset - clampedCorrection.offset) > 1) {
            clampedCorrectionRef.current = undefined;
        }
        if (isClampedToPreviousEnd) {
            legendListRef.current?.scrollToOffset({offset: clampedCorrection.offset, animated: false});
        }
        return isClampedToPreviousEnd;
    };

    /**
     * Records the bottom edge a scroll event reports. Returns true when the event must not be processed yet, because
     * native has not reported a pending correction.
     */
    const deferScrollUntilViewportCorrected = (event: ScrollEvent) => {
        const {contentOffset, layoutMeasurement} = event.nativeEvent;
        const viewport = viewportAnchorRef.current;
        const bottom = contentOffset.y + layoutMeasurement.height;
        // A native scroll event can describe the next keyboard frame before its layout callback arrives, and web
        // reports an integer viewport height for a fractional layout height.
        const matchesViewport = !!viewport && Math.abs(viewport.height - layoutMeasurement.height) < 1;
        if (viewport?.awaitingScroll) {
            const isCorrectionReported = matchesViewport && Math.abs(bottom - getAnchoredViewportBottom(viewport)) <= 1;
            if (!isCorrectionReported) {
                // Until then, native can report offsets from earlier keyboard frames. The newest event is replayed
                // if the correction is never reported, so nothing it carries is lost.
                // React Native reuses a scroll event once its handler returns, so keep a copy.
                deferredScrollEventRef.current = {...event};
                return true;
            }
            stopAwaitingViewportCorrection();
        }
        if (matchesViewport && restoreClampedCorrection(contentOffset.y)) {
            return true;
        }
        if (matchesViewport) {
            recordViewportBottom(viewport.height, bottom);
        }
        return false;
    };

    /**
     * Scrolls so the anchored content stays at the bottom edge of a viewport that changed height. Returns the new
     * distance from the end of the list, or undefined when the viewport kept its height.
     */
    const preserveViewportBottom = (height: number, replayScrollEvent: (event: ScrollEvent) => void) => {
        const state = legendListRef.current?.getState();
        const viewport = viewportAnchorRef.current;
        const isSameViewportHeight = !viewport || Math.abs(height - viewport.height) < 1;
        if (!state || !viewport || height <= 0 || isSameViewportHeight) {
            return undefined;
        }

        const maxOffset = Math.max(0, state.contentLength - height);
        // LegendList can follow the end, for example to a sent message, before its scroll event reaches this hook. The
        // composer growing back to its two-line placeholder resizes the list in that frame, so keep the new end in view.
        const isListAtEnd = Math.abs(state.contentLength - state.scroll - viewport.height) <= 1;
        // The sent message can also add to the content before LegendList scrolls to it, while a multi-line composer
        // shrinks back in the same frame. Only the reader's own message follows the end: someone else's message or a
        // newer page added at the end leaves the reader where they are.
        const isSentMessageBelowEnd = viewport.isAtContentEnd && listData.at(-1)?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
        const shouldKeepEnd = isListAtEnd || isSentMessageBelowEnd;
        // A chat that followed its end when a thread covered it reappears at an offset LegendList read from the hidden
        // scroller, and LegendList measures the rows it rendered there again. Its own scroll to the end follows them.
        const shouldFollowEnd = !isListAtEnd && !!viewport.isFollowingEnd;
        const offset = shouldKeepEnd || shouldFollowEnd ? maxOffset : Math.max(0, Math.min(getAnchoredViewportBottom(viewport) - height, maxOffset));
        const shouldCorrectOffset = offset !== state.scroll;
        const previousMaxOffset = Math.max(0, state.contentLength - viewport.height);
        clampedCorrectionRef.current = offset > previousMaxOffset + 1 ? {previousMaxOffset, offset} : undefined;
        // Consecutive keyboard frames can arrive before native scrolling reports the previous correction.
        recordViewportBottom(height, offset + height, shouldCorrectOffset || !!viewport.awaitingScroll);
        if (shouldCorrectOffset) {
            clearTimeout(viewportCorrectionTimeoutRef.current);
            viewportCorrectionTimeoutRef.current = setTimeout(() => {
                const deferredScrollEvent = deferredScrollEventRef.current;
                stopAwaitingViewportCorrection();
                if (deferredScrollEvent) {
                    replayScrollEvent(deferredScrollEvent);
                }
            }, VIEWPORT_CORRECTION_SETTLE_DELAY);
            if (shouldFollowEnd) {
                legendListRef.current?.scrollToEnd({animated: false});
            } else {
                legendListRef.current?.scrollToOffset({offset, animated: false});
            }
        }
        return maxOffset - offset;
    };

    return {startViewportAnchor, deferScrollUntilViewportCorrected, finishViewportCorrection, preserveViewportBottom};
}

export default useViewportBottomScrollCorrection;
