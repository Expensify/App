/** The `PortalHost` of a chat list's hover menus. It hands its element and its `usePortal` methods to the rows. */
import type {MiniReportActionContextMenuHostState} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';

import type {ComponentRef} from 'react';

import {PortalHost, usePortal} from '@gorhom/portal';
import React from 'react';
import {View} from 'react-native';

const HOST_NAME = 'mini-report-action-context-menu';

type MiniReportActionContextMenuPortalHostProps = {
    /** Called with the host once its element mounts, and with null when it unmounts */
    onHostChange: (host: MiniReportActionContextMenuHostState | null) => void;
};

function MiniReportActionContextMenuPortalHost({onHostChange}: MiniReportActionContextMenuPortalHostProps) {
    const {addPortal, removePortal} = usePortal(HOST_NAME);
    const attachHostElement = (node: ComponentRef<typeof View> | null) => {
        onHostChange(node instanceof HTMLElement ? {hostElement: node, portal: {addPortal, removePortal}} : null);
    };

    return (
        <View ref={attachHostElement}>
            <PortalHost name={HOST_NAME} />
        </View>
    );
}

export default MiniReportActionContextMenuPortalHost;
