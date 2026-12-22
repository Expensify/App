import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {CustomRendererProps, TBlock, TNode} from '@native-html/render';

import {useContentWidth} from '@native-html/render';
import {useContext} from 'react';

import type {CellHorizontalAlignment} from './TableColumnAlignmentContext';

import getTableColumnWidths from './getTableColumnWidths';
import HTMLTableScroll from './HTMLTableScroll';
import TableChildrenRenderer, {getElementChildren} from './TableChildrenRenderer';
import TableColumnAlignmentContext from './TableColumnAlignmentContext';
import TableColumnWidthsContext from './TableColumnWidthsContext';
import TableContentWidthContext from './TableContentWidthContext';
import TableLinkColumnContext from './TableLinkColumnContext';
import {getLinkColumnIndex} from './TableRowLink';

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
    const styles = useThemeStyles();

    // The comment-level width fills the message exactly; fall back to the HTML content width when the table is rendered
    // outside a comment. A concrete number is required because the scroller needs a fixed viewport and content width.
    const measuredContentWidth = useContext(TableContentWidthContext);
    const fallbackContentWidth = useContentWidth();
    const viewportWidth = measuredContentWidth || fallbackContentWidth;

    const columnAlignments = getColumnAlignments(tnode);
    const linkColumnIndex = getLinkColumnIndex(tnode);
    const chevronWidth = linkColumnIndex === undefined ? 0 : variables.htmlTableChevronColumnWidth;
    const {columnWidths, contentWidth} = getTableColumnWidths(tnode, viewportWidth, chevronWidth, {
        header: styles.htmlTableHeaderCellText.fontSize,
        body: styles.htmlTableCellText.fontSize,
        emoji: styles.emojisWithTextFontSize.fontSize,
    });

    return (
        <TableColumnAlignmentContext.Provider value={columnAlignments}>
            <TableColumnWidthsContext.Provider value={columnWidths}>
                <TableLinkColumnContext.Provider value={linkColumnIndex}>
                    <HTMLTableScroll
                        viewportWidth={viewportWidth}
                        contentWidth={contentWidth}
                    >
                        <TableChildrenRenderer tnode={tnode} />
                    </HTMLTableScroll>
                </TableLinkColumnContext.Provider>
            </TableColumnWidthsContext.Provider>
        </TableColumnAlignmentContext.Provider>
    );
}

export default TableRenderer;
