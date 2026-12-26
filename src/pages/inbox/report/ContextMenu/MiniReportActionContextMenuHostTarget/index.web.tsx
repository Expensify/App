/**
 * Holds the `PortalHost` for the hover menus of a chat list. Render it inside the list's scroll content, after the rows:
 * the menu then scrolls with the rows, the wheel over the menu scrolls the list, and the menu paints above the rows.
 */
import {MiniReportActionContextMenuHostActionsContext} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';

import {PortalProvider} from '@gorhom/portal';
import React, {useContext} from 'react';

import MiniReportActionContextMenuPortalHost from './MiniReportActionContextMenuPortalHost.web';

function MiniReportActionContextMenuHostTarget() {
    const setHost = useContext(MiniReportActionContextMenuHostActionsContext);
    if (!setHost) {
        return null;
    }

    // Each menu update changes the provider's state, and React then searches everything under the provider for components that read
    // it. A provider of its own around the host alone keeps that search away from the rows and the rest of the app.
    return (
        <PortalProvider shouldAddRootHost={false}>
            <MiniReportActionContextMenuPortalHost onHostChange={setHost} />
        </PortalProvider>
    );
}

export default MiniReportActionContextMenuHostTarget;
