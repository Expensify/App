import {render, screen} from '@testing-library/react-native';

import withSuspenseAndPreload from '@libs/Navigation/AppNavigator/Navigators/withSuspenseAndPreload';

import React, {useEffect} from 'react';
import {View} from 'react-native';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const SCREEN_TEST_ID = 'screen';
const FALLBACK_TEST_ID = 'fallback';

function TestScreen() {
    return <View testID={SCREEN_TEST_ID} />;
}

describe('withSuspenseAndPreload', () => {
    it('shows the fallback first when the screen was not preloaded', async () => {
        // Given a screen whose chunk nobody asked for before it is rendered
        const {Screen} = withSuspenseAndPreload(() => Promise.resolve({default: TestScreen}), <View testID={FALLBACK_TEST_ID} />);

        // When it renders for the first time, which is when a lazy component suspends
        render(<Screen />);

        // Then the fallback is on screen until the chunk resolves, because a lazy component always suspends on its first render
        expect(screen.getByTestId(FALLBACK_TEST_ID)).toBeOnTheScreen();
        expect(screen.queryByTestId(SCREEN_TEST_ID)).not.toBeOnTheScreen();

        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId(SCREEN_TEST_ID)).toBeOnTheScreen();
    });

    it('renders the screen without the fallback once it was preloaded', async () => {
        // Given a screen whose chunk finished loading before the first render
        const Fallback = jest.fn(() => <View testID={FALLBACK_TEST_ID} />);
        const {Screen, preload} = withSuspenseAndPreload(() => Promise.resolve({default: TestScreen}), <Fallback />);
        await preload();

        // When it renders for the first time, the render a tab tap triggers
        render(<Screen />);

        // Then the screen is there in the same render and the fallback never mounts, so React has no fallback to keep on screen
        expect(screen.getByTestId(SCREEN_TEST_ID)).toBeOnTheScreen();
        expect(Fallback).not.toHaveBeenCalled();
    });

    it('keeps the screen mounted when the preload finishes after its first render', async () => {
        // Given a screen the user opened before its preload ran, so it rendered through the lazy component
        const onMount = jest.fn();
        function MountTrackingScreen() {
            useEffect(() => {
                onMount();
            }, []);
            return <View testID={SCREEN_TEST_ID} />;
        }
        const {Screen, preload} = withSuspenseAndPreload(() => Promise.resolve({default: MountTrackingScreen}), <View testID={FALLBACK_TEST_ID} />);
        const {rerender} = render(<Screen />);
        await waitForBatchedUpdatesWithAct();

        // When the preload finishes and the screen renders again with new props
        await preload();
        rerender(<Screen isFocused />);
        await waitForBatchedUpdatesWithAct();

        // Then the screen mounted only once, because switching to the preloaded component would reset what the user was doing
        expect(screen.getByTestId(SCREEN_TEST_ID)).toBeOnTheScreen();
        expect(onMount).toHaveBeenCalledTimes(1);
    });

    it('still loads the screen on render when the preload failed', async () => {
        // Given a chunk request that fails once, as it would on a dropped connection, and then succeeds
        const loadScreen = jest.fn<Promise<{default: typeof TestScreen}>, []>().mockRejectedValueOnce(new Error('Loading chunk failed')).mockResolvedValue({default: TestScreen});
        const {Screen, preload} = withSuspenseAndPreload(loadScreen, <View testID={FALLBACK_TEST_ID} />);

        // When the preload fails and the screen renders afterwards
        await expect(preload()).rejects.toThrow('Loading chunk failed');
        render(<Screen />);
        await waitForBatchedUpdatesWithAct();

        // Then the render requests the chunk again and shows the screen, because a failed preload must not break the tab
        expect(loadScreen).toHaveBeenCalledTimes(2);
        expect(screen.getByTestId(SCREEN_TEST_ID)).toBeOnTheScreen();
    });
});
