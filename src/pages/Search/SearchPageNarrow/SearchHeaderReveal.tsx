/**
 * Keeps the narrow Search header in step with the results on screen while one search replaces another. It renders inside
 * `SearchResultsSwap`, so it mounts with each search and sees when the previous results stop covering the new ones.
 */
import {useIsCoveredByPreviousSearchResults, useSearchResultsScrollState} from '@components/Search/SearchResultsSwap';

import useStyleUtils from '@hooks/useStyleUtils';

import type {SharedValue} from 'react-native-reanimated';

import {useEffect} from 'react';
import {withTiming} from 'react-native-reanimated';

type SearchHeaderRevealProps = {
    /** Top offset of the narrow Search header, which the list scroll handler moves off screen */
    topBarOffset: SharedValue<number>;

    /** Last offset the list scroll handler saw, which it compares the next one with to tell the scroll direction */
    scrollOffset: SharedValue<number>;

    /** Set while the previous results cover these ones, so the list scroll handler ignores the previous list */
    isPreviousListShown: SharedValue<boolean>;

    /** Duration of the animation that brings the header back */
    animationDuration: number;
};

function SearchHeaderReveal({topBarOffset, scrollOffset, isPreviousListShown, animationDuration}: SearchHeaderRevealProps) {
    const StyleUtils = useStyleUtils();
    const isCoveredByPreviousResults = useIsCoveredByPreviousSearchResults();
    const {isActive, scrollResetKey} = useSearchResultsScrollState();
    const activeScrollResetKey = isActive ? scrollResetKey : undefined;

    // The previous list keeps sending scroll events from a fling while it covers these results, and these results open
    // at their top without a scroll event, so the header comes back only once they are on screen.
    useEffect(() => {
        if (isCoveredByPreviousResults) {
            isPreviousListShown.set(true);
            return () => isPreviousListShown.set(false);
        }
        if (scrollResetKey !== undefined && activeScrollResetKey === undefined) {
            return;
        }
        scrollOffset.set(0);
        topBarOffset.set(withTiming(StyleUtils.searchHeaderDefaultOffset, {duration: animationDuration}));
    }, [isCoveredByPreviousResults, activeScrollResetKey, scrollResetKey, isPreviousListShown, scrollOffset, topBarOffset, StyleUtils.searchHeaderDefaultOffset, animationDuration]);

    return null;
}

export default SearchHeaderReveal;
