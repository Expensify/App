/**
 * Keeps a linked action positioned as its measured layout settles, until the reader takes over scrolling.
 * Also reports the first frames after the list is ready, in which a late row resize is still being laid out.
 */
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import {useActionListContext} from '@pages/inbox/ActionListContext';

import CONST from '@src/CONST';

import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef, useState} from 'react';

import useReportScrollManager from './useReportScrollManager';

type LinkedReportActionScrollParams = {
    listID: string;
    linkedReportActionID: string | undefined;
    targetIndex: number;
    isLastAction: boolean;
    shouldAlignToStart: boolean;
};

// Offsets this close are the same position: native lists report whole pixels.
const POSITIONED_OFFSET_TOLERANCE = 1;

// LegendList moves the rows below a resized row one frame after the browser has drawn its new height.
const SETTLED_FRAME_COUNT = 2;

// Rows that keep resizing, like a streamed reply, must not keep the chat covered.
const SETTLE_TIMEOUT_MS = 250;

function useLinkedReportActionScroll({listID, linkedReportActionID, targetIndex, isLastAction, shouldAlignToStart}: LinkedReportActionScrollParams) {
    const isFocused = useIsFocused();
    const {getListRef} = useActionListContext();
    const reportScrollManager = useReportScrollManager();
    const [readyListID, setReadyListID] = useState<string>();
    const [measurementVersion, setMeasurementVersion] = useState(0);
    const shouldPositionRef = useRef(false);
    const wasLastActionRef = useRef(false);
    const cancelPositionRef = useRef<(() => void) | undefined>(undefined);
    const [settlingListID, setSettlingListID] = useState<string>();
    const settleFrameRef = useRef<number | undefined>(undefined);
    const settleTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const shouldAlignToEnd = isLastAction && !shouldAlignToStart;

    const stopPositioning = () => {
        shouldPositionRef.current = false;
        cancelPositionRef.current?.();
    };
    const stopPositioningFromEffect = useEffectEvent(stopPositioning);

    // Each link and list mount starts a new positioning session. Refs keep this out of render, and the
    // cleanup cancels a scroll that is still scheduled for the previous session.
    useEffect(() => {
        shouldPositionRef.current = !!linkedReportActionID;
        wasLastActionRef.current = false;
        return stopPositioningFromEffect;
    }, [linkedReportActionID, listID]);

    useEffect(() => {
        if (!isFocused) {
            return;
        }

        // Returning from a child screen must keep the reader's viewport, not reopen the old link.
        return stopPositioningFromEffect;
    }, [isFocused]);

    const cancelSettling = () => {
        if (settleFrameRef.current !== undefined) {
            cancelAnimationFrame(settleFrameRef.current);
            settleFrameRef.current = undefined;
        }
        clearTimeout(settleTimeoutRef.current);
        settleTimeoutRef.current = undefined;
    };
    const cancelSettlingFromEffect = useEffectEvent(cancelSettling);
    useEffect(() => cancelSettlingFromEffect, []);

    const finishSettling = () => {
        cancelSettling();
        setSettlingListID(undefined);
    };
    const waitForSettledFrames = (remainingFrames = SETTLED_FRAME_COUNT) => {
        if (settleFrameRef.current !== undefined) {
            cancelAnimationFrame(settleFrameRef.current);
        }
        settleFrameRef.current = requestAnimationFrame(() => {
            if (remainingFrames <= 1) {
                finishSettling();
                return;
            }
            waitForSettledFrames(remainingFrames - 1);
        });
    };

    const positionLinkedAction = useEffectEvent(() => {
        const shouldSkipPositioning = !shouldPositionRef.current || targetIndex < 0;
        if (shouldSkipPositioning) {
            return;
        }
        if (shouldAlignToEnd) {
            reportScrollManager.scrollToIndex(targetIndex, {animated: false, viewPosition: 1});
            return;
        }
        const state = getListRef()?.current?.getState?.();
        const position = linkedReportActionID ? state?.positionByKey(linkedReportActionID) : undefined;
        if (position !== undefined && state?.scroll !== undefined && state.contentLength !== undefined && state.scrollLength !== undefined) {
            const targetOffset = getLinkedActionOffset(position, state.headerSize ?? 0, state.contentLength - state.scrollLength);
            // LegendList keeps the linked action in place itself when a page loads or rows resize above it. On Android, a
            // scroll sent before that adjustment reaches the native list is moved by it as well, past the linked action.
            if (Math.abs(targetOffset - state.scroll) <= POSITIONED_OFFSET_TOLERANCE) {
                return;
            }
        }
        reportScrollManager.scrollToIndex(targetIndex, {animated: false, viewPosition: 0, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET});
    });

    // Positioning scrolls LegendList imperatively, so it runs here where it can be cancelled. The size and scroll
    // handlers only bump measurementVersion, so a burst of measurements collapses into one scroll to the latest target.
    useEffect(() => {
        // Record the final action before deferring its scroll: a reply can arrive during the transition.
        const didLinkedActionGainReplies = wasLastActionRef.current && !isLastAction;
        wasLastActionRef.current = isLastAction;
        if (didLinkedActionGainReplies) {
            stopPositioningFromEffect();
            return;
        }

        const shouldSkipPositioning = !isFocused || !linkedReportActionID || readyListID !== listID || targetIndex < 0 || !shouldPositionRef.current;
        if (shouldSkipPositioning) {
            return;
        }

        let frame: number | undefined;
        // Row size notifications precede LegendList's position recalculation. Wait for that layout
        // and the navigation transition before using the measured target position.
        const transition = TransitionTracker.runAfterTransitions({
            callback: () => {
                frame = requestAnimationFrame(positionLinkedAction);
            },
        });
        const cancel = () => {
            transition.cancel();
            if (frame !== undefined) {
                cancelAnimationFrame(frame);
            }
        };
        cancelPositionRef.current = cancel;
        return cancel;
    }, [isFocused, linkedReportActionID, listID, readyListID, targetIndex, isLastAction, shouldAlignToStart, measurementVersion]);

    const onReady = () => {
        setReadyListID(listID);
        if (!linkedReportActionID) {
            return;
        }
        // A row that resized just before the list became ready, like a report preview replacing its placeholder, is
        // drawn at its new height one frame before LegendList moves the rows below it and the browser limits the
        // scroll offset to the shorter content. Report that so the caller keeps the list covered for those frames.
        // A list the reader already sees must not be covered again.
        if (readyListID !== listID) {
            cancelSettling();
            setSettlingListID(listID);
            settleTimeoutRef.current = setTimeout(finishSettling, SETTLE_TIMEOUT_MS);
            waitForSettledFrames();
        }
        if (shouldAlignToEnd) {
            return;
        }
        // LegendList otherwise keeps the last visible row in place. A linked row that resizes after its first
        // measurement, like a report preview replacing its placeholder, would then move for a frame before it is
        // positioned again. Holding the linked row keeps it in place instead, until the reader scrolls.
        getListRef()?.current?.anchorVisibleContent?.({key: linkedReportActionID});
    };
    const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const shouldIgnoreLinkedActionScroll = !shouldPositionRef.current || readyListID !== listID || !linkedReportActionID || shouldAlignToEnd;
        if (shouldIgnoreLinkedActionScroll) {
            return;
        }
        const state = getListRef()?.current?.getState?.();
        const position = state?.positionByKey(linkedReportActionID);
        if (position === undefined) {
            return;
        }
        const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
        const targetOffset = getLinkedActionOffset(position, state?.headerSize ?? 0, contentSize.height - layoutMeasurement.height);
        // Native anchoring can commit after the row-size correction. Check the resulting viewport
        // as well, so that late adjustment cannot move a successfully positioned link out of view.
        if (Math.abs(targetOffset - contentOffset.y) > POSITIONED_OFFSET_TOLERANCE) {
            setMeasurementVersion((version) => version + 1);
        }
    };
    const onItemSizeChanged = ({index, size, previous}: {index: number; size: number; previous: number}) => {
        // Rows above the linked action are outside the viewport, so only the linked row and the rows below it count.
        const didVisibleRowResizeWhileSettling = settleTimeoutRef.current !== undefined && index >= targetIndex && size !== previous;
        if (didVisibleRowResizeWhileSettling) {
            waitForSettledFrames();
        }
        const shouldIgnoreItemSizeChange = !shouldPositionRef.current || readyListID !== listID || index > targetIndex || size === previous;
        if (shouldIgnoreItemSizeChange) {
            return;
        }
        setMeasurementVersion((version) => version + 1);
    };

    return {onReady, onItemSizeChanged, onScroll, stopPositioning, isSettling: settlingListID === listID};
}

/** Returns the scroll offset that shows a linked action near the top of the viewport, within the list's scroll range. */
function getLinkedActionOffset(position: number, headerSize: number, maximumScrollOffset: number) {
    return Math.max(0, Math.min(position + headerSize - CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET, maximumScrollOffset));
}

export default useLinkedReportActionScroll;
