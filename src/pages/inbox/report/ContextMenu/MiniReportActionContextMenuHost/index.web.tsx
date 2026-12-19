/**
 * Lets each row of a chat list render its hover menu through `@gorhom/portal` into `MiniReportActionContextMenuHostTarget`,
 * so rows never have to paint outside their own box or stack above the rows next to them to show the menu.
 */
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {useId, useState} from 'react';

import {MiniReportActionContextMenuHostActionsContext, MiniReportActionContextMenuHostStateContext} from './MiniReportActionContextMenuHostContext';

function MiniReportActionContextMenuHost({children}: ChildrenProps) {
    const hostName = useId();
    const [hostElement, setHostElement] = useState<HTMLElement | null>(null);

    return (
        <MiniReportActionContextMenuHostStateContext.Provider value={{hostName, hostElement}}>
            <MiniReportActionContextMenuHostActionsContext.Provider value={setHostElement}>{children}</MiniReportActionContextMenuHostActionsContext.Provider>
        </MiniReportActionContextMenuHostStateContext.Provider>
    );
}

export default MiniReportActionContextMenuHost;
