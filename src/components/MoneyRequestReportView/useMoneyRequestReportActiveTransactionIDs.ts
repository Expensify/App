import {CAROUSEL_SOURCE, clearActiveTransactionIDsForSource, getActiveTransactionIDs, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import {navigationRef} from '@libs/Navigation/Navigation';

import SCREENS from '@src/SCREENS';

import {findFocusedRoute, useFocusEffect} from '@react-navigation/native';
import {useEffect, useRef} from 'react';

type DisplacedCarousel = {
    /** The carousel that was active before a row press replaced it */
    carousel: ReturnType<typeof getActiveTransactionIDs>;

    /** The list the row press put in its place, to tell whether anything has replaced that list since */
    rowTransactionIDs: string[];
};

/**
 * When this report is open in the super-wide RHP, seeds the transaction-thread carousel with the
 * transaction IDs in the order the user sees them, and clears them again on unmount.
 *
 * Returns the function a row press calls before it opens an expense, so the report gets back the carousel it had
 * once the user closes that expense.
 */
function useMoneyRequestReportActiveTransactionIDs(visualOrderTransactionIDs: string[], reportID: string | undefined) {
    const visualOrderTransactionIDsKey = visualOrderTransactionIDs.join(',');

    const carouselSource = CAROUSEL_SOURCE.report(reportID);
    const hasSeededCarouselRef = useRef(false);
    const displacedCarouselRef = useRef<DisplacedCarousel | null>(null);

    useEffect(() => {
        const focusedRoute = findFocusedRoute(navigationRef.getRootState());
        if (focusedRoute?.name !== SCREENS.RIGHT_MODAL.SEARCH_REPORT) {
            return;
        }

        const {ids: activeIDs, descriptors: activeDescriptors, source: activeSource} = getActiveTransactionIDs();
        if (activeDescriptors) {
            return;
        }

        if (visualOrderTransactionIDs.length === 0 || (visualOrderTransactionIDs.length < 2 && activeSource !== carouselSource)) {
            return;
        }

        // A report preview press seeds these arrows in the carousel's order, which can differ from this list's order.
        // Keep that seed while it still covers exactly these rows, and re-seed only when the rows themselves change.
        // A carousel this list already owns is exempt: sorting a column moves the rows the arrows walk without
        // changing which rows they are, and freezing the seed at the order it was first written in would leave
        // "next" jumping to a row that is no longer below the current one on screen.
        if (activeSource !== carouselSource && activeIDs && activeIDs.length === visualOrderTransactionIDs.length) {
            const activeIDSet = new Set(activeIDs);
            if (visualOrderTransactionIDs.every((transactionID) => activeIDSet.has(transactionID))) {
                return;
            }
        }

        setActiveTransactionIDs(visualOrderTransactionIDs, {source: carouselSource});
        hasSeededCarouselRef.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps -- visualOrderTransactionIDsKey is an order-sensitive proxy for the array
    }, [visualOrderTransactionIDsKey, carouselSource]);

    useEffect(() => {
        return () => {
            if (!hasSeededCarouselRef.current) {
                return;
            }
            hasSeededCarouselRef.current = false;
            clearActiveTransactionIDsForSource(carouselSource);
        };
    }, [carouselSource]);

    // A report opened from a list of expenses, like Home's "Recently added", pages through that list. A row press gives
    // the expense it opens a carousel of only this report's rows, so the list is handed back once the user is back on
    // the report. Otherwise the report loses its arrows. This runs on focus rather than on a focus state, which would
    // render the whole table again each time an expense opens or closes over it.
    useFocusEffect(() => {
        const displaced = displacedCarouselRef.current;
        if (!displaced) {
            return;
        }
        displacedCarouselRef.current = null;

        // Another screen has seeded the carousel since the row press, so the carousel belongs to that screen now
        if (getActiveTransactionIDs().ids !== displaced.rowTransactionIDs) {
            return;
        }
        const {ids, source, snapshotHash, descriptors} = displaced.carousel;
        if (!ids) {
            return;
        }
        setActiveTransactionIDs(ids, {source: source ?? undefined, snapshotHash: snapshotHash ?? undefined, descriptors: descriptors ?? undefined});
    });

    const rememberCarouselBeforeRowPress = (rowTransactionIDs: string[]) => {
        const displaced = displacedCarouselRef.current;

        // A second press before the expense opens, like a double click, finds the first press's list active. That list
        // isn't the one to hand back, so keep the carousel the first press replaced.
        if (displaced && getActiveTransactionIDs().ids === displaced.rowTransactionIDs) {
            displacedCarouselRef.current = {...displaced, rowTransactionIDs};
            return;
        }
        displacedCarouselRef.current = {carousel: getActiveTransactionIDs(), rowTransactionIDs};
    };

    return rememberCarouselBeforeRowPress;
}

export default useMoneyRequestReportActiveTransactionIDs;
