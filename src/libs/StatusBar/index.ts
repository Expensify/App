import type {StatusBarExtended} from './types';

import StatusBarRN from './types';

const StatusBar: StatusBarExtended = Object.assign(StatusBarRN, {
    // Only has custom web implementation
    getBackgroundColor: () => null,

    // Native apps draw edge-to-edge, so there is no status bar background to set; keep the wrapper API as a no-op
    setBackgroundColor: () => {},
});

export default StatusBar;
