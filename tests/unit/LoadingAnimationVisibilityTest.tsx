import {render} from '@testing-library/react-native';

import LoadingBar from '@components/LoadingBar';
import PulsingView from '@components/PulsingView';
import ScreenVisibilityProvider from '@components/ScreenWrapper/ScreenVisibilityProvider';

import CONST from '@src/CONST';

import React, {useState} from 'react';
import * as Reanimated from 'react-native-reanimated';

jest.mock('@hooks/useThemeStyles', () => () => ({}));

const originalUseSharedValue = Reanimated.useSharedValue;

// Reanimated's Jest hook creates a new value on every render, unlike the native hook.
function useStableSharedValue<T>(initial: T) {
    const [value] = useState(() => originalUseSharedValue(initial));
    return value;
}

describe.each(['LoadingBar', 'PulsingView'] as const)('%s screen visibility', (component) => {
    beforeEach(() => {
        jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(useStableSharedValue);
        jest.spyOn(Reanimated, 'withRepeat');
        jest.spyOn(Reanimated, 'withTiming');
        jest.spyOn(Reanimated, 'cancelAnimation');
    });

    afterEach(() => jest.restoreAllMocks());

    function loader(isVisible: boolean, isEnabled = true) {
        return (
            <ScreenVisibilityProvider isVisible={isVisible}>
                {component === 'LoadingBar' ? <LoadingBar shouldShow={isEnabled} /> : <PulsingView shouldPulse={isEnabled}>{null}</PulsingView>}
            </ScreenVisibilityProvider>
        );
    }

    it('does not start work hidden, starts visible and cancels when covered', () => {
        // Given a hidden screen whose loading indicator is enabled.
        const view = render(loader(false));
        expect(Reanimated.withRepeat).not.toHaveBeenCalled();
        expect(Reanimated.withTiming).not.toHaveBeenCalled();
        // When the screen becomes visible, then is covered again.
        view.rerender(loader(true));
        expect(Reanimated.withRepeat).toHaveBeenCalled();
        const sharedValues = [...new Set(jest.mocked(Reanimated.useSharedValue).mock.results.map((result): unknown => result.value))];
        jest.mocked(Reanimated.cancelAnimation).mockClear();
        jest.mocked(Reanimated.withRepeat).mockClear();
        jest.mocked(Reanimated.withTiming).mockClear();
        view.rerender(loader(false));
        // Then all shared animations stop immediately without a hidden recovery animation.
        for (const value of sharedValues) {
            expect(Reanimated.cancelAnimation).toHaveBeenCalledWith(value);
        }
        expect(Reanimated.withRepeat).not.toHaveBeenCalled();
        expect(Reanimated.withTiming).not.toHaveBeenCalled();
        view.rerender(loader(true));
        expect(Reanimated.withRepeat).toHaveBeenCalled();
    });

    it('does not restart a loop disabled while hidden', () => {
        // Given an active loading indicator that is then covered.
        const view = render(loader(true));
        view.rerender(loader(false));
        jest.mocked(Reanimated.withRepeat).mockClear();
        // When loading finishes offscreen and the screen is revealed.
        view.rerender(loader(false, false));
        view.rerender(loader(true, false));
        // Then revealing the screen does not restart the disabled loop.
        expect(Reanimated.withRepeat).not.toHaveBeenCalled();
    });

    it('cancels active animations on unmount', () => {
        // Given a visible indicator with repeating work in flight.
        const view = render(loader(true));
        const sharedValues = [...new Set(jest.mocked(Reanimated.useSharedValue).mock.results.map((result): unknown => result.value))];
        jest.mocked(Reanimated.cancelAnimation).mockClear();
        // When navigation removes the indicator entirely.
        view.unmount();
        // Then no repeat or delayed animation is left running.
        for (const value of sharedValues) {
            expect(Reanimated.cancelAnimation).toHaveBeenCalledWith(value);
        }
    });
});

describe('LoadingBar fade out', () => {
    afterEach(() => jest.restoreAllMocks());

    it('keeps sliding until the visible fade out completes', () => {
        // Given a visible loading bar with a fade completion that has not fired yet.
        jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(useStableSharedValue);
        const withTiming = jest.spyOn(Reanimated, 'withTiming').mockImplementation((toValue) => toValue);
        const cancelAnimation = jest.spyOn(Reanimated, 'cancelAnimation');
        const view = render(<LoadingBar shouldShow />);
        const [left, width] = jest.mocked(Reanimated.useSharedValue).mock.results.map((result): unknown => result.value);
        withTiming.mockClear();
        cancelAnimation.mockClear();

        // When loading ends while the screen stays visible.
        view.rerender(<LoadingBar shouldShow={false} />);

        // Then sliding stops only after the opacity fade finishes, not on the prop change.
        expect(cancelAnimation).not.toHaveBeenCalled();
        expect(withTiming).toHaveBeenCalledWith(0, {duration: CONST.ANIMATED_PROGRESS_BAR_OPACITY_DURATION}, expect.any(Function));
        const onFadeComplete = withTiming.mock.calls.at(-1)?.[2];
        expect(onFadeComplete).toBeDefined();
        onFadeComplete?.(true);
        expect(cancelAnimation).toHaveBeenCalledTimes(2);
        expect(cancelAnimation).toHaveBeenCalledWith(left);
        expect(cancelAnimation).toHaveBeenCalledWith(width);
    });
});
