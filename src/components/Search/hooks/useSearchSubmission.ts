/** Invalidates asynchronous completion effects when an editor, submission or view supersedes them. */
import {useLayoutEffect, useRef} from 'react';

function useSearchSubmission(viewKey: string | undefined) {
    const version = useRef(0);

    function invalidateSubmission() {
        version.current++;
    }

    useLayoutEffect(() => {
        invalidateSubmission();
        return invalidateSubmission;
    }, [viewKey]);

    function startSubmission() {
        const submittedVersion = ++version.current;
        return () => version.current === submittedVersion;
    }

    return {startSubmission, invalidateSubmission};
}

export default useSearchSubmission;
