/**
 * The counts the Spend menus badge: the to-do report counts, plus the trips waiting on the user for Travel → Needs approval.
 */
import type {SearchTypeMenuSection} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import useApproveTripsCount from './useApproveTripsCount';
import useTodoCounts from './useTodoCounts';

function useSearchMenuBadgeCounts(typeMenuSections: SearchTypeMenuSection[], enabled = true): Record<string, number> {
    const {counts: todoCounts} = useTodoCounts(enabled);
    const isNeedsApprovalVisible = typeMenuSections.some((section) => section.menuItems.some((item) => item.key === CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS));
    const approveTripsCount = useApproveTripsCount(enabled && isNeedsApprovalVisible);
    return {...todoCounts, [CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS]: approveTripsCount};
}

export default useSearchMenuBadgeCounts;
