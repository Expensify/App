/**
 * Writes CSS variables for the sticky header and pinned group: the group's width, how far its columns narrow to leave part of
 * the table visible, and its shadow, which is all a scroll changes.
 */
import getPinnedColumnScale from '@components/Search/pinnedCellStyles/getPinnedColumnScale';
import {
    PINNED_COLUMN_SCALE_VARIABLE,
    PINNED_GROUP_SELECTOR,
    PINNED_HEADER_ROW_SELECTOR,
    PINNED_LINE_WIDTH_VARIABLE,
    PINNED_SHRINK_VARIABLE,
    PINNED_START_EDGE_OPACITY_VARIABLE,
    STICKY_HEADER_HEIGHT_VARIABLE,
} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {useLeftPinnedColumns} from '@components/Search/PinnedColumnsContext';
import getHTMLElement from '@components/Search/primitives/getHTMLElement';
import getTableScroller from '@components/Search/primitives/getTableScroller';
import {TABLE_ROW_SELECTOR} from '@components/Table/columnResize/columnWidthExpressions';

import CONST from '@src/CONST';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

import {useLayoutEffect} from 'react';

/** What a header group lays out side by side: its checkbox and headings, without its border and shadow drawn over them. */
function getLaidOutChildren(group: HTMLElement): HTMLElement[] {
    return Array.from(group.children).filter((child): child is HTMLElement => child instanceof HTMLElement && getComputedStyle(child).position !== 'absolute');
}

/**
 * Narrows the pinned columns while their groups would cover more than their share of the table, or clears it once they fit.
 * The narrowing is lifted to measure the widths it starts from, which lays the table out again before it paints, so it never
 * shows. Every group in the header counts, so groups on both sides share one budget.
 */
function writeColumnScale(container: HTMLElement, scroller: HTMLElement, headerRow: HTMLElement) {
    container.style.removeProperty(PINNED_COLUMN_SCALE_VARIABLE);
    container.style.removeProperty(PINNED_SHRINK_VARIABLE);

    const groups = Array.from(headerRow.querySelectorAll(PINNED_GROUP_SELECTOR)).filter((group): group is HTMLElement => group instanceof HTMLElement);
    const columnScale = getPinnedColumnScale({
        columnWidths: groups.flatMap((group) => getLaidOutChildren(group).map((child) => child.getBoundingClientRect().width)),
        pinnedWidth: groups.reduce((total, group) => total + group.getBoundingClientRect().width, 0),
        visibleWidth: scroller.clientWidth,
        overflow: scroller.scrollWidth - scroller.clientWidth,
        minColumnWidth: CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH,
    });
    if (!columnScale) {
        return;
    }
    container.style.setProperty(PINNED_COLUMN_SCALE_VARIABLE, String(columnScale.scale));
    container.style.setProperty(PINNED_SHRINK_VARIABLE, `${columnScale.shrink}px`);
}

/** @param remeasureKey Finds and measures the header again whenever it changes (typically the list data), in case the header was replaced. */
function usePinnedScrollVariables(containerRef: RefObject<ComponentRef<typeof View> | null>, isListScrollingBothAxes: boolean, remeasureKey: unknown) {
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

        // A drag on a pinned column's edge moves it at the scale it started at, so a new scale mid-drag would pull the edge
        // away from the pointer. Any press in the header holds it, since only the press tells a drag apart from a click.
        let isPointerDown = false;

        const writeGroupSize = () => {
            if (headerRow && !isPointerDown) {
                writeColumnScale(container, scroller, headerRow);
            }
            if (!group) {
                return;
            }
            container.style.setProperty(PINNED_LINE_WIDTH_VARIABLE, `${group.getBoundingClientRect().width}px`);
        };

        const holdColumnScale = () => {
            isPointerDown = true;
        };
        const releaseColumnScale = () => {
            if (!isPointerDown) {
                return;
            }
            isPointerDown = false;
            writeGroupSize();
        };

        // Browser won't scroll a focused element out from under the sticky group, so scroll it out by the width the group covers.
        const revealFocusedElement = (event: FocusEvent) => {
            const target = getHTMLElement(event.target);
            // Only the group in the target's own row can cover it. A whole row has no row around it, so it's skipped.
            const rowGroup = getHTMLElement(target?.closest(`${TABLE_ROW_SELECTOR}, ${PINNED_HEADER_ROW_SELECTOR}`)?.querySelector(PINNED_GROUP_SELECTOR));
            if (!target || !rowGroup || rowGroup.contains(target)) {
                return;
            }
            const targetBox = target.getBoundingClientRect();
            const groupBox = rowGroup.getBoundingClientRect();
            // Something below the group, like a link in the row's error line, is never covered.
            if (targetBox.top >= groupBox.bottom || targetBox.bottom <= groupBox.top) {
                return;
            }
            const hiddenWidth = groupBox.right - targetBox.left;
            if (hiddenWidth > 0) {
                scroller.scrollLeft -= hiddenWidth;
            }
        };

        writeGroupSize();
        writeScrollState();
        scroller.addEventListener('scroll', writeScrollState, {passive: true});
        scroller.addEventListener('focusin', revealFocusedElement);
        // Capture, since a drag stops its press from reaching anything above the handle.
        headerRow?.addEventListener('pointerdown', holdColumnScale, true);
        window.addEventListener('pointerup', releaseColumnScale, true);
        window.addEventListener('pointercancel', releaseColumnScale, true);

        // Column or window resize changes the group's width, or the table's, without a scroll event. A narrower window can
        // leave the header row as wide as it was while the table already scrolls, so the scroller is watched too.
        const resizeObserver = new ResizeObserver(writeGroupSize);
        for (const element of [scroller, headerRow, group]) {
            if (element) {
                resizeObserver.observe(element);
            }
        }

        return () => {
            resizeObserver.disconnect();
            scroller.removeEventListener('scroll', writeScrollState);
            scroller.removeEventListener('focusin', revealFocusedElement);
            headerRow?.removeEventListener('pointerdown', holdColumnScale, true);
            window.removeEventListener('pointerup', releaseColumnScale, true);
            window.removeEventListener('pointercancel', releaseColumnScale, true);
            for (const variable of [PINNED_LINE_WIDTH_VARIABLE, PINNED_START_EDGE_OPACITY_VARIABLE, PINNED_COLUMN_SCALE_VARIABLE, PINNED_SHRINK_VARIABLE]) {
                container.style.removeProperty(variable);
            }
        };
    }, [containerRef, isListScrollingBothAxes, hasPins, remeasureKey]);
}

export default usePinnedScrollVariables;
