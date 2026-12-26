import {createContext} from 'react';

/**
 * Returns how long a newly shown row of the table waits before it grows in. Rows that show up together start one
 * after another, top to bottom.
 */
const TableRowStaggerContext = createContext<(() => number) | undefined>(undefined);

export default TableRowStaggerContext;
