/**
 * Renders nothing. Moves the page to the shared host once the session has loaded.
 * Its own component, so its Onyx read exists only while a move is pending.
 */
import {useEffect, useRef} from 'react';

import useOnyx from './hooks/useOnyx';
import Log from './libs/Log';
import {redirectToSharedProductHost} from './libs/SharedProductHostRedirect';
import ONYXKEYS from './ONYXKEYS';

type SharedProductHostRedirectHandlerProps = {
    /** Called when the page stays on this host, so startup can continue */
    onStay: () => void;
};

function SharedProductHostRedirectHandler({onStay}: SharedProductHostRedirectHandlerProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const hasStarted = useRef(false);

    useEffect(() => {
        // The session has a default value, so it's undefined only until Onyx loads it
        if (hasStarted.current || session === undefined) {
            return;
        }

        // A later session change doesn't restart the move, because the move watches the live session itself until it navigates
        hasStarted.current = true;
        redirectToSharedProductHost(session)
            .then((isLeaving) => {
                if (isLeaving) {
                    return;
                }
                onStay();
            })
            .catch((error: unknown) => {
                Log.warn('[SharedProductHostRedirectHandler] Moving to the shared host failed', {error: String(error)});
                onStay();
            });
    }, [session, onStay]);

    return null;
}

export default SharedProductHostRedirectHandler;
