/** Sums a row's column widths, counting a column without a width as 0. */
function getColumnsWidthSum(columns: Array<{key: string}>, columnWidths: Record<string, number>): number {
    return columns.reduce((total, column) => total + (columnWidths[column.key] ?? 0), 0);
}

/** Room the row has left after its columns, floored so the row never overflows the table by a fraction of a pixel. `0` when the row overflows. */
function getLeftoverWidth(columns: Array<{key: string}>, columnWidths: Record<string, number>, availableColumnsWidth: number): number {
    return Math.max(Math.floor(availableColumnsWidth - getColumnsWidthSum(columns, columnWidths)), 0);
}

export default getColumnsWidthSum;
export {getLeftoverWidth};
