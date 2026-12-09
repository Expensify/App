import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';

import type {FlashListRef} from '@shopify/flash-list';
import type {RefObject} from 'react';

import {useFocusEffect, useRoute} from '@react-navigation/native';
import {useCallback, useContext, useEffect, useRef} from 'react';

type ListPosition = {
    /** Scroll offset of the list */
    offset: number;

    /** How many rows the list had at that offset */
    rowCount: number;
};

type PendingPosition = ListPosition & {
    /** Where the list was when we started waiting, so a scroll by the user in the meantime can be detected */
    startOffset: number;
};

/** Whether the user moved the list since we started waiting for the dropped rows */
function hasScrolledSinceWaitStarted<TItem>(list: FlashListRef<TItem>, pendingPosition: PendingPosition) {
    return Math.abs(list.getAbsoluteLastScrollOffset() - pendingPosition.startOffset) > 1;
}

/**
 * Restores the Search list's vertical scroll position when the screen regains focus.
 *
 * The offset is saved per route in ScrollOffsetContext by the page wrappers; on focus we read it back
 * and apply it to the FlashList on the next frame, so a back-navigation lands at the prior position
 * instead of the top. Extracted from SearchList so ExpenseFlatSearchView can reuse it.
 *
 * A first-page refresh under the RHP shrinks the list and the clamped offset gets saved to the context,
 * so the position read from the list on blur is used first, and waits for the dropped rows if needed.
 */
function useScrollRestoration<TItem>(listRef: RefObject<FlashListRef<TItem> | null>, rowCount: number) {
    const route = useRoute();
    const {getScrollOffset} = useContext(ScrollOffsetContext);
    const rowCountRef = useRef(rowCount);
    const positionAtBlurRef = useRef<ListPosition | undefined>(undefined);
    // Set when we come back before the dropped rows are loaded again. Applied once they are.
    const pendingPositionRef = useRef<PendingPosition | undefined>(undefined);

    useFocusEffect(
        useCallback(() => {
            const positionAtBlur = positionAtBlurRef.current;
            positionAtBlurRef.current = undefined;
            const offset = positionAtBlur?.offset ?? getScrollOffset(route);
            requestAnimationFrame(() => {
                if (!offset || !listRef.current) {
                    return;
                }

                if (positionAtBlur && rowCountRef.current < positionAtBlur.rowCount) {
                    pendingPositionRef.current = {...positionAtBlur, startOffset: listRef.current.getAbsoluteLastScrollOffset()};
                    return;
                }

                listRef.current.scrollToOffset({offset, animated: false});
            });

            return () => {
                const list = listRef.current;
                const pendingPosition = pendingPositionRef.current;
                pendingPositionRef.current = undefined;
                if (!list) {
                    positionAtBlurRef.current = pendingPosition;
                    return;
                }

                // Still waiting for the dropped rows and the user hasn't scrolled, so keep the position we're waiting for
                if (pendingPosition && !hasScrolledSinceWaitStarted(list, pendingPosition)) {
                    positionAtBlurRef.current = pendingPosition;
                    return;
                }
                positionAtBlurRef.current = {offset: list.getAbsoluteLastScrollOffset(), rowCount: rowCountRef.current};
            };
        }, [getScrollOffset, route, listRef]),
    );

    useEffect(() => {
        rowCountRef.current = rowCount;
        const pendingPosition = pendingPositionRef.current;
        const list = listRef.current;
        if (!pendingPosition || !list || rowCount < pendingPosition.rowCount) {
            return;
        }
        pendingPositionRef.current = undefined;

        // The user scrolled while the rows were loading, so leave them where they are
        if (hasScrolledSinceWaitStarted(list, pendingPosition)) {
            return;
        }
        list.scrollToOffset({offset: pendingPosition.offset, animated: false});
    }, [rowCount, listRef]);
}

export default useScrollRestoration;
