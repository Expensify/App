import HorizontalSafeArea from '@components/HorizontalSafeArea';
import ModalScreenVerticalBar from '@components/Modal/ModalVerticalBar/ModalScreenVerticalBar';
import {OnboardingHeaderProvider, OnboardingStickyHeader} from '@components/OnboardingHeader';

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
            <ModalScreenVerticalBar>
                <View
                    onClick={(e) => e.stopPropagation()}
                    style={[styles.maxHeight100Percentage, styles.overflowHidden, styles.appBG, styles.OnboardingNavigatorInnerView(onboardingIsMediumOrLargerScreenWidth)]}
                >
                    <HorizontalSafeArea>
                        {children}
                        <OnboardingStickyHeader />
                    </HorizontalSafeArea>
                </View>
            </ModalScreenVerticalBar>
        </OnboardingHeaderProvider>
    );
}

export default OnboardingModalNavigatorContentWrapper;
