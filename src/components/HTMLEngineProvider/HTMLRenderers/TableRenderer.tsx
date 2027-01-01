import variables from '@styles/variables';

import type {CustomRendererProps, TBlock, TNode} from '@native-html/render';

import {useContentWidth} from '@native-html/render';
import {useContext, useState} from 'react';

import type {CellHorizontalAlignment} from './TableColumnAlignmentContext';

import HTMLTableScroll from './HTMLTableScroll';
import TableChildrenRenderer, {getElementChildren} from './TableChildrenRenderer';
import TableColumnAlignmentContext from './TableColumnAlignmentContext';
import TableContentWidthContext from './TableContentWidthContext';
import TableLinkColumnContext from './TableLinkColumnContext';
import {getLinkColumnIndex} from './TableRowLink';
import TableRowStaggerContext from './TableRowStaggerContext';

const ROW_STAGGER_MS = 80;
// Big tables take their whole space at once, so their rows share this budget to keep the box from sitting empty.
const MAX_TABLE_STAGGER_MS = 400;

/**
 * Derives the horizontal alignment for each column from the table body. Concierge expense tables put the amount in
 * the last column and carry no alignment attributes, so the last column is right-aligned to match how amounts are
 * shown elsewhere in the app; every other column stays left-aligned.
 */
function getColumnAlignments(tableNode: TNode): CellHorizontalAlignment[] {
    const bodyRows = getElementChildren(tableNode)
        .filter((section) => section.tagName === 'tbody')
        .flatMap((section) => getElementChildren(section));
    if (bodyRows.length === 0) {
        return [];
    }

    const columnCount = bodyRows.reduce((max, row) => Math.max(max, getElementChildren(row).length), 0);
    return Array.from({length: columnCount}, (_, columnIndex) => (columnIndex === columnCount - 1 ? 'right' : 'left'));
}

function TableRenderer({tnode}: CustomRendererProps<TBlock>) {
    const columnAlignments = getColumnAlignments(tnode);
    const linkColumnIndex = getLinkColumnIndex(tnode);

    // The comment-level width fills the message exactly; fall back to the HTML content width when the table is rendered
    // outside a comment. A concrete number is required because the scroller needs a fixed viewport and content width.
    const measuredContentWidth = useContext(TableContentWidthContext);
    const fallbackContentWidth = useContentWidth();
    const viewportWidth = measuredContentWidth || fallbackContentWidth;
    const chevronWidth = linkColumnIndex === undefined ? 0 : variables.htmlTableChevronColumnWidth;
    const columnsWidth = columnAlignments.length * variables.htmlTableColumnMaxWidth + 2 * variables.tableRowPaddingHorizontal + chevronWidth;
    const contentWidth = Math.max(viewportWidth, columnsWidth);

    const [getRowDelay] = useState(() => {
        const rowCount = getElementChildren(tnode).flatMap((section) => getElementChildren(section)).length;
        const rowStaggerMS = Math.min(ROW_STAGGER_MS, MAX_TABLE_STAGGER_MS / Math.max(1, rowCount));
        let nextRowStartTime = 0;
        return () => {
            const now = Date.now();
            const startTime = Math.max(now, nextRowStartTime);
            nextRowStartTime = startTime + rowStaggerMS;
            return startTime - now;
        };
    });

    return (
        <TableColumnAlignmentContext.Provider value={columnAlignments}>
            <TableLinkColumnContext.Provider value={linkColumnIndex}>
                <TableRowStaggerContext.Provider value={getRowDelay}>
                    <HTMLTableScroll
                        viewportWidth={viewportWidth}
                        contentWidth={contentWidth}
                    >
                        <TableChildrenRenderer tnode={tnode} />
                    </HTMLTableScroll>
                </TableRowStaggerContext.Provider>
            </TableLinkColumnContext.Provider>
        </TableColumnAlignmentContext.Provider>
    );
}

export default TableRenderer;
