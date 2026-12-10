import {createContext} from 'react';

import type {TableEditStore} from './createTableEditStore';

/** Read by every editable cell, so it changes only when edit mode turns on or off or the layout stops allowing it. */
type TableEditSession = {
    store: TableEditStore;

    /** The beta is on and the layout can edit inline. Edit mode can only start while this holds. */
    isAvailable: boolean;

    /** Edit mode was started and is still available. Narrowing the window hides the inputs but keeps the drafts. */
    isActive: boolean;
};

/** Read by the toolbar only. Its callbacks change with the table's data, which must not re-render the cells. */
type TableEditActions = {
    start: () => void;
    discard: () => void;
    save: () => Promise<void>;
};

const TableEditContext = createContext<TableEditSession | undefined>(undefined);

const TableEditActionsContext = createContext<TableEditActions | undefined>(undefined);

/** Row identity for the cells below it. Drafts are keyed by it, so it must survive sorting and virtualization. */
const TableEditRowContext = createContext<string | undefined>(undefined);

export {TableEditActionsContext, TableEditContext, TableEditRowContext};
export type {TableEditActions, TableEditSession};
