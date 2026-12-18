import Hands from '@assets/images/product-illustrations/home-illustration-hands.svg';

import ImageSVG from '@components/ImageSVG';
import Lottie from '@components/Lottie';
import LottieAnimations from '@components/LottieAnimations';
import {useSession} from '@components/OnyxListItemProvider';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {isAnonymousUser} from '@libs/actions/Session';

import variables from '@styles/variables';

import React from 'react';

function SignInHeroImage() {
    const styles = useThemeStyles();
    const session = useSession();
    const isReduceMotionEnabled = Accessibility.useReducedMotion();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();
    let imageSize;
    if (shouldUseNarrowLayout) {
        imageSize = {
            height: variables.signInHeroImageMobileHeight,
            width: variables.signInHeroImageMobileWidth,
        };
    } else {
        imageSize = {
            height: isMediumScreenWidth ? variables.signInHeroImageTabletHeight : variables.signInHeroImageDesktopHeight,
            width: isMediumScreenWidth ? variables.signInHeroImageTabletWidth : variables.signInHeroImageDesktopWidth,
        };
    }

    if (isReduceMotionEnabled) {
        return (
            <ImageSVG
                src={Hands}
                style={{...styles.alignSelfCenter, ...imageSize}}
            />
        );
    }

    return (
        <Lottie
            source={LottieAnimations.Hands}
            loop
            autoPlay
            shouldLoadAfterInteractions={isAnonymousUser(session)}
            style={[styles.alignSelfCenter, imageSize]}
            webStyle={{...styles.alignSelfCenter, ...imageSize}}
        />
    );
}

export default SignInHeroImage;
