import {act, render, screen} from '@testing-library/react-native';

import NavigationDeferredMount from '@components/NavigationDeferredMount';

import TransitionTracker from '@libs/Navigation/TransitionTracker';

import React, {lazy, Suspense} from 'react';
import {View} from 'react-native';

const PLACEHOLDER_TEST_ID = 'placeholder';
const CONTENT_TEST_ID = 'content';
const FALLBACK_TEST_ID = 'fallback';

describe('NavigationDeferredMount', () => {
    it('keeps the placeholder until the active transition ends', () => {
        // Given a screen that mounts while a navigation transition is running
        const transition = TransitionTracker.startTransition('navigation');
        render(
            <NavigationDeferredMount
                waitForUpcomingTransition={false}
                placeholder={<View testID={PLACEHOLDER_TEST_ID} />}
            >
                <View testID={CONTENT_TEST_ID} />
            </NavigationDeferredMount>,
        );

        // Then only the placeholder shows, because a heavy mount would make the animation drop frames
        expect(screen.getByTestId(PLACEHOLDER_TEST_ID)).toBeOnTheScreen();
        expect(screen.queryByTestId(CONTENT_TEST_ID)).not.toBeOnTheScreen();

        // When the transition ends
        act(() => TransitionTracker.endTransition(transition));

        // Then the content replaces the placeholder, because nothing is left to wait for
        expect(screen.getByTestId(CONTENT_TEST_ID)).toBeOnTheScreen();
        expect(screen.queryByTestId(PLACEHOLDER_TEST_ID)).not.toBeOnTheScreen();
    });

    it('mounts the content as a transition', () => {
        // Given content that suspends, because React keeps the old UI for a transition and shows the fallback for any other update
        const SuspendingContent = lazy(() => new Promise<never>(() => {}));

        // When it mounts
        render(
            <View>
                <Suspense fallback={<View testID={FALLBACK_TEST_ID} />}>
                    <NavigationDeferredMount
                        waitForUpcomingTransition={false}
                        placeholder={<View testID={PLACEHOLDER_TEST_ID} />}
                    >
                        <SuspendingContent />
                    </NavigationDeferredMount>
                </Suspense>
            </View>,
        );

        // Then the placeholder stays, because the mount must be able to yield to user input
        expect(screen.getByTestId(PLACEHOLDER_TEST_ID)).toBeOnTheScreen();
        expect(screen.queryByTestId(FALLBACK_TEST_ID)).not.toBeOnTheScreen();
    });
});
