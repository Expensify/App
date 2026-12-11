import HorizontalSafeArea from '@components/HorizontalSafeArea';
import ModalVerticalBar from '@components/Modal/ModalVerticalBar';
import {OnboardingHeaderProvider, OnboardingStickyHeader} from '@components/OnboardingHeader';
import {StackScreenSideSafeAreaInsets} from '@components/ScreenSafeAreaInsets';

import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

type OnboardingModalNavigatorContentWrapperProps = {
    children: React.ReactNode;
    onboardingIsMediumOrLargerScreenWidth: boolean;
};

function OnboardingModalNavigatorContentWrapper({children, onboardingIsMediumOrLargerScreenWidth}: OnboardingModalNavigatorContentWrapperProps) {
    const styles = useThemeStyles();

    return (
        <OnboardingHeaderProvider>
            {/* Onboarding is a modal screen, which covers the bars of the screens under it and is remounted when its own
                bar is shown or hidden, so it has a bar of its own, like a modal. It takes the side insets of the screens
                under it, which UIKit doesn't give a modal screen in Split View, so it leaves room for that bar there too. */}
            <StackScreenSideSafeAreaInsets>
                <ModalVerticalBar>
                    <View
                        onClick={(e) => e.stopPropagation()}
                        style={[styles.maxHeight100Percentage, styles.overflowHidden, styles.appBG, styles.OnboardingNavigatorInnerView(onboardingIsMediumOrLargerScreenWidth)]}
                    >
                        <HorizontalSafeArea>
                            {children}
                            <OnboardingStickyHeader />
                        </HorizontalSafeArea>
                    </View>
                </ModalVerticalBar>
            </StackScreenSideSafeAreaInsets>
        </OnboardingHeaderProvider>
    );
}

export default OnboardingModalNavigatorContentWrapper;
