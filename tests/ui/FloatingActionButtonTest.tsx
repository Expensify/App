import {cleanup, fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import FloatingActionButton from '@components/FloatingActionButton';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useWindowDimensions from '@hooks/useWindowDimensions';

import colors from '@styles/theme/colors';

import CONST from '@src/CONST';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';

// FloatingActionButton relies on ProductTrainingContext, so provide a minimal mock.
jest.mock('@components/ProductTrainingContext', () => ({
    useProductTrainingContext: (): {
        renderProductTrainingTooltip: () => null;
        shouldShowProductTrainingTooltip: boolean;
        hideProductTrainingTooltip: () => void;
    } => ({
        renderProductTrainingTooltip: () => null,
        shouldShowProductTrainingTooltip: false,
        hideProductTrainingTooltip: () => {},
    }),
}));

// useResponsiveLayout determines LHB visibility. Mock a wide layout to keep behaviour deterministic.
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);
jest.mock('@hooks/useWindowDimensions', () => jest.fn());
const mockedUseWindowDimensions = jest.mocked(useWindowDimensions);

let mockUseAnimatedStyleUpdater: () => Record<string, unknown>;
// Silence react-native-reanimated warnings in Jest
jest.mock('react-native-reanimated', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...require('react-native-reanimated/mock'),
        interpolateColor: (value: number, input: number[], output: string[]) => {
            const [, inputMax] = input;
            const [colorMin, colorMax] = output;

            if (value >= inputMax) {
                return colorMax;
            }
            return colorMin;
        },
        useAnimatedStyle: (updater: () => Record<string, unknown>) => {
            mockUseAnimatedStyleUpdater = updater;
            return updater();
        },
    };
});

describe('FloatingActionButton hover', () => {
    const onPress = jest.fn();

    const renderFAB = () =>
        render(
            <NavigationContainer>
                <FloatingActionButton
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    onPress={onPress}
                    isActive={false}
                    accessibilityLabel="fab"
                    role={CONST.ROLE.BUTTON}
                />
            </NavigationContainer>,
        );

    afterEach(() => {
        cleanup();
        jest.clearAllMocks();
    });

    beforeEach(() => {
        mockedUseResponsiveLayout.mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: false});
        mockedUseWindowDimensions.mockReturnValue({windowWidth: 1200, windowHeight: 800});
    });

    it('changes background color on hover', () => {
        // Given a solid FAB that is not hovered, so it does not show the hover background yet
        renderFAB();
        const fab = screen.getByTestId('floating-action-button');
        const animatedContainer = screen.getByTestId('fab-animated-container');
        expect(animatedContainer).not.toHaveStyle({backgroundColor: colors.productDark500});
        expect(mockUseAnimatedStyleUpdater()).not.toEqual(expect.objectContaining({backgroundColor: colors.productDark500}));

        // When the pointer enters the FAB
        fireEvent(fab, 'hoverIn');

        // Then the background switches to the hover color to signal the button is interactive
        expect(mockUseAnimatedStyleUpdater()).toEqual(expect.objectContaining({backgroundColor: colors.productDark500}));

        // When the pointer leaves the FAB
        fireEvent(fab, 'hoverOut');

        // Then the background returns to its resting color
        expect(mockUseAnimatedStyleUpdater()).not.toEqual(expect.objectContaining({backgroundColor: colors.productDark500}));
    });

    it('should render animated button if LHB is visible', () => {
        renderFAB();

        // Get the animated container by testID
        const animatedContainer = screen.getByTestId('fab-animated-container');

        expect(animatedContainer).toBeVisible();
    });

    it('uses the primary background and hover color after the desktop window becomes short', () => {
        // Given a tall desktop window with the secondary create button
        const {result} = renderHook(() => useTheme());
        const {rerender} = renderFAB();
        const defaultBackground = mockUseAnimatedStyleUpdater().backgroundColor;

        // When the viewport is resized below the compact navigation breakpoint
        mockedUseWindowDimensions.mockReturnValue({windowWidth: 1200, windowHeight: 500});
        rerender(
            <NavigationContainer>
                <FloatingActionButton
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    onPress={onPress}
                    isActive={false}
                    accessibilityLabel="fab"
                    role={CONST.ROLE.BUTTON}
                />
            </NavigationContainer>,
        );

        // Then the create button takes the green primary styling, including its hover state
        const fab = screen.getByTestId('floating-action-button');
        expect(mockUseAnimatedStyleUpdater().backgroundColor).toBe(result.current.success);
        expect(mockUseAnimatedStyleUpdater().backgroundColor).not.toBe(defaultBackground);
        fireEvent(fab, 'hoverIn');
        expect(mockUseAnimatedStyleUpdater().backgroundColor).toBe(result.current.successHover);
        fireEvent.press(fab);
        expect(onPress).toHaveBeenCalledTimes(1);
    });
});
