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

/** A centered card doesn't touch the screen edges, so its content needs no safe area insets. */
const CARD_SAFE_AREA_INSETS: EdgeInsets = {top: 0, right: 0, bottom: 0, left: 0};

/**
 * Removes the safe area insets inside a centered card. Rendered for full screen onboarding too, so the steps aren't
 * remounted when onboarding changes between the two, like when a foldable phone is unfolded.
 */
function OnboardingSafeAreaInsets({children, isCenteredCard}: OnboardingSafeAreaInsetsProps) {
    const screenInsets = useContext(SafeAreaInsetsContext);
    return <SafeAreaInsetsContext.Provider value={isCenteredCard ? CARD_SAFE_AREA_INSETS : screenInsets}>{children}</SafeAreaInsetsContext.Provider>;
}

function OnboardingModalNavigatorContentWrapper({children, onboardingIsMediumOrLargerScreenWidth}: OnboardingModalNavigatorContentWrapperProps) {
    const styles = useThemeStyles();

    // On a foldable iPhone onboarding draws its own vertical bar, like a modal, as changing the screen's native bar would
    // remount it. In Split View it takes the side insets of the screens under it to leave room for that bar.
    // There is no HorizontalSafeArea here, so a step slides across the whole width. The steps and the sticky header
    // apply the horizontal safe area themselves.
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
