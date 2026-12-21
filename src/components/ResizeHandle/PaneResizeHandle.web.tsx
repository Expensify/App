/** The draggable edge of a docked pane (the RHP, the side panel, the LHN) on web, which relies on DOM pointer capture. */
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {resetPaneWidth, setPaneWidth} from '@libs/actions/PaneWidth';
import type {PaneWidthOnyxKey} from '@libs/actions/PaneWidth';
import type {LiveSizeVariable} from '@libs/Navigation/helpers/createLiveSizeVariable';

import CONST from '@src/CONST';
import type PaneWidthBounds from '@src/types/utils/PaneWidthBounds';

import type {Ref, RefObject} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {KeyboardResize} from './useKeyboardResize';

import getDraggedSize from './getDraggedSize';
import ResizeHandleBase from './ResizeHandleBase';
import useKeyboardResize from './useKeyboardResize';
import usePointerDrag from './usePointerDrag';

type Drag = {
    startClientX: number;

    startWidth: number;

    /** Whether the pointer passed the drag slop. Until then, releasing it is a click. */
    hasMovedPointer: boolean;

    /** Last width painted into CSS, `undefined` until the pointer moves. */
    liveWidth?: number;
};

type PaneResizeHandleProps = {
    /** Where the dragged width is saved, and dropped on a reset. */
    onyxKey: PaneWidthOnyxKey;

    /** The committed width, already clamped to `bounds`. */
    width: number;

    bounds: PaneWidthBounds;

    /** The width a drag snaps onto and a click resets to. */
    defaultWidth: number;

    /** Paints the width mid-drag without rendering. Also keys `lastDragRefByLiveWidth`, so handles over one pane don't clear each other's drag. */
    liveWidth: LiveSizeVariable;

    /** Positions the strip that picks up a drag over the pane's edge. */
    style: StyleProp<ViewStyle>;

    /** The edge of the pane the handle sits on: the left one for a right-docked pane, the right one for a left-docked pane. */
    edge?: 'left' | 'right';

    /** The handle's element, holding the range input that takes its focus. */
    ref?: Ref<HTMLDivElement>;
};

type ResizingHandle = {
    dragRef: RefObject<Drag | null>;
    keyboardResizeRef: RefObject<KeyboardResize<null> | null>;
};

/** A pane and a modal stacked on it can each mount a handle over one live width, so an idle handle must not clear it while another resizes. */
const lastResizingHandleByLiveWidth = new Map<LiveSizeVariable, ResizingHandle>();

// DOM `div` styles, which the React Native style system can't type.
const HANDLE_STYLE: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    touchAction: 'none',
};

const LINE_STYLE: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: CONST.RESIZE_HANDLE.PANE_SNAPPED_INDICATOR_WIDTH / 2,
    pointerEvents: 'none',
};

// Flush against the outside of the pane's border, which the handle straddles, so the line runs straight past rounded corners.
const LINE_SIDE_STYLE = {
    left: {right: '50%'},
    right: {left: '50%'},
} satisfies Record<'left' | 'right', React.CSSProperties>;

// Delayed, so a pointer sweeping past the edge doesn't flash the line.
const HOVER_REVEAL_TRANSITION = `opacity ${CONST.RESIZE_HANDLE.HOVER_REVEAL_DURATION}ms ease-out ${CONST.RESIZE_HANDLE.HOVER_REVEAL_DELAY}ms`;

/**
 * Pressing and dragging away from the pane widens it, a click resets it, and coming near the default snaps onto it.
 * Focused, the arrow keys step the edge and Enter or Space reset it.
 */
function PaneResizeHandle({onyxKey, width, bounds: {min, max}, defaultWidth, liveWidth, style, edge = 'left', ref}: PaneResizeHandleProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [isHovered, setIsHovered] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isFocusVisible, setIsFocusVisible] = useState(false);

    // Leaving the handle hides the line at once, and a press or focus mid-delay cuts the fade short.
    const isOnlyHovered = isHovered && !isDragging && !isFocusVisible;

    const dragRef = useRef<Drag | null>(null);
    const keyboardResizeRef = useRef<KeyboardResize<null> | null>(null);
    const lineRef = useRef<HTMLDivElement>(null);
    const snap = {to: defaultWidth, threshold: CONST.RESIZE_HANDLE.PANE_SNAP_THRESHOLD};
    const reset = () => resetPaneWidth(onyxKey);

    /** Thickens the line while a drag is held on the default width. Set on the DOM, so a drag stays free of React renders. */
    const setLineSnapped = (isSnapped: boolean) => {
        lineRef.current?.style.setProperty('width', `${isSnapped ? CONST.RESIZE_HANDLE.PANE_SNAPPED_INDICATOR_WIDTH : CONST.RESIZE_HANDLE.PANE_ACTIVE_INDICATOR_WIDTH}px`);
    };

    /** Stores a width painted by a drag or the arrow keys. Shared, so both save the same way. */
    const settleWidth = (paintedWidth: number | undefined, unchangedWidth = width) => {
        // Nothing gets saved, so no render follows to clear the live width.
        if (paintedWidth === undefined || paintedWidth === unchangedWidth) {
            liveWidth.clear();
            return;
        }

        // Dropping the saved width rather than saving the default keeps the pane on the default if the default changes.
        if (paintedWidth === snap.to) {
            reset();
            return;
        }

        setPaneWidth(onyxKey, paintedWidth);
    };

    const {getKeyboardInputProps} = useKeyboardResize<null>({
        keyboardResizeRef,
        isDragging: () => !!dragRef.current,
        // The painted width until the saved one renders, so the next step builds on it.
        readSize: () => liveWidth.read() ?? width,
        isLeftEdge: edge === 'left',
        getBounds: () => ({min, max}),
        paintSize: (_, size) => liveWidth.write(size),
        // Compared with the width the keys started from, which can be saved but not rendered yet.
        settleSize: ({size, startSize}) => settleWidth(size, startSize),
        onActivate: reset,
        onShowFocus: () => {
            lastResizingHandleByLiveWidth.set(liveWidth, {dragRef, keyboardResizeRef});
            setIsFocusVisible(true);
        },
        onBlur: () => setIsFocusVisible(false),
    });

    const pointerDrag = usePointerDrag<Drag>({
        dragRef,
        onMove: (drag, clientX) => {
            // A mouse click rarely lands on the exact pixel it started from, so nothing is painted inside the slop.
            if (!drag.hasMovedPointer) {
                if (Math.abs(clientX - drag.startClientX) <= CONST.RESIZE_HANDLE.DRAG_SLOP) {
                    return;
                }

                // Kept once set, so a drag that comes back to where it started isn't a click.
                // eslint-disable-next-line no-param-reassign -- the drag is the ref's own object
                drag.hasMovedPointer = true;
            }

            // A left edge widens its pane when it moves left, a right edge when it moves right.
            const travel = edge === 'left' ? drag.startClientX - clientX : clientX - drag.startClientX;
            const draggedWidth = getDraggedSize(drag.startWidth, travel, {min, max, snap});

            // Pressing an edge already on the default and moving within the threshold changes nothing, so the snapped line waits for a real snap.
            if (draggedWidth === (drag.liveWidth ?? drag.startWidth)) {
                return;
            }

            liveWidth.write(draggedWidth);
            setLineSnapped(draggedWidth === snap.to);
            // eslint-disable-next-line no-param-reassign -- the drag is the ref's own object, read back when the drag ends
            drag.liveWidth = draggedWidth;
        },
        onEnd: ({hasMovedPointer, liveWidth: draggedWidth, startWidth}, event, isRelease) => {
            setIsDragging(false);

            // A cancelled press or reclaimed capture isn't a click, so only a release resets.
            if (!hasMovedPointer && isRelease) {
                reset();
                return;
            }

            settleWidth(draggedWidth ?? startWidth);
        },
    });

    // React now renders the saved width as the fallback, so drop the live one before paint. A window resize mid-drag or mid-hold leaves it to the resize.
    useLayoutEffect(() => {
        const lastResizingHandle = lastResizingHandleByLiveWidth.get(liveWidth);
        if (lastResizingHandle?.dragRef.current || lastResizingHandle?.keyboardResizeRef.current) {
            return;
        }

        liveWidth.clear();
    }, [width, liveWidth]);

    // The document outlives the handle, so unmounting before the save renders would otherwise pin the pane at the live width.
    useEffect(() => liveWidth.clear, [liveWidth.clear]);

    return (
        <View style={style}>
            <ResizeHandleBase
                ref={ref}
                sentryLabel={CONST.SENTRY_LABEL.RESIZE_HANDLE.PANE}
                label={translate('common.resizePanel')}
                inputProps={getKeyboardInputProps(null, width)}
                style={{...HANDLE_STYLE, ...styles.cursorColResize}}
                onPointerEnter={() => setIsHovered(true)}
                onPointerLeave={() => setIsHovered(false)}
                onPointerDown={(event) => {
                    // A held arrow's width is painted but not saved yet, so the drag starts from it and saves it in its place.
                    const pendingKeyboardWidth = keyboardResizeRef.current?.size;
                    if (!pointerDrag.startDrag(event, () => ({startClientX: event.clientX, startWidth: pendingKeyboardWidth ?? width, hasMovedPointer: false}))) {
                        return;
                    }
                    keyboardResizeRef.current = null;
                    lastResizingHandleByLiveWidth.set(liveWidth, {dragRef, keyboardResizeRef});
                    setIsDragging(true);
                }}
                {...pointerDrag.handlers}
            >
                <div
                    ref={lineRef}
                    aria-hidden
                    style={{
                        ...LINE_STYLE,
                        ...LINE_SIDE_STYLE[edge],
                        width: isDragging ? CONST.RESIZE_HANDLE.PANE_ACTIVE_INDICATOR_WIDTH : CONST.RESIZE_HANDLE.INDICATOR_WIDTH,
                        opacity: isHovered || isDragging || isFocusVisible ? 1 : 0,
                        transition: isOnlyHovered ? HOVER_REVEAL_TRANSITION : 'none',
                        ...styles.resizeIndicator,
                    }}
                />
            </ResizeHandleBase>
        </View>
    );
}

export default PaneResizeHandle;
