import {createContext} from 'react';

/**
 * Px width of each column of the table currently being rendered, indexed by column position. Each row lays its cells
 * out on its own, so `TableRenderer` resolves the widths once from the whole table and shares them here to keep the
 * header and body cells of a column the same width.
 */
const TableColumnWidthsContext = createContext<number[]>([]);

export default TableColumnWidthsContext;
