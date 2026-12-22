import {useSearchRowSelectionActions} from '@components/Search/SearchContext';
import type {SearchListItem, TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import {turnOnMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import navigationRef from '@libs/Navigation/navigationRef';

import CONST from '@src/CONST';

import {useRoute} from '@react-navigation/native';

type UseRowLongPressMenuParams = {
    /** Whether long press should be suppressed entirely. */
    shouldPreventLongPressRow?: boolean;

    /** Narrow-layout flag. Long press is a narrow-only affordance. Uses isSmallScreenWidth (not
     *  shouldUseNarrowLayout) to dodge the issue #48675 race, so the caller passes it through. */
    isSmallScreenWidth: boolean;

    /** Whether mobile selection mode is already on, so a long press only toggles the row. */
    isMobileSelectionModeEnabled: boolean;
};

type UseRowLongPressMenuResult = {
    /** The long-press handler to hand to each row. */
    onLongPressRow: (item: SearchListItem, itemTransactions?: TransactionListItemType[]) => void;
};

/**
 * Owns the row long-press affordance: a long press selects the pressed row, and turns on mobile selection mode first when it is off.
 * Extracted from SearchList so ExpenseFlatSearchView can reuse it. Must be used inside
 * SearchWriteActionsProvider so `toggle` resolves to the real action rather than the no-op default.
 */
function useRowLongPressMenu({shouldPreventLongPressRow, isSmallScreenWidth, isMobileSelectionModeEnabled}: UseRowLongPressMenuParams): UseRowLongPressMenuResult {
    const {toggle} = useSearchRowSelectionActions();
    const route = useRoute();

    const onLongPressRow = (item: SearchListItem, itemTransactions?: TransactionListItemType[]) => {
        const currentRoute = navigationRef.current?.getCurrentRoute();
        if (currentRoute && route.key !== currentRoute.key) {
            return;
        }

        if (shouldPreventLongPressRow || !isSmallScreenWidth || item?.isDisabled || item?.isDisabledCheckbox || item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            return;
        }

        if (!isMobileSelectionModeEnabled) {
            turnOnMobileSelectionMode();
        }
        toggle(item, itemTransactions);
    };

    return {onLongPressRow};
}

export default useRowLongPressMenu;
