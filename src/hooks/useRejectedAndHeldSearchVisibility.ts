/** Keeps expense recovery searches visible after they first become relevant to the user. */
import {setHasSeenHeldSuggestedSearch, setHasSeenRejectedSuggestedSearch} from '@libs/actions/Search';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect} from 'react';

import useHasHeldExpense from './useHasHeldExpense';
import useHasRejectedExpense from './useHasRejectedExpense';
import {useAppLoadSkeletonVisibility} from './useInFlightRequests';
import useOnyx from './useOnyx';

function useRejectedAndHeldSearchVisibility(isScreenFocused = true) {
    const isInitialLoad = useAppLoadSkeletonVisibility();
    const [hasSeenRejected = false] = useOnyx(ONYXKEYS.NVP_HAS_SEEN_REJECTED_SUGGESTED_SEARCH);
    const [hasSeenHeld = false] = useOnyx(ONYXKEYS.NVP_HAS_SEEN_HELD_SUGGESTED_SEARCH);
    const shouldCheckRejected = isScreenFocused && !isInitialLoad && !hasSeenRejected;
    const shouldCheckHeld = isScreenFocused && !isInitialLoad && !hasSeenHeld;
    const hasRejectedExpense = useHasRejectedExpense(shouldCheckRejected);
    const hasHeldExpense = useHasHeldExpense(shouldCheckHeld);

    useEffect(() => {
        if (!shouldCheckRejected || !hasRejectedExpense) {
            return;
        }
        setHasSeenRejectedSuggestedSearch();
    }, [hasRejectedExpense, shouldCheckRejected]);

    useEffect(() => {
        if (!shouldCheckHeld || !hasHeldExpense) {
            return;
        }
        setHasSeenHeldSuggestedSearch();
    }, [hasHeldExpense, shouldCheckHeld]);

    return {shouldShowRejectedSuggestion: hasRejectedExpense || hasSeenRejected, shouldShowHeldSuggestion: hasHeldExpense || hasSeenHeld};
}

export default useRejectedAndHeldSearchVisibility;
