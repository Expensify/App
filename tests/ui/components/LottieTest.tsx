import {render, screen} from '@testing-library/react-native';

import Lottie from '@components/Lottie';
import LottieView from '@components/Lottie/LottieView';

import CONST from '@src/CONST';
import {useSplashScreenState} from '@src/SplashScreenStateContext';

import React from 'react';
import {View} from 'react-native';

import createTransitionTrackerHarness from '../../utils/TransitionTrackerTestUtils';

jest.mock('@components/Lottie/LottieView', () => ({
    __esModule: true,
    default: jest.fn(),
}));
jest.mock('@hooks/useThemeStyles', () => () => ({aspectRatioLottie: () => ({})}));
jest.mock('@libs/Navigation/TransitionTracker', () => ({runAfterTransitions: jest.fn()}));
jest.mock('@src/SplashScreenStateContext', () => ({useSplashScreenState: jest.fn()}));

const animation = {file: {uri: 'animation.lottie'}, w: 375, h: 240};
const transitions = createTransitionTrackerHarness();

describe('Lottie initial loading', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(LottieView).mockImplementation(() => <View testID="animation-player" />);
        jest.mocked(useSplashScreenState).mockReturnValue({splashScreenState: CONST.BOOT_SPLASH_STATE.HIDDEN});
        transitions.install();
    });

    it('keeps the animation mounted when the layout narrows', () => {
        // Given the animation is already mounted in the wide layout.
        const {rerender} = render(<Lottie source={animation} />);
        const player = screen.getByTestId('animation-player');

        // When the narrow layout requests deferred loading.
        rerender(
            <Lottie
                source={animation}
                shouldLoadAfterInteractions
            />,
        );

        // Then the player stays mounted without waiting for another transition.
        expect(screen.getByTestId('animation-player')).toBe(player);
        expect(transitions.getPendingCallbackCount()).toBe(0);
    });

    it('waits for the initial navigation transition when opened in the narrow layout', () => {
        // Given the animation opens with deferred loading enabled.
        render(
            <Lottie
                source={animation}
                shouldLoadAfterInteractions
            />,
        );
        expect(screen.queryByTestId('animation-player')).toBeNull();

        // When navigation finishes.
        transitions.firePendingCallbacks();

        // Then the player mounts.
        expect(screen.getByTestId('animation-player')).toBeOnTheScreen();
    });

    it('stops waiting if the layout widens before the initial transition finishes', () => {
        // Given the animation is waiting to mount in the narrow layout.
        const {rerender} = render(
            <Lottie
                source={animation}
                shouldLoadAfterInteractions
            />,
        );
        expect(screen.queryByTestId('animation-player')).toBeNull();

        // When the layout widens without a transition callback.
        rerender(<Lottie source={animation} />);
        const player = screen.getByTestId('animation-player');

        // Then the pending wait is cancelled, and narrowing again leaves the player mounted.
        expect(transitions.cancel).toHaveBeenCalledTimes(1);
        rerender(
            <Lottie
                source={animation}
                shouldLoadAfterInteractions
            />,
        );
        expect(screen.getByTestId('animation-player')).toBe(player);
    });
});
