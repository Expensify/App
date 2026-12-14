import {useEffect, useId, useRef, useState} from 'react';

import postToFrame from './postToFrame';

/**
 * Loads the statement page into the iframe named `iframeName`, with the auth token in the body of a POST request, because telemetry,
 * session replays and request logs record the iframe URL. `isLoading` stays true until the requested page finishes loading.
 */
function useStatementPageRequest(statementPageURL: string, authToken: string | undefined) {
    const [isLoading, setIsLoading] = useState(true);

    // Frame names that start with an underscore are reserved, so the prefix keeps the generated ID from being one.
    const iframeName = `walletStatement${useId()}`;
    const hasRequestedStatementPageRef = useRef(false);

    useEffect(() => {
        if (!authToken) {
            return;
        }
        hasRequestedStatementPageRef.current = true;
        postToFrame(statementPageURL, iframeName, {authToken});
    }, [statementPageURL, iframeName, authToken]);

    const handleFrameLoad = () => {
        // Inserting the iframe loads its blank initial document, which fires this event before the statement page is requested.
        if (!hasRequestedStatementPageRef.current) {
            return;
        }
        setIsLoading(false);
    };

    return {iframeName, isLoading, handleFrameLoad};
}

export default useStatementPageRequest;
