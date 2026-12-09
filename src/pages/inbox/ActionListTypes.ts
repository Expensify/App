import type {RefObject} from 'react';

type ScrollToIndexParams = {
    animated?: boolean;
    index: number;
    viewOffset?: number;
    viewPosition?: number;
};

type ScrollToOffsetParams = {
    animated?: boolean;
    offset: number;
};

type ScrollToEndParams = {
    animated?: boolean;
};

/** Common imperative API used by the report scroll manager across FlatList, FlashList, and LegendList. */
type ActionListRef = {
    scrollToIndex: (params: ScrollToIndexParams) => void;
    scrollToOffset: (params: ScrollToOffsetParams) => void;
    scrollToEnd: (params?: ScrollToEndParams) => void;
    getNativeScrollRef?: () => unknown;
    getScrollableNode?: () => unknown;
    getLayout?: (index: number) => unknown;
    computeVisibleIndices?: () => {startIndex: number; endIndex: number} | undefined;
    /** FlashList's last scroll offset, which already includes its own position corrections. Other list implementations can omit this. */
    getAbsoluteLastScrollOffset?: () => number;
    /** Keeps the item with this key at its place in the viewport while rows around it load or resize, until the next scroll. */
    anchorVisibleContent?: (options: {key: string}) => void;
    /** Measured item positions supplied by LegendList. Other list implementations can omit this. */
    getState?: () =>
        | {
              positionByKey: (key: string) => number | undefined;
              sizeAtIndex?: (index: number) => number | undefined;
              elementAtIndex?: (index: number) => unknown;
              headerSize?: number;
              /** The list's current scroll offset, including adjustments LegendList has requested but the native list has not reported yet. */
              scroll?: number;
              contentLength?: number;
              scrollLength?: number;
          }
        | undefined;
};

/** Ref to the underlying list instance attached via `ref={}`. */
type ActionListRefType = RefObject<ActionListRef | null> | null;

export default ActionListRefType;
export type {ActionListRef};
