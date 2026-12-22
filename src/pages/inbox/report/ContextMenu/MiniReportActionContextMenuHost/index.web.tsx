/**
 * Lets each row of a chat list render its hover menu through `@gorhom/portal` into `MiniReportActionContextMenuHostTarget`,
 * so rows never have to paint outside their own box or stack above the rows next to them to show the menu.
 */
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {useState} from 'react';

import type {MiniReportActionContextMenuHostState} from './MiniReportActionContextMenuHostContext';

import {MiniReportActionContextMenuHostActionsContext, MiniReportActionContextMenuHostStateContext} from './MiniReportActionContextMenuHostContext';

function MiniReportActionContextMenuHost({children}: ChildrenProps) {
    const [host, setHost] = useState<MiniReportActionContextMenuHostState | null>(null);

    return (
        <MiniReportActionContextMenuHostStateContext.Provider value={host}>
            <MiniReportActionContextMenuHostActionsContext.Provider value={setHost}>{children}</MiniReportActionContextMenuHostActionsContext.Provider>
        </MiniReportActionContextMenuHostStateContext.Provider>
    );
}

export default MiniReportActionContextMenuHost;
