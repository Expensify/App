import HorizontalSafeArea from '@components/HorizontalSafeArea';
import ScreenSafeAreaInsets from '@components/ScreenSafeAreaInsets';

import {markWorkspaceOpen} from '@libs/Navigation/helpers/workspaceOpenDiagnostics';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {TransitionHandle} from '@libs/Navigation/TransitionTracker';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {BottomTabNavigationOptions} from '@react-navigation/bottom-tabs';
import type {NativeBottomTabNavigationOptions} from '@react-navigation/bottom-tabs/unstable';
import type {ParamListBase, ScreenLayoutArgs} from '@react-navigation/native';

import React, {useLayoutEffect, useRef} from 'react';

import type {PlatformSpecificNavigationOptions, PlatformStackNavigationOptions} from './types';

import Presentation from './navigationOptions/presentation';

const NAVIGATOR_NAMES = new Set<string>(Object.values(NAVIGATORS));

// The only navigation capability ScreenLayout actually needs, regardless of which navigator (stack, bottom-tabs, ...)
// it's used with. Keeping this minimal means passing a real (properly-typed) navigation prop into it - e.g. from
// bottomTabScreenLayoutWrapper below - needs no unsafe cast, since every navigator's `addListener` structurally satisfies it.
type TransitionAwareNavigation = {
    addListener(type: 'transitionStart' | 'transitionEnd', callback: () => void): () => void;
};

/**
 * A screen named after a navigator hosts one and spans the whole window: a stack clips the screen it slides in or out,
 * so it has to be laid out across the window rather than inside the safe area. Every other screen keeps out of the
 * horizontal safe area itself, which is a no-op under a screen that already does.
 */
function keepOutOfHorizontalSafeArea(routeName: string, screen: React.ReactElement) {
    return NAVIGATOR_NAMES.has(routeName) ? screen : <HorizontalSafeArea>{screen}</HorizontalSafeArea>;
}

// screenLayout is invoked as a render function (not JSX), so we need this wrapper to create a proper React component boundary for hooks.
function screenLayoutWrapper({navigation, ...rest}: ScreenLayoutArgs<ParamListBase, string, PlatformSpecificNavigationOptions, TransitionAwareNavigation>) {
    // Only screens in the navigation stack get the inset of a foldable iPhone's vertical bar, which modal screens read.
    const isInNavigationStack = !rest.options.presentation || rest.options.presentation === Presentation.CARD;
    return (
        <ScreenSafeAreaInsets isInNavigationStack={isInNavigationStack}>
            {keepOutOfHorizontalSafeArea(
                rest.route.name,
                <ScreenLayout
                    {...rest}
                    navigation={navigation}
                />,
            )}
        </ScreenSafeAreaInsets>
    );
}

// Same as screenLayoutWrapper above, but for bottom-tab navigators, JS and native. Their `navigation` props' `addListener`
// structurally satisfies TransitionAwareNavigation.
function bottomTabScreenLayoutWrapper(props: ScreenLayoutProps) {
    return keepOutOfHorizontalSafeArea(props.route.name, <ScreenLayout {...props} />);
}

type ScreenLayoutProps = ScreenLayoutArgs<
    ParamListBase,
    string,
    PlatformSpecificNavigationOptions | PlatformStackNavigationOptions | BottomTabNavigationOptions | NativeBottomTabNavigationOptions,
    TransitionAwareNavigation
>;

function ScreenLayout({children, navigation, route}: ScreenLayoutProps) {
    const transitionHandleRef = useRef<TransitionHandle | null>(null);
    // Net-count overlapping starts so a single handle spans rapid back/forward re-fires — no decrement-to-zero seam for `runAfterTransitions` to flush through, and `transitionEnd` for the wrong leg can't end the active one.
    const pendingTransitionsRef = useRef(0);

    useLayoutEffect(() => {
        const transitionStartListener = navigation.addListener('transitionStart', () => {
            if (route.name === SCREENS.WORKSPACE.MEMBERS) {
                markWorkspaceOpen('membersStart');
            }
            pendingTransitionsRef.current += 1;
            if (!transitionHandleRef.current) {
                transitionHandleRef.current = TransitionTracker.startTransition('navigation');
            }
        });
        const transitionEndListener = navigation.addListener('transitionEnd', () => {
            if (route.name === SCREENS.WORKSPACE.MEMBERS) {
                markWorkspaceOpen('membersEnd');
            }
            if (pendingTransitionsRef.current > 0) {
                pendingTransitionsRef.current -= 1;
            }
            if (pendingTransitionsRef.current === 0 && transitionHandleRef.current) {
                TransitionTracker.endTransition(transitionHandleRef.current);
                transitionHandleRef.current = null;
            }
        });

        return () => {
            transitionStartListener();
            transitionEndListener();
            const handleToEnd = transitionHandleRef.current;
            transitionHandleRef.current = null;
            pendingTransitionsRef.current = 0;
            if (!handleToEnd) {
                return;
            }
            // Defer one frame so the incoming screen's `transitionStart` bumps `activeNavigationCount` first; an unmount mid-rapid-back/forward would otherwise drop the count to zero and flush any queued `runAfterTransitions` callback before the new screen mounts.
            requestAnimationFrame(() => {
                TransitionTracker.endTransition(handleToEnd);
            });
        };
    }, [navigation, route.name]);

    return children;
}

export default screenLayoutWrapper;
export {bottomTabScreenLayoutWrapper};
