import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import {useSearchResultsScrollState} from '@components/Search/SearchResultsSwap';

import type {SearchFullscreenNavigatorParamList} from '@libs/Navigation/types';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import type SCREENS from '@src/SCREENS';

import type {RouteProp} from '@react-navigation/native';
import type {FlashListRef} from '@shopify/flash-list';
import type {RefObject} from 'react';

import {useFocusEffect, useRoute} from '@react-navigation/native';
import {useCallback, useContext, useRef} from 'react';

/**
 * Restores the Search list's vertical scroll position when the screen regains focus.
 *
 * The offset is saved per route in ScrollOffsetContext by the page wrappers; on focus we read it back
 * and apply it to the FlashList on the next frame, so a back-navigation lands at the prior position
 * instead of the top. Extracted from SearchList so ExpenseFlatSearchView can reuse it.
 */
function useScrollRestoration<TItem>(listRef: RefObject<Pick<FlashListRef<TItem>, 'scrollToOffset'> | null>) {
    const route = useRoute<RouteProp<SearchFullscreenNavigatorParamList, typeof SCREENS.SEARCH.ROOT>>();
    const {getScrollOffset, saveScrollOffset} = useContext(ScrollOffsetContext);
    const {isActive, hash, scrollResetKey} = useSearchResultsScrollState();
    const lastScrollResetKey = useRef<number | undefined>(undefined);

    useFocusEffect(
        useCallback(() => {
            // Held results still receive navigation context updates for the destination query.
            if (!isActive || (hash !== undefined && route.params.scrollResetKey !== undefined && hash !== buildSearchQueryJSON(route.params.q)?.hash)) {
                return;
            }
            if (scrollResetKey !== undefined && lastScrollResetKey.current !== scrollResetKey && listRef.current) {
                listRef.current.scrollToOffset({offset: 0, animated: false});
                saveScrollOffset(route, 0);
                lastScrollResetKey.current = scrollResetKey;
                return;
            }
            const offset = getScrollOffset(route);
            const frame = requestAnimationFrame(() => {
                if (!offset || !listRef.current) {
                    return;
                }

                listRef.current.scrollToOffset({offset, animated: false});
            });
            return () => cancelAnimationFrame(frame);
        }, [getScrollOffset, saveScrollOffset, route, listRef, isActive, hash, scrollResetKey]),
    );
}

export default useScrollRestoration;
