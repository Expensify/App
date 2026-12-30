import {act, render, screen} from '@testing-library/react-native';

import NavigationDeferredMount from '@components/NavigationDeferredMount';

import {IsInPreloadedTabContext} from '@hooks/useIsInPreloadedTab';

import type {TransitionHandle} from '@libs/Navigation/TransitionTracker';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import React, {useLayoutEffect, useState} from 'react';
import {Freeze} from 'react-freeze';
import {View} from 'react-native';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// The global mock never freezes, so it would hide the bug.
jest.unmock('react-freeze');

type TabProps = {
    isOpen: boolean;
    shouldMountInPreloadedTab?: boolean;
};

function Tab({isOpen, shouldMountInPreloadedTab = true}: TabProps) {
    const [isFrozen, setIsFrozen] = useState(false);

    useLayoutEffect(() => {
        // On web a preloaded tab freezes after its first render, before deferred content can mount.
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
        // Given a tab that preloads in the background and freezes after its first render
        render(<Tab isOpen={false} />);

        // When pending work settles while the user stays on another tab
        await act(waitForBatchedUpdates);

        // Then the tree is already mounted, so the tap that opens the tab doesn't pay for it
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
        // Given a tree like the Spend list, which can mount in a preloaded tab while the user confirms an expense
        render(
            <Tab
                isOpen={false}
                shouldMountInPreloadedTab={false}
            />,
        );

        // When pending work settles, so a tree that wasn't deferred would have mounted by now
        await act(waitForBatchedUpdates);

        // Then the tree isn't mounted, so it can't block the page the user is on
        expect(mockHeavyTreeMounted).not.toHaveBeenCalled();
    });
});
