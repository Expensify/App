/**
 * Brings the narrow Search header back once the results it renders with are the ones on screen. It renders inside
 * `SearchResultsSwap`, so it mounts with each search and sees when the previous results stop covering the new ones.
 */
import {useIsCoveredByPreviousSearchResults} from '@components/Search/SearchResultsSwap';

import useStyleUtils from '@hooks/useStyleUtils';

import type {SharedValue} from 'react-native-reanimated';

import {useEffect} from 'react';
import {withTiming} from 'react-native-reanimated';

type SearchHeaderRevealProps = {
    /** Top offset of the narrow Search header, which the list scroll handler moves off screen */
    topBarOffset: SharedValue<number>;

    /** Duration of the animation that brings the header back */
    animationDuration: number;
};

function SearchHeaderReveal({topBarOffset, animationDuration}: SearchHeaderRevealProps) {
    const StyleUtils = useStyleUtils();
    const isCoveredByPreviousResults = useIsCoveredByPreviousSearchResults();

    // The previous list keeps sending scroll events while it covers these results, which would hide the header again,
    // and these results open at their top without a scroll event.
    useEffect(() => {
        if (isCoveredByPreviousResults) {
            return;
        }
        topBarOffset.set(withTiming(StyleUtils.searchHeaderDefaultOffset, {duration: animationDuration}));
    }, [isCoveredByPreviousResults, topBarOffset, StyleUtils.searchHeaderDefaultOffset, animationDuration]);

    return null;
}

export default SearchHeaderReveal;
