/**
 * Records when React committed the confirmation page's first render, for the ManualConfirmationMount phase split.
 * Layout effects run child-first and siblings in order, so this component must be the last child of the page body:
 * then its layout effect runs after those of the body's other children, and their work counts as render time.
 * The layout effects of the body's parents (the page wrappers and ScreenWrapper) run after it and count as after commit.
 */
import type {RefObject} from 'react';

import {useLayoutEffect} from 'react';

type ConfirmationCommitMarkerProps = {
    /** Receives the `performance.now()` time of the first commit; TelemetrySpanManager reads it when the mount span ends */
    committedAtRef: RefObject<number | undefined>;
};

function ConfirmationCommitMarker({committedAtRef}: ConfirmationCommitMarkerProps) {
    useLayoutEffect(() => {
        // eslint-disable-next-line no-param-reassign -- the ref is owned by the page and shared with TelemetrySpanManager, which reads it in its mount effect
        committedAtRef.current = performance.now();
        // The page passes the same ref on every render, so this runs once, for the first commit: the only one in the mount span.
    }, [committedAtRef]);

    return null;
}

export default ConfirmationCommitMarker;
