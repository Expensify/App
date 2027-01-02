import {renderHook} from '@testing-library/react-native';

import useApproveTripsCount from '@hooks/useApproveTripsCount';
import useSearchMenuBadgeCounts from '@hooks/useSearchMenuBadgeCounts';
import useTodoCounts from '@hooks/useTodoCounts';

import type {SearchTypeMenuSection} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

jest.mock('@hooks/useTodoCounts', () => jest.fn());
jest.mock('@hooks/useApproveTripsCount', () => jest.fn());

const mockUseTodoCounts = jest.mocked(useTodoCounts);
const mockUseApproveTripsCount = jest.mocked(useApproveTripsCount);

const TODO_COUNTS = {
    [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: 1,
    [CONST.SEARCH.SEARCH_KEYS.APPROVE]: 2,
    [CONST.SEARCH.SEARCH_KEYS.PAY]: 0,
    [CONST.SEARCH.SEARCH_KEYS.EXPORT]: 0,
};

function buildSections(keys: string[]): SearchTypeMenuSection[] {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the hook only reads each item's key
    return [{translationPath: 'search.tabs.travel', menuItems: keys.map((key) => ({key}))} as unknown as SearchTypeMenuSection];
}

describe('useSearchMenuBadgeCounts', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUseTodoCounts.mockReturnValue({
            counts: TODO_COUNTS,
            reportIDs: {
                [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: [],
                [CONST.SEARCH.SEARCH_KEYS.APPROVE]: [],
                [CONST.SEARCH.SEARCH_KEYS.PAY]: [],
                [CONST.SEARCH.SEARCH_KEYS.EXPORT]: [],
            },
        });
        mockUseApproveTripsCount.mockImplementation((isNeedsApprovalVisible) => (isNeedsApprovalVisible ? 3 : 0));
    });

    it('adds the trips waiting on the user to the to-do counts when Needs approval is in the menu', () => {
        // Given a menu that lists Travel → Needs approval, as both the wide and narrow Spend menus can
        const sections = buildSections([CONST.SEARCH.SEARCH_KEYS.TRIPS, CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS]);

        // When the menu reads its badge counts
        const {result} = renderHook(() => useSearchMenuBadgeCounts(sections));

        // Then the Needs approval badge gets the trip count next to the to-do report counts
        expect(result.current).toEqual({...TODO_COUNTS, [CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS]: 3});
    });

    it("doesn't count trips while Needs approval is hidden or the menu is off screen", () => {
        // Given a menu without Needs approval, and one that lists it but is off screen
        const withoutNeedsApproval = buildSections([CONST.SEARCH.SEARCH_KEYS.TRIPS]);
        const withNeedsApproval = buildSections([CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS]);

        // When each reads its badge counts
        renderHook(() => useSearchMenuBadgeCounts(withoutNeedsApproval));
        renderHook(() => useSearchMenuBadgeCounts(withNeedsApproval, false));

        // Then neither asks for the trip count, so neither reads every trip room
        expect(mockUseApproveTripsCount).not.toHaveBeenCalledWith(true);
    });
});
