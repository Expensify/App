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

type ScrollRestorationOptions = {
    /** Whether more rows can still come in, as a page is loading or the server has more. While false, a shorter list is all there is. */
    canLoadMoreRows?: boolean;

    /** Whether a row's cell is being edited inline, which a delayed jump would move out of view */
    isEditingCell?: boolean;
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
function useScrollRestoration<TItem>(listRef: RefObject<FlashListRef<TItem> | null>, rowCount: number, {canLoadMoreRows = true, isEditingCell = false}: ScrollRestorationOptions = {}) {
    const route = useRoute();
    const {getScrollOffset} = useContext(ScrollOffsetContext);
    const rowCountRef = useRef(rowCount);
    const canLoadMoreRowsRef = useRef(canLoadMoreRows);
    const positionAtBlurRef = useRef<ListPosition | undefined>(undefined);
    // Set when we come back before the dropped rows are loaded again. Applied once they are.
    const pendingPositionRef = useRef<PendingPosition | undefined>(undefined);
    const isFocusedRef = useRef(false);
    // Set when a refresh drops rows while the screen is under the RHP, so the list can be put back once they are loaded again
    const hasDroppedRowsWhileBlurredRef = useRef(false);

    useFocusEffect(
        useCallback(() => {
            isFocusedRef.current = true;
            hasDroppedRowsWhileBlurredRef.current = false;
            const positionAtBlur = positionAtBlurRef.current;
            positionAtBlurRef.current = undefined;
            const offset = positionAtBlur?.offset ?? getScrollOffset(route);
            requestAnimationFrame(() => {
                if (!offset || !listRef.current) {
                    return;
                }

                if (positionAtBlur && rowCountRef.current < positionAtBlur.rowCount && canLoadMoreRowsRef.current) {
                    pendingPositionRef.current = {...positionAtBlur, startOffset: listRef.current.getAbsoluteLastScrollOffset()};
                    return;
                }

                listRef.current.scrollToOffset({offset, animated: false});
            });

            return () => {
                isFocusedRef.current = false;
                const list = listRef.current;
                const pendingPosition = pendingPositionRef.current;
                pendingPositionRef.current = undefined;
                if (!list) {
                    positionAtBlurRef.current = pendingPosition;
                    hasDroppedRowsWhileBlurredRef.current = !!pendingPosition && rowCountRef.current < pendingPosition.rowCount;
                    return;
                }

                // Still waiting for the dropped rows and the user hasn't scrolled, so keep the position we're waiting for
                if (pendingPosition && !hasScrolledSinceWaitStarted(list, pendingPosition)) {
                    positionAtBlurRef.current = pendingPosition;
                    hasDroppedRowsWhileBlurredRef.current = rowCountRef.current < pendingPosition.rowCount;
                    return;
                }
                positionAtBlurRef.current = {offset: list.getAbsoluteLastScrollOffset(), rowCount: rowCountRef.current};
            };
        }, [getScrollOffset, route, listRef]),
    );

    useEffect(() => {
        rowCountRef.current = rowCount;
        canLoadMoreRowsRef.current = canLoadMoreRows;
        const pendingPosition = pendingPositionRef.current;
        const list = listRef.current;

        // The list stays visible under the RHP on wide screens, so once the dropped rows are back, put it where the user left it
        const positionAtBlur = positionAtBlurRef.current;
        if (!isFocusedRef.current && positionAtBlur) {
            if (rowCount < positionAtBlur.rowCount && canLoadMoreRows) {
                hasDroppedRowsWhileBlurredRef.current = true;
                return;
            }
            if (hasDroppedRowsWhileBlurredRef.current && list) {
                hasDroppedRowsWhileBlurredRef.current = false;
                list.scrollToOffset({offset: positionAtBlur.offset, animated: false});
            }
            return;
        }

        if (!pendingPosition || !list) {
            return;
        }

        // The user started editing a cell while the rows were loading, so stop waiting rather than move the cell they are typing in
        if (isEditingCell) {
            pendingPositionRef.current = undefined;
            return;
        }

        // Rows can be deleted or stop matching during the refresh, so once no more can come in, restore with what is loaded
        if (rowCount < pendingPosition.rowCount && canLoadMoreRows) {
            return;
        }
        pendingPositionRef.current = undefined;

        // The user scrolled while the rows were loading, so leave them where they are
        if (hasScrolledSinceWaitStarted(list, pendingPosition)) {
            return;
        }
        list.scrollToOffset({offset: pendingPosition.offset, animated: false});
    }, [rowCount, canLoadMoreRows, isEditingCell, listRef]);
}

export default useScrollRestoration;
