import type {LayoutPortalTarget} from '@components/LayoutPortal';

import {createContext} from 'react';

type MiniReportActionContextMenuHostState = {
    /** The element that holds the `PortalHost`, which the menu measures its row against */
    hostElement: HTMLElement;

    /** Renders the menu into the `PortalHost` */
    portal: LayoutPortalTarget;
};

/** Lets chat rows find the `PortalHost` they render their hover menu into. Without a host, rows render the menu inline. */
const MiniReportActionContextMenuHostStateContext = createContext<MiniReportActionContextMenuHostState | null>(null);

/** Called by `MiniReportActionContextMenuHostTarget` when its host mounts or unmounts. Null outside a chat list that has a host. */
const MiniReportActionContextMenuHostActionsContext = createContext<((host: MiniReportActionContextMenuHostState | null) => void) | null>(null);

export type {MiniReportActionContextMenuHostState};
export {MiniReportActionContextMenuHostStateContext, MiniReportActionContextMenuHostActionsContext};
