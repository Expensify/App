/**
 * The report-actions LegendList together with the viewport tracking that keeps the content at its bottom edge in
 * place when the list resizes. Both are created and dropped together, so a new list never inherits the tracking of
 * the list it replaces.
 */
import type {LegendListProps} from '@components/LegendList';
import LegendList from '@components/LegendList';

import type * as OnyxTypes from '@src/types/onyx';

import type {LegendListRef} from '@legendapp/list/react-native';
import type {RefObject} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import React, {useRef} from 'react';

import type {ScrollEvent} from './useViewportBottomAnchor/types';

import useViewportBottomAnchor from './useViewportBottomAnchor';

// The wrapped handlers are declared here instead of taken from LegendList, whose web typings give them DOM events.
type ViewportBottomAnchoredLegendListProps = Omit<
    LegendListProps<OnyxTypes.ReportAction>,
    'ref' | 'data' | 'renderScrollComponent' | 'onReady' | 'onScroll' | 'onUserScroll' | 'onLayout'
> & {
    ref: RefObject<LegendListRef | null>;

    data: readonly OnyxTypes.ReportAction[];

    /** Whether the rows start at the top edge of the list instead of ending at its bottom edge. */
    shouldBeAlignedToTop: boolean;

    /** Called with the new distance from the end of the list after a resize moved the offset. */
    onViewportBottomPreserved?: (distanceFromEnd: number) => void;

    onReady?: () => void;

    onScroll?: (event: ScrollEvent) => void;

    onUserScroll?: () => void;

    onLayout?: (event: LayoutChangeEvent) => void;
};

/**
 * Give this list a `key` that changes whenever the list has to start over, so the list and its viewport tracking are
 * created together. Keep the alignment out of that key: a change of alignment has to keep the native scroll position.
 */
function ViewportBottomAnchoredLegendList({
    ref,
    data,
    shouldBeAlignedToTop,
    onViewportBottomPreserved,
    onReady,
    onScroll,
    onUserScroll,
    onLayout,
    ...listProps
}: ViewportBottomAnchoredLegendListProps) {
    const {startViewportAnchor, deferScrollUntilViewportCorrected, finishViewportCorrection, preserveViewportBottom, renderScrollComponent} = useViewportBottomAnchor({
        legendListRef: ref,
        listData: data,
        shouldBeAlignedToTop,
    });
    // Resizes before LegendList has positioned the list are its own initial layout, which has nothing to preserve.
    // The anchor can start before that on web, when the screen regains focus.
    const isListReadyRef = useRef(false);

    const startAnchorOnceReady = () => {
        onReady?.();
        isListReadyRef.current = true;
        startViewportAnchor();
    };

    const trackScroll = (event: ScrollEvent) => {
        if (deferScrollUntilViewportCorrected(event)) {
            return;
        }
        onScroll?.(event);
    };

    const stopViewportCorrection = () => {
        finishViewportCorrection();
        onUserScroll?.();
    };

    const keepViewportBottomOnResize = (event: LayoutChangeEvent) => {
        onLayout?.(event);
        if (!isListReadyRef.current) {
            return;
        }
        // A replayed scroll event goes through the deferral check again, like one that arrives from native.
        const distanceFromEnd = preserveViewportBottom(event.nativeEvent.layout.height, trackScroll);
        if (distanceFromEnd !== undefined) {
            onViewportBottomPreserved?.(distanceFromEnd);
        }
    };

    return (
        <LegendList
            {...listProps}
            ref={ref}
            data={data}
            renderScrollComponent={renderScrollComponent}
            onReady={startAnchorOnceReady}
            onScroll={trackScroll}
            onUserScroll={stopViewportCorrection}
            onLayout={keepViewportBottomOnResize}
        />
    );
}

export default ViewportBottomAnchoredLegendList;
export type {ViewportBottomAnchoredLegendListProps};
