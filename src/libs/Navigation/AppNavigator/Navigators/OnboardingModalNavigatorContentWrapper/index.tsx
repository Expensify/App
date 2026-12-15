import ModalVerticalBar from '@components/Modal/ModalVerticalBar';
import {OnboardingHeaderProvider, OnboardingStickyHeader} from '@components/OnboardingHeader';
import {NavigationStackSideSafeAreaInsets} from '@components/ScreenSafeAreaInsets';

import useThemeStyles from '@hooks/useThemeStyles';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {EdgeInsets} from 'react-native-safe-area-context';

import React, {useContext} from 'react';
import {View} from 'react-native';
// eslint-disable-next-line no-restricted-imports -- The card's insets replace the screen's for everything in it, so they go in the library's own context.
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';

type OnboardingModalNavigatorContentWrapperProps = {
    children: React.ReactNode;
    onboardingIsMediumOrLargerScreenWidth: boolean;
};

type OnboardingSafeAreaInsetsProps = ChildrenProps & {
    /** Whether onboarding is a centered card rather than full screen */
    isCenteredCard: boolean;
};

/** A centered card is clear of the screen edges, so nothing in it keeps out of the safe area. */
const CARD_SAFE_AREA_INSETS: EdgeInsets = {top: 0, right: 0, bottom: 0, left: 0};

/**
 * Gives a centered card no insets and leaves full screen onboarding the screen's. Rendered for both, so the steps aren't
 * remounted when the window grows or shrinks past the card's breakpoint, like a foldable phone's does.
 */
function OnboardingSafeAreaInsets({children, isCenteredCard}: OnboardingSafeAreaInsetsProps) {
    const screenInsets = useContext(SafeAreaInsetsContext);
    return <SafeAreaInsetsContext.Provider value={isCenteredCard ? CARD_SAFE_AREA_INSETS : screenInsets}>{children}</SafeAreaInsetsContext.Provider>;
}

function OnboardingModalNavigatorContentWrapper({children, onboardingIsMediumOrLargerScreenWidth}: OnboardingModalNavigatorContentWrapperProps) {
    const styles = useThemeStyles();

    // Onboarding is a screen presented as a native modal, not a Modal component. It covers the bars of the screens under
    // it and is remounted when its own bar is shown or hidden, so it has a vertical bar of its own, like a modal. UIKit
    // gives it no vertical bar inset in Split View, so it takes the side insets of the screens in the navigation stack,
    // which leave room for the bar. A centered card has no side insets, so it gets no bar and its header keeps its own
    // back button.
    // No HorizontalSafeArea here: each step keeps out of the horizontal safe area itself, so a step slides in and out
    // across the whole width.
    return (
        <OnboardingHeaderProvider>
            <NavigationStackSideSafeAreaInsets>
                <OnboardingSafeAreaInsets isCenteredCard={onboardingIsMediumOrLargerScreenWidth}>
                    <ModalVerticalBar>
                        <View
                            onClick={(e) => e.stopPropagation()}
                            style={[
                                styles.flexShrink1,
                                styles.maxWidth100Percentage,
                                styles.overflowHidden,
                                styles.appBG,
                                styles.OnboardingNavigatorInnerView(onboardingIsMediumOrLargerScreenWidth),
                            ]}
                        >
                            {children}
                            <OnboardingStickyHeader />
                        </View>
                    </ModalVerticalBar>
                </OnboardingSafeAreaInsets>
            </NavigationStackSideSafeAreaInsets>
        </OnboardingHeaderProvider>
    );
}

export default OnboardingModalNavigatorContentWrapper;
