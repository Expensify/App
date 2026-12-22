import {act, render, screen} from '@testing-library/react-native';

import NavigationDeferredMount from '@components/NavigationDeferredMount';

import {IsInPreloadedTabContext} from '@hooks/useIsInPreloadedTab';

import type {TransitionHandle} from '@libs/Navigation/TransitionTracker';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import React, {useLayoutEffect, useState} from 'react';
import {Freeze} from 'react-freeze';
import {View} from 'react-native';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// The global mock never freezes, and the freeze is what kept the deferred tree from mounting.
jest.unmock('react-freeze');

type TabProps = {
    /** Whether the user has opened the tab */
    isOpen: boolean;

    shouldMountInPreloadedTab?: boolean;
};

/** Behaves like a tab on web: preloaded, it renders once in the background, freezes right after, and unfreezes when the user opens it. */
function Tab({isOpen, shouldMountInPreloadedTab = true}: TabProps) {
    const [isFrozen, setIsFrozen] = useState(false);

    useLayoutEffect(() => {
        // The freeze has to come after the first render but before the deferred tree mounts, like it does in the app.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsFrozen(!isOpen);
    }, [isOpen]);

    return (
        <Freeze freeze={isFrozen}>
            <IsInPreloadedTabContext.Provider value={!isOpen}>
                <NavigationDeferredMount
                    waitForUpcomingTransition={false}
                    shouldMountInPreloadedTab={shouldMountInPreloadedTab}
                    placeholder={<View testID="placeholder" />}
                >
                    <HeavyTree />
                </NavigationDeferredMount>
            </IsInPreloadedTabContext.Provider>
        </Freeze>
    );
}

const mockHeavyTreeMounted = jest.fn();

function HeavyTree() {
    // Counted instead of queried, because a frozen tab hides its content from queries.
    useLayoutEffect(() => {
        mockHeavyTreeMounted();
    }, []);
    return <View testID="heavy-tree" />;
}

describe('NavigationDeferredMount', () => {
    let transition: TransitionHandle | undefined;

    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(() => {
        if (!transition) {
            return;
        }
        TransitionTracker.endTransition(transition);
        transition = undefined;
    });

    it('mounts the tree while the tab preloads', async () => {
        // Given a tab preloaded in the background, which freezes right after its first render
        render(<Tab isOpen={false} />);

        // When all pending work settles while the user stays on another tab
        await act(waitForBatchedUpdates);

        // Then the tree is already mounted, so the tap that opens the tab doesn't have to pay for it
        expect(mockHeavyTreeMounted).toHaveBeenCalledTimes(1);
    });

    it('waits for a running transition outside a preloaded tab', async () => {
        // Given a running navigation transition, whose animation the tree would slow down
        const runningTransition = TransitionTracker.startTransition('navigation');
        transition = runningTransition;

        // When the tree is rendered in a tab the user is looking at
        render(<Tab isOpen />);
        await act(waitForBatchedUpdates);

        // Then only the placeholder shows, so the tree doesn't compete with the animation
        expect(screen.getByTestId('placeholder')).toBeOnTheScreen();
        expect(mockHeavyTreeMounted).not.toHaveBeenCalled();

        // When the transition ends, so there is no animation left to protect
        await act(async () => {
            TransitionTracker.endTransition(runningTransition);
            await waitForBatchedUpdates();
        });

        // Then the tree mounts, because a placeholder left in place would never respond to clicks
        expect(screen.getByTestId('heavy-tree')).toBeOnTheScreen();
    });

    it('keeps deferring in a preloaded tab when the caller does not opt in', async () => {
        // Given a tree like the Spend list, which a submit can add to a preloaded tab while the user is on the expense confirmation
        render(
            <Tab
                isOpen={false}
                shouldMountInPreloadedTab={false}
            />,
        );

        // When all pending work settles, so a tree that wasn't deferred would have mounted by now
        await act(waitForBatchedUpdates);

        // Then the tree wasn't part of the tab's first render, so it can't block what the user is doing
        expect(mockHeavyTreeMounted).not.toHaveBeenCalled();
    });
});
