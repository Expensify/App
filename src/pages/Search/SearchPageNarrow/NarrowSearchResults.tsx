/**
 * The results of one search on the narrow Search page. While one search replaces another, the page keeps two lists mounted,
 * so each list gets a scroll handler of its own and only the list the user is on moves the header or saves its position.
 * It renders inside `SearchResultsSwap`, which tells it when its results are the ones the user is on.
 */
import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import {SearchListScrollRegistrationContext} from '@components/Search/SearchListScrollLockContext';
import type {SearchListScroller} from '@components/Search/SearchListScrollLockContext';
import {useAreSearchResultsActive} from '@components/Search/SearchResultsSwap';

import useScrollEventEmitter from '@hooks/useScrollEventEmitter';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useStyleUtils from '@hooks/useStyleUtils';
import useWindowDimensions from '@hooks/useWindowDimensions';

import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SearchFullscreenNavigatorParamList} from '@libs/Navigation/types';
import {getCurrentSearchQueryJSON, getQueryJSONWithoutTripGroupBy} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import type SCREENS from '@src/SCREENS';

import type {ReactNode} from 'react';
import type {ScrollHandlerProcessed, SharedValue} from 'react-native-reanimated';

import {useRoute} from '@react-navigation/native';
import React, {useContext, useEffect, useRef} from 'react';
import {clamp, useAnimatedScrollHandler, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

const TOO_CLOSE_TO_BOTTOM_DISTANCE = 10;
const ANIMATION_DURATION_IN_MS = 300;

type NarrowSearchResultsProps = {
    /** Hash of the search the results belong to */
    hash: number;

    /** Top offset of the narrow Search header, which scrolling the results moves off screen */
    topBarOffset: SharedValue<number>;

    /** Offset at which the header is fully off screen */
    minTopBarOffset: number;

    /** Called with the offset of each scroll. Only set where the header scrolls away with the list area. */
    onListScroll?: (scrollOffset: number) => void;

    /** Renders the results with the scroll handler their scroll view has to use */
    children: (scrollHandler: ScrollHandlerProcessed) => ReactNode;
};

function NarrowSearchResults({hash, topBarOffset, minTopBarOffset, onListScroll, children}: NarrowSearchResultsProps) {
    const {searchHeaderDefaultOffset} = useStyleUtils();
    const {windowHeight} = useWindowDimensions();
    const route = useRoute<PlatformStackRouteProp<SearchFullscreenNavigatorParamList, typeof SCREENS.SEARCH.ROOT>>();
    const areResultsActive = useAreSearchResultsActive();
    const {saveScrollOffset} = useContext(ScrollOffsetContext);
    const shouldReturnTripRooms = useShouldReturnTripRooms(CONST.SEARCH.DATA_TYPES.TRIP);
    // Hides the educational tooltip while the user scrolls and shows it again once scrolling stops.
    const triggerScrollEvent = useScrollEventEmitter();
    const previousOffset = useSharedValue(0);

    const registerScrollerWithPage = useContext(SearchListScrollRegistrationContext);
    const scrollerRef = useRef<SearchListScroller>(undefined);
    const registerScroller = (scroller: SearchListScroller) => {
        scrollerRef.current = scroller;
        const unregisterFromPage = registerScrollerWithPage(scroller);
        return () => {
            unregisterFromPage();
            if (scrollerRef.current !== scroller) {
                return;
            }
            scrollerRef.current = undefined;
        };
    };

    // Results that open for the first time are at their top already, but the ones a quick return takes back are still scrolled.
    useEffect(() => {
        if (!areResultsActive) {
            return;
        }
        scrollerRef.current?.scrollTo(0);
    }, [areResultsActive]);

    // A search opens at its top without a scroll event, so the header has to be brought back here.
    useEffect(() => {
        if (!areResultsActive) {
            return;
        }
        topBarOffset.set(withTiming(searchHeaderDefaultOffset, {duration: ANIMATION_DURATION_IN_MS}));
    }, [areResultsActive, topBarOffset, searchHeaderDefaultOffset]);

    // Scroll events reach JS late, so the current search is read from navigation to skip positions of a search the user already left.
    const saveResultsScrollOffset = (scrollOffset: number) => {
        const currentQueryJSON = getCurrentSearchQueryJSON();
        const currentResultsQueryJSON = getQueryJSONWithoutTripGroupBy(currentQueryJSON, shouldReturnTripRooms && currentQueryJSON?.type === CONST.SEARCH.DATA_TYPES.TRIP);
        if (currentResultsQueryJSON?.hash !== hash) {
            return;
        }
        saveScrollOffset(route, scrollOffset);
    };

    const scrollHandler = useAnimatedScrollHandler(
        {
            onScroll: (event) => {
                scheduleOnRN(triggerScrollEvent);
                const {contentOffset, layoutMeasurement, contentSize} = event;
                const currentOffset = contentOffset.y;
                const distanceScrolled = currentOffset - previousOffset.get();
                // The user can return to the previous results while they still scroll, so their offset is tracked as well.
                previousOffset.set(currentOffset);
                if (!areResultsActive) {
                    return;
                }
                if (onListScroll) {
                    scheduleOnRN(onListScroll, currentOffset);
                }
                if (windowHeight > contentSize.height) {
                    topBarOffset.set(searchHeaderDefaultOffset);
                    return;
                }

                scheduleOnRN(saveResultsScrollOffset, currentOffset);

                if (distanceScrolled > 0 && currentOffset > 0) {
                    topBarOffset.set(clamp(topBarOffset.get() - distanceScrolled, minTopBarOffset, searchHeaderDefaultOffset));
                } else if (distanceScrolled < 0 && currentOffset + layoutMeasurement.height < contentSize.height - TOO_CLOSE_TO_BOTTOM_DISTANCE) {
                    topBarOffset.set(withTiming(searchHeaderDefaultOffset, {duration: ANIMATION_DURATION_IN_MS}));
                }
            },
        },
        [areResultsActive, minTopBarOffset, onListScroll, saveResultsScrollOffset, searchHeaderDefaultOffset, triggerScrollEvent, windowHeight],
    );

    return <SearchListScrollRegistrationContext value={registerScroller}>{children(scrollHandler)}</SearchListScrollRegistrationContext>;
}

export default NarrowSearchResults;
