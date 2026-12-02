/** Writes CSS variables for the sticky header and pinned group. Scroll only toggles the group's shadow. */
import {
    PINNED_GROUP_SELECTOR,
    PINNED_HEADER_ROW_SELECTOR,
    PINNED_LINE_WIDTH_VARIABLE,
    PINNED_START_EDGE_OPACITY_VARIABLE,
    STICKY_HEADER_HEIGHT_VARIABLE,
} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {useLeftPinnedColumns} from '@components/Search/PinnedColumnsContext';
import getHTMLElement from '@components/Search/primitives/getHTMLElement';
import getTableScroller from '@components/Search/primitives/getTableScroller';

import type {RefObject} from 'react';
import type {View} from 'react-native';

import {useLayoutEffect} from 'react';

/** @param remeasureKey Finds and measures the header again whenever it changes (typically the list data), in case the header was replaced. */
function usePinnedScrollVariables(containerRef: RefObject<View | null>, isListScrollingBothAxes: boolean, remeasureKey: unknown) {
    const hasPins = useLeftPinnedColumns().length > 0;

    useLayoutEffect(() => {
        const table = getTableScroller(containerRef, isListScrollingBothAxes);
        const headerRow = getHTMLElement(table?.container.querySelector(PINNED_HEADER_ROW_SELECTOR));
        if (!table || !headerRow) {
            return;
        }
        const {container} = table;

        // Focus scroll clears the sticky header, pins or not.
        const writeHeaderHeight = () => container.style.setProperty(STICKY_HEADER_HEIGHT_VARIABLE, `${headerRow.getBoundingClientRect().height}px`);
        writeHeaderHeight();

        const resizeObserver = new ResizeObserver(writeHeaderHeight);
        resizeObserver.observe(headerRow);
        return () => {
            resizeObserver.disconnect();
            container.style.removeProperty(STICKY_HEADER_HEIGHT_VARIABLE);
        };
    }, [containerRef, isListScrollingBothAxes, remeasureKey]);

    useLayoutEffect(() => {
        if (!hasPins) {
            return;
        }
        const table = getTableScroller(containerRef, isListScrollingBothAxes);
        if (!table) {
            return;
        }
        const {container, scroller} = table;
        const headerRow = getHTMLElement(container.querySelector(PINNED_HEADER_ROW_SELECTOR));
        const group = getHTMLElement(headerRow?.querySelector(PINNED_GROUP_SELECTOR));

        let isScrolledAway: boolean | undefined;
        const writeScrollState = () => {
            // Any sideways scroll puts columns beneath the group.
            const isScrolled = scroller.scrollLeft > 0;
            if (isScrolled === isScrolledAway) {
                return;
            }
            isScrolledAway = isScrolled;
            container.style.setProperty(PINNED_START_EDGE_OPACITY_VARIABLE, String(Number(isScrolled)));
        };

        const writeLineWidth = () => {
            const lineWidth = group && scroller.scrollWidth > scroller.clientWidth ? group.getBoundingClientRect().width : undefined;
            if (lineWidth === undefined) {
                container.style.removeProperty(PINNED_LINE_WIDTH_VARIABLE);
                return;
            }
            container.style.setProperty(PINNED_LINE_WIDTH_VARIABLE, `${lineWidth}px`);
        };

        // Browser won't scroll a focused element out from under the sticky group. Skips the group itself and whole rows.
        const revealFocusedElement = (event: FocusEvent) => {
            const target = getHTMLElement(event.target);
            if (!group || !target || target.closest(PINNED_GROUP_SELECTOR) || target.querySelector(PINNED_GROUP_SELECTOR)) {
                return;
            }
            const hiddenWidth = group.getBoundingClientRect().right - target.getBoundingClientRect().left;
            if (hiddenWidth > 0) {
                scroller.scrollLeft -= hiddenWidth;
            }
        };

        writeLineWidth();
        writeScrollState();
        scroller.addEventListener('scroll', writeScrollState, {passive: true});
        scroller.addEventListener('focusin', revealFocusedElement);

        // Column or window resize changes width or overflow without a scroll event.
        const resizeObserver = new ResizeObserver(writeLineWidth);
        for (const element of [scroller, headerRow, group]) {
            if (element) {
                resizeObserver.observe(element);
            }
        }

        return () => {
            resizeObserver.disconnect();
            scroller.removeEventListener('scroll', writeScrollState);
            scroller.removeEventListener('focusin', revealFocusedElement);
            for (const variable of [PINNED_LINE_WIDTH_VARIABLE, PINNED_START_EDGE_OPACITY_VARIABLE]) {
                container.style.removeProperty(variable);
            }
        };
    }, [containerRef, isListScrollingBothAxes, hasPins, remeasureKey]);
}

export default usePinnedScrollVariables;
