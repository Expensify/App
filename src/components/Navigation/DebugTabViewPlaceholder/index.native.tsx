import type {ReactNode} from 'react';

import type DebugTabViewPlaceholderProps from './types';

/** On native the tab root screens fill the tab scene, which already ends above the debug banner. */
function DebugTabViewPlaceholder(props: DebugTabViewPlaceholderProps): ReactNode;
function DebugTabViewPlaceholder() {
    return null;
}

export default DebugTabViewPlaceholder;
