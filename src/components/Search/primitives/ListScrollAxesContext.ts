/**
 * Lets `HorizontalTableScroll` hand a Search list its table's sideways scroll. Two contexts, so readers of the flag don't re-render
 * when the table's width changes.
 */
import type {ScrollableNodeHolder} from '@hooks/useVerticalScrollbarWidth/types';

import type {ViewStyle} from 'react-native';

import {createContext, useContext} from 'react';

import SUPPORTS_TWO_AXIS_LIST from './supportsTwoAxisList';

/** Whether the list also scrolls sideways. */
const ListScrollAxesContext = createContext(false);

type ListScroller = {
    /**
     * The width of the table the list scrolls across. Its rows are absolutely positioned, so they can't widen its content.
     * `undefined` while the table fits, so the content fills the list.
     */
    contentWidthStyle?: ViewStyle;

    /** Marks the list scroller for pinned columns and column resize. */
    scrollerDataSet: Record<string, boolean>;

    /** Measures the list's classic vertical scrollbar, so the table's width leaves room for it. */
    measureScrollbarRef?: (instance: ScrollableNodeHolder | null) => void;
};

/** `undefined` unless the list also scrolls sideways. */
const ListScrollerContext = createContext<ListScroller | undefined>(undefined);

/** Whether a Search list scrolls sideways itself. Only on web, when the view asks for it, and with a header to stick. */
function canListScrollBothAxes(shouldListScrollBothAxes: boolean, isHeaderVisible: boolean): boolean {
    return SUPPORTS_TWO_AXIS_LIST && shouldListScrollBothAxes && isHeaderVisible;
}

function useIsListScrollingBothAxes(): boolean {
    return useContext(ListScrollAxesContext);
}

function useListScroller(): ListScroller | undefined {
    return useContext(ListScrollerContext);
}

export {ListScrollAxesContext, ListScrollerContext, canListScrollBothAxes, useIsListScrollingBothAxes, useListScroller};
