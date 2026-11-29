/**
 * Whether this caller has seen a read in flight for the given key, so a failure it reports is one it waited on, not one left from earlier in the
 * session that its own read is about to replace.
 */
import {useState} from 'react';

function useHasSeenReadInFlight(readKey: string | undefined, isLoading: boolean): boolean {
    const [seenReadKey, setSeenReadKey] = useState<string>();

    // Stored while rendering, as React's "adjusting some state when a prop changes" does, so no render reads a stale failure as this caller's own
    if (readKey && isLoading && seenReadKey !== readKey) {
        setSeenReadKey(readKey);
    }
    return !!readKey && (isLoading || seenReadKey === readKey);
}

export default useHasSeenReadInFlight;
