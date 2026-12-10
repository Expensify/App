import type {ReactNode} from 'react';

import React from 'react';

import {TableEditRowContext} from './TableEditContext';

type TableEditRowScopeProps = {
    /** Stable row identity, such as a transactionID */
    rowKey: string;

    children: ReactNode;
};

/** Wraps one table row, giving its cells the row key their drafts use. */
function TableEditRowScope({rowKey, children}: TableEditRowScopeProps) {
    return <TableEditRowContext.Provider value={rowKey}>{children}</TableEditRowContext.Provider>;
}

export default TableEditRowScope;
