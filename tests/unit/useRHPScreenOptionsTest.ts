import {renderHook} from '@testing-library/react-native';

import RHP_WEB_TRANSITION_SPEC, {getAddExistingExpenseTransitionSpec} from '@libs/Navigation/AppNavigator/RHPTransitionSpec';
import useRHPScreenOptions from '@libs/Navigation/AppNavigator/useRHPScreenOptions';
import useRootNavigatorScreenOptions from '@libs/Navigation/AppNavigator/useRootNavigatorScreenOptions';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import {TransitionSpecs} from '@react-navigation/stack';

let mockIsMobileSafari = false;
let mockIsNarrow = true;

jest.mock('@components/WideRHPContextProvider', () => ({
    __esModule: true,
    useWideRHPState: () => ({wideRHPRouteKeys: [], superWideRHPRouteKeys: []}),
}));

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({isSmallScreenWidth: mockIsNarrow, shouldUseNarrowLayout: mockIsNarrow}),
}));

jest.mock('@hooks/useStyleUtils', () => () => ({
    getBackgroundColorWithOpacityStyle: () => ({}),
    getNavigationModalCardStyle: () => ({}),
    getStyleWithEnvSafeAreaPadding: () => ({}),
}));

jest.mock('@hooks/useResizableSingleRHP', () => ({
    __esModule: true,
    default: () => ({isResizable: false, isFloating: false}),
}));

jest.mock('@hooks/useSingleRHPWidth', () => ({
    __esModule: true,
    default: () => ({width: 0}),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({navigationScreenCardStyle: {}}),
}));

jest.mock('@libs/Navigation/AppNavigator/useModalCardStyleInterpolator', () => ({
    __esModule: true,
    default: () => () => ({}),
}));

jest.mock('@libs/Browser', () => ({
    __esModule: true,
    isMobileSafari: () => mockIsMobileSafari,
    isSafari: () => mockIsMobileSafari,
    isMobileChrome: () => false,
}));

describe('useRHPScreenOptions', () => {
    beforeEach(() => {
        mockIsMobileSafari = false;
        mockIsNarrow = true;
    });

    it('closes the parent panel with the picker timing when adding from a full-screen report', () => {
        // Given a full-screen report with the picker as the only screen in the panel
        const route = {key: 'panel', name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, state: {index: 0, routes: [{name: SCREENS.RIGHT_MODAL.ADD_EXISTING_EXPENSE}]}};

        // When the entire panel closes, only the root navigator controls the animation
        const {result} = renderHook(() => useRootNavigatorScreenOptions());
        const options = result.current.rightModalNavigator({route});

        // Then the expense move waits only for the same slide used for a nested picker
        expect(options.web?.transitionSpec).toEqual(getAddExistingExpenseTransitionSpec());
    });

    it('keeps the default close when another screen covers the picker', () => {
        // Given a different screen is focused even though the panel first opened on the picker
        const route = {
            key: 'panel',
            name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
            params: {screen: SCREENS.RIGHT_MODAL.ADD_EXISTING_EXPENSE},
            state: {index: 1, routes: [{name: SCREENS.RIGHT_MODAL.ADD_EXISTING_EXPENSE}, {name: SCREENS.RIGHT_MODAL.SETTINGS}]},
        };

        // When the parent panel closes from that other screen
        const {result} = renderHook(() => useRootNavigatorScreenOptions());

        // Then the picker's timing does not follow the user to another screen
        expect(result.current.rightModalNavigator({route}).web?.transitionSpec).toBeUndefined();
    });

    it('keeps the wide panel timing when adding from a full-screen report', () => {
        // Given the picker opens in a wide browser
        mockIsNarrow = false;
        const route = {key: 'panel', name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, params: {screen: SCREENS.RIGHT_MODAL.ADD_EXISTING_EXPENSE}};

        // When the parent panel gets its transition settings
        const {result} = renderHook(() => useRootNavigatorScreenOptions());

        // Then the shorter wide layout animation stays in place
        expect(result.current.rightModalNavigator({route}).web?.transitionSpec).toBe(RHP_WEB_TRANSITION_SPEC);
    });

    it('uses the narrow slide duration when closing the existing expense picker', () => {
        // Given a narrow browser where the expense move waits for the picker to close
        const opening = TransitionSpecs.TransitionIOSSpec;

        // When the picker gets its transition settings
        const transition = getAddExistingExpenseTransitionSpec();

        // Then the opening spring stays the same and closing finishes with the narrow slide
        expect(transition.open).toEqual(opening);
        expect(transition.close).toEqual({animation: 'timing', config: {duration: CONST.MODAL.ANIMATION_TIMING.NARROW_SLIDE_DURATION_OUT_WEB}});
    });

    it('preserves the immediate close for the existing expense picker on mobile Safari', () => {
        // Given Safari has already animated back before the app receives the event
        mockIsMobileSafari = true;

        // When Safari dismisses the picker
        const transition = getAddExistingExpenseTransitionSpec();
        const {result} = renderHook(() => useRootNavigatorScreenOptions());
        const route = {key: 'panel', name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, params: {screen: SCREENS.RIGHT_MODAL.ADD_EXISTING_EXPENSE}};

        // Then the app does not play a second slide
        expect(transition.close).toEqual({animation: 'timing', config: {duration: 0}});
        expect(result.current.rightModalNavigator({route}).web?.transitionSpec).toEqual(transition);
    });

    it('closes the RHP without an animation on mobile Safari with a narrow layout', () => {
        // Given mobile Safari, where the browser has already finished its swipe-back transition before popstate arrives
        mockIsMobileSafari = true;

        // When the RHP screen options are built for a narrow layout
        const {result} = renderHook(() => useRHPScreenOptions());

        // Then closing does not animate, so the dismissed screen is not shown again
        expect(result.current.web?.transitionSpec?.close).toEqual({animation: 'timing', config: {duration: 0}});
    });

    it('keeps the default closing animation on other narrow layout browsers', () => {
        // Given a narrow layout browser that is not mobile Safari
        mockIsMobileSafari = false;

        // When the RHP screen options are built
        const {result} = renderHook(() => useRHPScreenOptions());

        // Then the react-navigation default transition is kept
        expect(result.current.web?.transitionSpec).toBeUndefined();
    });
});
