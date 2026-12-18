/**
 * Holds the `PortalHost` for the hover menus of a chat list. Render it inside the list's scroll content, after the rows:
 * the menu then scrolls with the rows, the wheel over the menu scrolls the list, and the menu paints above the rows.
 */
import {
    MiniReportActionContextMenuHostActionsContext,
    MiniReportActionContextMenuHostStateContext,
} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';

import type {ComponentRef} from 'react';

import {PortalHost} from '@gorhom/portal';
import React, {useContext} from 'react';
import {View} from 'react-native';

function MiniReportActionContextMenuHostTarget() {
    const host = useContext(MiniReportActionContextMenuHostStateContext);
    const setHostElement = useContext(MiniReportActionContextMenuHostActionsContext);
    if (!host) {
        return null;
    }

    const attachHostElement = (node: ComponentRef<typeof View> | null) => {
        setHostElement(node instanceof HTMLElement ? node : null);
    };

    return (
        <View ref={attachHostElement}>
            <PortalHost name={host.hostName} />
        </View>
    );
}

export default MiniReportActionContextMenuHostTarget;
