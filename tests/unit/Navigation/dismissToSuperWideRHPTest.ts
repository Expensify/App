/** Verifies that going back to the super wide RHP also finds a report screen that registered itself as super wide. */
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import {StackActions} from '@react-navigation/native';

const REPORT_ID = 'singleExpenseReport';
const SEARCH_REPORT_KEY = 'searchReport';
const RHP_STACK_KEY = 'rhpStack';

// The screen showing the report registers its width by route key, as WideRHPReceiptPanel does for a table
const mockSuperWideRouteKeys = new Set<string>();

jest.mock('@components/WideRHPContextProvider', () => ({
    getRHPRouteWidth: (routeKey: string | undefined) => (routeKey && mockSuperWideRouteKeys.has(routeKey) ? 'super-wide' : undefined),
}));

/** Report details opened over a report that Spend opened with the SEARCH_REPORT route. */
function buildRootState(): NavigationState {
    return {
        key: 'root',
        index: 1,
        routeNames: [],
        stale: false,
        type: 'stack',
        routes: [
            {key: 'tab', name: NAVIGATORS.TAB_NAVIGATOR},
            {
                key: 'rhp',
                name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                state: {
                    key: RHP_STACK_KEY,
                    index: 1,
                    routeNames: [],
                    stale: false,
                    type: 'stack',
                    routes: [
                        {key: SEARCH_REPORT_KEY, name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: REPORT_ID}},
                        {key: 'reportDetails', name: SCREENS.RIGHT_MODAL.REPORT_DETAILS},
                    ],
                },
            },
        ],
    };
}

describe('Going back to the super wide RHP', () => {
    beforeEach(() => {
        mockSuperWideRouteKeys.clear();
        jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
        jest.spyOn(navigationRef, 'getRootState').mockReturnValue(buildRootState());
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('closes only the screens above a report shown as a table in the SEARCH_REPORT route', () => {
        // Given report details over a single-expense report that Spend opened with SEARCH_REPORT and shows as a table,
        // so the report registered itself as super wide even though its route name isn't a super wide one
        mockSuperWideRouteKeys.add(SEARCH_REPORT_KEY);
        const dispatch = jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => {});

        // When going back to the super wide RHP, as Escape does from report details
        Navigation.dismissToSuperWideRHP();

        // Then only report details closes, instead of the whole RHP with the report under it
        expect(dispatch).toHaveBeenCalledTimes(1);
        expect(dispatch).toHaveBeenCalledWith({...StackActions.pop(1), target: RHP_STACK_KEY});
    });

    it('finds the report shown as a table in the SEARCH_REPORT route as the topmost super wide report', () => {
        // Given the same single-expense report shown as a table under report details
        mockSuperWideRouteKeys.add(SEARCH_REPORT_KEY);

        // When asking which report the super wide RHP shows
        const reportID = Navigation.getTopmostSuperWideRHPReportID();

        // Then it is that report, so flows that go back to it can tell whether it still exists
        expect(reportID).toBe(REPORT_ID);
    });

    it('does not treat a SEARCH_REPORT route as super wide while it shows an expense', () => {
        // Given the SEARCH_REPORT route shows an expense, which is only wide, so it never registered as super wide

        // When asking which report the super wide RHP shows
        const reportID = Navigation.getTopmostSuperWideRHPReportID();

        // Then there is none
        expect(reportID).toBeUndefined();
    });
});
