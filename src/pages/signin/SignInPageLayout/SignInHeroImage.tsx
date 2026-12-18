import {loadIllustrationsChunk} from '@components/Icon/IllustrationLoader';
import ImageSVG from '@components/ImageSVG';
import Lottie from '@components/Lottie';
import LottieAnimations from '@components/LottieAnimations';
import {useSession} from '@components/OnyxListItemProvider';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {isAnonymousUser} from '@libs/actions/Session';

import variables from '@styles/variables';

import React, {useEffect} from 'react';
import {View} from 'react-native';

import SignInHands from './SignInHands';

function SignInHeroImage() {
    const styles = useThemeStyles();
    const session = useSession();
    const isReduceMotionEnabled = Accessibility.useReducedMotion();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();

    // Start the shared download at sign-in so Home can still show its illustrations if connectivity drops after login.
    useEffect(() => {
        loadIllustrationsChunk().catch(() => {
            // The loader allows the next illustration request to retry if this preload fails.
        });
    }, []);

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
            <View style={[styles.alignSelfCenter, imageSize]}>
                <ImageSVG src={SignInHands} />
            </View>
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
