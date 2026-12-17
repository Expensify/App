import closeRHPFlow from '@libs/Navigation/helpers/closeRHPFlow';
import type {RootNavigatorParamList} from '@libs/Navigation/types';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import {createNavigationContainerRef, StackActions} from '@react-navigation/native';

function buildNavigationRef(rhpScreenCount: number) {
    const navigationRef = createNavigationContainerRef<RootNavigatorParamList>();
    const rhpScreens = Array.from({length: rhpScreenCount}, (_, index) => ({key: `rhp-screen-${index}`, name: SCREENS.RIGHT_MODAL.SEARCH_REPORT}));
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    jest.spyOn(navigationRef, 'getState').mockReturnValue({
        key: 'root',
        index: 1,
        routeNames: [],
        stale: false,
        type: 'stack',
        routes: [
            {key: 'tab', name: NAVIGATORS.TAB_NAVIGATOR},
            {key: 'rhp', name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, state: {key: 'rhp-stack', index: rhpScreenCount - 1, routes: rhpScreens}},
        ],
    });
    const dispatch = jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => {});
    return {navigationRef, dispatch};
}

describe('closeRHPFlow', () => {
    it('closes the top RHP screen by default', () => {
        // Given an RHP with three screens
        const {navigationRef, dispatch} = buildNavigationRef(3);

        // When closing the RHP flow without a count
        closeRHPFlow(navigationRef);

        // Then only the top RHP screen is popped from the RHP stack
        expect(dispatch).toHaveBeenCalledWith({...StackActions.pop(1), target: 'rhp-stack'});
    });

    it('closes the given number of RHP screens', () => {
        // Given an RHP with three screens
        const {navigationRef, dispatch} = buildNavigationRef(3);

        // When closing two RHP screens
        closeRHPFlow(navigationRef, 2);

        // Then the two top RHP screens are popped from the RHP stack, leaving the bottom one
        expect(dispatch).toHaveBeenCalledWith({...StackActions.pop(2), target: 'rhp-stack'});
    });

    it('closes the whole RHP when there are no more RHP screens than the count', () => {
        // Given an RHP with two screens
        const {navigationRef, dispatch} = buildNavigationRef(2);

        // When closing more RHP screens than the RHP holds
        closeRHPFlow(navigationRef, 3);

        // Then the RHP itself is popped from the root stack
        expect(dispatch).toHaveBeenCalledWith({...StackActions.pop(1), target: 'root'});
    });
});
