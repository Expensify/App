import {createContext} from 'react';

type MiniReportActionContextMenuHostState = {
    /** The name of the list's `PortalHost` */
    hostName: string;

    /** The element that holds the `PortalHost`, which the menu measures its row against */
    hostElement: HTMLElement | null;
};

/** Lets chat rows find the `PortalHost` they render their hover menu into. Without a host, rows render the menu inline. */
const MiniReportActionContextMenuHostStateContext = createContext<MiniReportActionContextMenuHostState | null>(null);

/** Called by `MiniReportActionContextMenuHostTarget` when its element mounts or unmounts */
const MiniReportActionContextMenuHostActionsContext = createContext<(element: HTMLElement | null) => void>(() => {});

export {MiniReportActionContextMenuHostStateContext, MiniReportActionContextMenuHostActionsContext};
