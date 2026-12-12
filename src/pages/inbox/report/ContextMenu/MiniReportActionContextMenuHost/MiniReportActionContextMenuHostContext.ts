/** Holds the overlay element that chat rows portal their hover menu into. Without a host, rows render the menu inline. */
import {createContext} from 'react';

const MiniReportActionContextMenuHostContext = createContext<HTMLElement | null>(null);

export default MiniReportActionContextMenuHostContext;
