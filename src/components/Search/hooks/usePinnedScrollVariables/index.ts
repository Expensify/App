/** Writes CSS variables for the sticky header and pinned groups. Scroll only toggles the groups' shadows. */
import {
    PINNED_END_EDGE_OPACITY_VARIABLE,
    PINNED_END_GROUP_SELECTOR,
    PINNED_END_LINE_WIDTH_VARIABLE,
    PINNED_GROUP_SELECTOR,
    PINNED_HEADER_ROW_SELECTOR,
    PINNED_LINE_WIDTH_VARIABLE,
    PINNED_START_EDGE_OPACITY_VARIABLE,
    STICKY_HEADER_HEIGHT_VARIABLE,
} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {usePinnedColumns} from '@components/Search/PinnedColumnsContext';
import getHTMLElement from '@components/Search/primitives/getHTMLElement';
import getTableScroller from '@components/Search/primitives/getTableScroller';
import {TABLE_ROW_SELECTOR} from '@components/Table/columnResize/columnWidthExpressions';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

import {useLayoutEffect} from 'react';

/** How far, in px, the scroller may stop short of its end and still count as there, since a zoomed page can leave a fraction of a pixel. */
const SCROLL_END_TOLERANCE = 1;

/** Whether a target overlaps a group vertically. Something below the group, like a link in the row's error line, is never covered. */
function isBesideGroup(targetBox: DOMRect, groupBox: DOMRect): boolean {
    return targetBox.top < groupBox.bottom && targetBox.bottom > groupBox.top;
}

/** @param remeasureKey Finds and measures the header again whenever it changes (typically the list data), in case the header was replaced. */
function usePinnedScrollVariables(containerRef: RefObject<ComponentRef<typeof View> | null>, isListScrollingBothAxes: boolean, remeasureKey: unknown) {
    const pinnedColumns = usePinnedColumns();
    const hasLeftPins = pinnedColumns.left.length > 0;
    const hasRightPins = pinnedColumns.right.length > 0;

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
        if (!hasLeftPins && !hasRightPins) {
            return;
        }
        const table = getTableScroller(containerRef, isListScrollingBothAxes);
        if (!table) {
            return;
        }
        const {container, scroller} = table;
        const headerRow = getHTMLElement(container.querySelector(PINNED_HEADER_ROW_SELECTOR));
        const group = getHTMLElement(headerRow?.querySelector(PINNED_GROUP_SELECTOR));
        const endGroup = getHTMLElement(headerRow?.querySelector(PINNED_END_GROUP_SELECTOR));

        let isScrolledAway: boolean | undefined;
        let isBeforeEnd: boolean | undefined;
        const writeScrollState = () => {
            // Any sideways scroll puts columns beneath the left group.
            const isScrolled = scroller.scrollLeft > 0;
            if (hasLeftPins && isScrolled !== isScrolledAway) {
                isScrolledAway = isScrolled;
                container.style.setProperty(PINNED_START_EDGE_OPACITY_VARIABLE, String(Number(isScrolled)));
            }
            // Columns are beneath the right group until the table is scrolled to its end.
            const isShort = scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft > SCROLL_END_TOLERANCE;
            if (hasRightPins && isShort !== isBeforeEnd) {
                isBeforeEnd = isShort;
                container.style.setProperty(PINNED_END_EDGE_OPACITY_VARIABLE, String(Number(isShort)));
            }
        };

        const writeLineWidths = () => {
            if (group) {
                container.style.setProperty(PINNED_LINE_WIDTH_VARIABLE, `${group.getBoundingClientRect().width}px`);
            }
            if (endGroup) {
                container.style.setProperty(PINNED_END_LINE_WIDTH_VARIABLE, `${endGroup.getBoundingClientRect().width}px`);
            }
        };

        // A column or window resize changes the groups' widths and how far the table scrolls, without a scroll event.
        const writeLayout = () => {
            writeLineWidths();
            writeScrollState();
        };

        // Browser won't scroll a focused element out from under a sticky group, so scroll it out by the width the group covers.
        const revealFocusedElement = (event: FocusEvent) => {
            const target = getHTMLElement(event.target);
            // Only the groups in the target's own row can cover it. A whole row has no row around it, so it's skipped.
            const row = target?.closest(`${TABLE_ROW_SELECTOR}, ${PINNED_HEADER_ROW_SELECTOR}`);
            if (!target || !row) {
                return;
            }
            const targetBox = target.getBoundingClientRect();
            const rowGroup = getHTMLElement(row.querySelector(PINNED_GROUP_SELECTOR));
            if (rowGroup && !rowGroup.contains(target)) {
                const groupBox = rowGroup.getBoundingClientRect();
                const hiddenWidth = groupBox.right - targetBox.left;
                if (isBesideGroup(targetBox, groupBox) && hiddenWidth > 0) {
                    scroller.scrollLeft -= hiddenWidth;
                    // Its start is what the left group covered, and a target wider than the gap between the groups can't clear both.
                    return;
                }
            }
            const rowEndGroup = getHTMLElement(row.querySelector(PINNED_END_GROUP_SELECTOR));
            if (rowEndGroup && !rowEndGroup.contains(target)) {
                const endGroupBox = rowEndGroup.getBoundingClientRect();
                const hiddenWidth = targetBox.right - endGroupBox.left;
                if (isBesideGroup(targetBox, endGroupBox) && hiddenWidth > 0) {
                    scroller.scrollLeft += hiddenWidth;
                }
            }
        };

        writeLayout();
        scroller.addEventListener('scroll', writeScrollState, {passive: true});
        scroller.addEventListener('focusin', revealFocusedElement);

        const resizeObserver = new ResizeObserver(writeLayout);
        for (const element of [scroller, headerRow, group, endGroup]) {
            if (element) {
                resizeObserver.observe(element);
            }
        }

        return () => {
            resizeObserver.disconnect();
            scroller.removeEventListener('scroll', writeScrollState);
            scroller.removeEventListener('focusin', revealFocusedElement);
            for (const variable of [PINNED_LINE_WIDTH_VARIABLE, PINNED_START_EDGE_OPACITY_VARIABLE, PINNED_END_LINE_WIDTH_VARIABLE, PINNED_END_EDGE_OPACITY_VARIABLE]) {
                container.style.removeProperty(variable);
            }
        };
    }, [containerRef, isListScrollingBothAxes, hasLeftPins, hasRightPins, remeasureKey]);
}

export default usePinnedScrollVariables;
