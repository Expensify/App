import {act, render, screen} from '@testing-library/react-native';

import NavigationDeferredMount from '@components/NavigationDeferredMount';

import React, {lazy, Suspense} from 'react';
import {View} from 'react-native';

const PLACEHOLDER_TEST_ID = 'placeholder';
const CONTENT_TEST_ID = 'content';
const FALLBACK_TEST_ID = 'fallback';

describe('NavigationDeferredMount', () => {
    let frames: Map<number, FrameRequestCallback>;

    beforeEach(() => {
        frames = new Map();
        let nextFrameID = 1;
        jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
            const frameID = nextFrameID++;
            frames.set(frameID, callback);
            return frameID;
        });
        jest.spyOn(global, 'cancelAnimationFrame').mockImplementation((frameID) => {
            frames.delete(Number(frameID));
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    function runFrames() {
        act(() => {
            for (const callback of frames.values()) {
                callback(0);
            }
        });
    }

    function renderDeferred(canBeInterrupted?: boolean) {
        return render(
            <NavigationDeferredMount
                waitForUpcomingTransition={false}
                canBeInterrupted={canBeInterrupted}
                placeholder={<View testID={PLACEHOLDER_TEST_ID} />}
            >
                <View testID={CONTENT_TEST_ID} />
            </NavigationDeferredMount>,
        );
    }

    it('keeps the placeholder for one frame before a mount that cannot be interrupted', () => {
        // Given main content that must not be interrupted once it starts mounting
        renderDeferred(false);

        // Then the placeholder is still up, because mounting right away would block the paint that shows it
        expect(screen.getByTestId(PLACEHOLDER_TEST_ID)).toBeOnTheScreen();
        expect(screen.queryByTestId(CONTENT_TEST_ID)).not.toBeOnTheScreen();

        // When the next frame runs
        runFrames();

        // Then the content replaces the placeholder, because nothing else should hold it back
        expect(screen.getByTestId(CONTENT_TEST_ID)).toBeOnTheScreen();
        expect(screen.queryByTestId(PLACEHOLDER_TEST_ID)).not.toBeOnTheScreen();
    });

    it('cancels the pending frame when it unmounts first', () => {
        // Given a mount that cannot be interrupted and is waiting for its frame
        const {unmount} = renderDeferred(false);
        expect(frames.size).toBe(1);

        // When the user leaves the screen before that frame
        unmount();

        // Then the frame is cancelled, because it would set state on an unmounted component
        expect(frames.size).toBe(0);
    });

    it('mounts without waiting for a frame by default', () => {
        // Given a deferred subtree that did not opt out of interruption

        // When it renders with no navigation transition running
        renderDeferred();

        // Then it mounts and requests no frame, because existing callers rely on that timing
        expect(screen.getByTestId(CONTENT_TEST_ID)).toBeOnTheScreen();
        expect(frames.size).toBe(0);
    });

    it.each([
        {canBeInterrupted: true, visibleTestID: PLACEHOLDER_TEST_ID},
        {canBeInterrupted: false, visibleTestID: FALLBACK_TEST_ID},
    ])('only mounts as a transition when it can be interrupted ($canBeInterrupted)', ({canBeInterrupted, visibleTestID}) => {
        // Given content that suspends, because React keeps the old UI for a transition and shows the fallback for any other update
        const SuspendingContent = lazy(() => new Promise<never>(() => {}));
        render(
            <View>
                <Suspense fallback={<View testID={FALLBACK_TEST_ID} />}>
                    <NavigationDeferredMount
                        waitForUpcomingTransition={false}
                        canBeInterrupted={canBeInterrupted}
                        placeholder={<View testID={PLACEHOLDER_TEST_ID} />}
                    >
                        <SuspendingContent />
                    </NavigationDeferredMount>
                </Suspense>
            </View>,
        );

        // When the mount runs
        runFrames();

        // Then the opt-out is not a transition, because steady updates restart a transition and leave the placeholder up for seconds
        expect(screen.getByTestId(visibleTestID)).toBeOnTheScreen();
    });

    it('calls onMount once, after the content has replaced the placeholder', () => {
        // Given a caller that needs a ref inside the deferred content
        const onMount = jest.fn();
        const deferred = (
            <NavigationDeferredMount
                waitForUpcomingTransition={false}
                canBeInterrupted={false}
                onMount={onMount}
                placeholder={<View testID={PLACEHOLDER_TEST_ID} />}
            >
                <View testID={CONTENT_TEST_ID} />
            </NavigationDeferredMount>
        );
        const {rerender} = render(deferred);

        // Then it is not called for the placeholder, because a ref inside the content is still empty
        expect(onMount).not.toHaveBeenCalled();

        // When the content mounts and the parent renders again
        runFrames();
        rerender(React.cloneElement(deferred));

        // Then it was called exactly once, because a second call would repeat the caller's scroll
        expect(onMount).toHaveBeenCalledTimes(1);
    });
});
