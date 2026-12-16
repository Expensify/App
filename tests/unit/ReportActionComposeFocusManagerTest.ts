import navigationRef from '@libs/Navigation/navigationRef';
import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import createMock from '../utils/createMock';

jest.mock('@libs/Navigation/navigationRef', () => ({
    isReady: jest.fn(() => true),
    getRootState: jest.fn(),
    getState: jest.fn(),
}));

/* eslint-disable @typescript-eslint/unbound-method -- These methods are jest.fn() mocks and do not use this. */
const mockIsReady = jest.mocked(navigationRef.isReady);
const mockGetRootState = jest.mocked(navigationRef.getRootState);
const mockGetState = jest.mocked(navigationRef.getState);
/* eslint-enable @typescript-eslint/unbound-method */

describe('ReportActionComposeFocusManager', () => {
    const focusEditComposer = jest.fn();
    const focusMainComposer = jest.fn();

    beforeEach(() => {
        jest.resetAllMocks();
        mockIsReady.mockReturnValue(true);
        ReportActionComposeFocusManager.onComposerFocus(focusMainComposer);
        ReportActionComposeFocusManager.onComposerFocus(focusEditComposer, true);
    });

    afterEach(() => {
        ReportActionComposeFocusManager.clear(true);
        ReportActionComposeFocusManager.clear();
    });

    it.each([SCREENS.REPORT, SCREENS.RIGHT_MODAL.SEARCH_REPORT, SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT, SCREENS.RIGHT_MODAL.EXPENSE_REPORT])(
        'refocuses the edit composer on %s even when stored navigator state is incomplete',
        (name) => {
            // Given a current report whose child navigator state has not reached the stored container state.
            mockGetRootState.mockReturnValue(
                createMock<NavigationState>({
                    index: 0,
                    routes: [
                        {
                            name: name === SCREENS.REPORT ? NAVIGATORS.CENTRAL_PANE_NAVIGATOR : NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                            state: {index: 0, routes: [{name}]},
                        },
                    ],
                }),
            );
            mockGetState.mockReturnValue(
                createMock<NavigationState>({
                    index: 0,
                    routes: [{name: name === SCREENS.REPORT ? NAVIGATORS.CENTRAL_PANE_NAVIGATOR : NAVIGATORS.RIGHT_MODAL_NAVIGATOR, params: {screen: name}}],
                }),
            );

            // When closing the emoji picker requests focus with the edit callback registered.
            ReportActionComposeFocusManager.focus(true);

            // Then the edit composer takes priority and receives the focus argument.
            expect(focusEditComposer).toHaveBeenCalledTimes(1);
            expect(focusEditComposer).toHaveBeenCalledWith(true);
            expect(focusMainComposer).not.toHaveBeenCalled();
        },
    );

    it('does not refocus a report covered by another RHP screen', () => {
        // Given a report remains in the RHP stack underneath the focused details screen.
        const state = createMock<NavigationState>({
            index: 0,
            routes: [
                {
                    name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                    params: {screen: SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT},
                    state: {
                        index: 1,
                        routes: [{name: SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT}, {name: SCREENS.REPORT_DETAILS.DYNAMIC_ROOT}],
                    },
                },
            ],
        });
        mockGetRootState.mockReturnValue(state);
        mockGetState.mockReturnValue(state);

        // When a delayed modal-close callback requests composer focus.
        ReportActionComposeFocusManager.focus();

        // Then neither covered composer steals focus from the details screen.
        expect(focusEditComposer).not.toHaveBeenCalled();
        expect(focusMainComposer).not.toHaveBeenCalled();
    });

    it('does not request focus before navigation is ready', () => {
        // Given navigation is not ready even though a previous report route is available.
        mockIsReady.mockReturnValue(false);
        mockGetRootState.mockReturnValue(createMock<NavigationState>({index: 0, routes: [{name: SCREENS.REPORT}]}));

        // When a modal-close callback requests composer focus.
        ReportActionComposeFocusManager.focus();

        // Then route lookup and both focus callbacks are skipped.
        expect(mockGetRootState).not.toHaveBeenCalled();
        expect(focusEditComposer).not.toHaveBeenCalled();
        expect(focusMainComposer).not.toHaveBeenCalled();
    });

    it('does not request focus without a current route', () => {
        // Given the navigation container has no current route.
        mockGetRootState.mockReturnValue(createMock<NavigationState>({index: 0, routes: []}));

        // When composer focus is requested.
        ReportActionComposeFocusManager.focus();

        // Then neither composer is focused without an active report.
        expect(focusEditComposer).not.toHaveBeenCalled();
        expect(focusMainComposer).not.toHaveBeenCalled();
    });

    it('refocuses the main composer when no edit callback is registered', () => {
        // Given a current search report with only the main composer registered.
        mockGetRootState.mockReturnValue(createMock<NavigationState>({index: 0, routes: [{name: SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT}]}));
        ReportActionComposeFocusManager.clear(true);

        // When composer focus is requested after closing a modal.
        ReportActionComposeFocusManager.focus();

        // Then the existing main composer callback still runs.
        expect(focusMainComposer).toHaveBeenCalledTimes(1);
        expect(focusEditComposer).not.toHaveBeenCalled();
    });
});
