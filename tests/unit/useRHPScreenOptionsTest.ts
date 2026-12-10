import {renderHook} from '@testing-library/react-native';

import useRHPScreenOptions from '@libs/Navigation/AppNavigator/useRHPScreenOptions';

let mockIsMobileSafari = false;

jest.mock('@components/WideRHPContextProvider', () => ({
    __esModule: true,
    useWideRHPState: () => ({wideRHPRouteKeys: [], superWideRHPRouteKeys: []}),
}));

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({isSmallScreenWidth: true, shouldUseNarrowLayout: true}),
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
