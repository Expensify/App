/** Shows the Rejected and Held suggested searches only while the user has an expense that matches them. */
import {useState} from 'react';

import useHasHeldExpense from './useHasHeldExpense';
import useHasRejectedExpense from './useHasRejectedExpense';
import {useAppLoadSkeletonVisibility} from './useInFlightRequests';

type RejectedAndHeldSearchVisibility = {
    shouldShowRejectedSuggestion: boolean;
    shouldShowHeldSuggestion: boolean;
};

function useRejectedAndHeldSearchVisibility(isScreenFocused = true): RejectedAndHeldSearchVisibility {
    const isInitialLoad = useAppLoadSkeletonVisibility();
    const shouldWatch = isScreenFocused && !isInitialLoad;
    const hasRejectedExpense = useHasRejectedExpense(shouldWatch);
    const hasHeldExpense = useHasHeldExpense(shouldWatch);

    // The checks return false while they don't watch, so keep the last result to avoid hiding the searches off screen.
    const [frozen, setFrozen] = useState<RejectedAndHeldSearchVisibility | null>(null);

    if (!shouldWatch) {
        return frozen ?? {shouldShowRejectedSuggestion: false, shouldShowHeldSuggestion: false};
    }

    if (frozen?.shouldShowRejectedSuggestion !== hasRejectedExpense || frozen?.shouldShowHeldSuggestion !== hasHeldExpense) {
        setFrozen({shouldShowRejectedSuggestion: hasRejectedExpense, shouldShowHeldSuggestion: hasHeldExpense});
    }

    return {shouldShowRejectedSuggestion: hasRejectedExpense, shouldShowHeldSuggestion: hasHeldExpense};
}

export default useRejectedAndHeldSearchVisibility;
