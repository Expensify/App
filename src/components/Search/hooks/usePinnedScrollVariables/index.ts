/** Publishes the sticky column header's height, which focus scrolling has to clear. */
import {PINNED_HEADER_ROW_SELECTOR, STICKY_HEADER_HEIGHT_VARIABLE} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import getTableScroller from '@components/Search/primitives/getTableScroller';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

import {useLayoutEffect} from 'react';

/** @param remeasureKey Finds and measures the header again whenever it changes (typically the list data), in case the header was replaced. */
function usePinnedScrollVariables(containerRef: RefObject<ComponentRef<typeof View> | null>, isListScrollingBothAxes: boolean, remeasureKey: unknown) {
    useLayoutEffect(() => {
        const table = getTableScroller(containerRef, isListScrollingBothAxes);
        const headerRow = table?.container.querySelector(PINNED_HEADER_ROW_SELECTOR);
        if (!table || !(headerRow instanceof HTMLElement)) {
            return;
        }
        const {container} = table;

        const writeHeaderHeight = () => {
            container.style.setProperty(STICKY_HEADER_HEIGHT_VARIABLE, `${headerRow.getBoundingClientRect().height}px`);
        };
        writeHeaderHeight();

        const resizeObserver = new ResizeObserver(writeHeaderHeight);
        resizeObserver.observe(headerRow);
        return () => resizeObserver.disconnect();
    }, [containerRef, isListScrollingBothAxes, remeasureKey]);
}

export default usePinnedScrollVariables;
