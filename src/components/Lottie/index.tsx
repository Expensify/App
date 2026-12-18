import type DotLottieAnimation from '@components/LottieAnimations/types';

import useAppState from '@hooks/useAppState';
import useNetwork from '@hooks/useNetwork';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {getBrowser, isMobile} from '@libs/Browser';
import isSideModalNavigator from '@libs/Navigation/helpers/isSideModalNavigator';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import CONST from '@src/CONST';
import {useSplashScreenState} from '@src/SplashScreenStateContext';

import {NavigationContainerRefContext, NavigationContext} from '@react-navigation/native';
import React, {useContext, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {LottieViewProps, LottieViewRef} from './LottieView/types';

import LottieView from './LottieView';

type Props = {
    source: DotLottieAnimation;
    shouldLoadAfterInteractions?: boolean;
} & Omit<LottieViewProps, 'source'>;

function Lottie({ref, source, webStyle, shouldLoadAfterInteractions, ...props}: Props) {
    const animationRef = useRef<LottieViewRef | null>(null);
    const appState = useAppState();
    const {splashScreenState} = useSplashScreenState();
    const styles = useThemeStyles();
    const [isError, setIsError] = React.useState(false);
    const isReduceMotionEnabled = Accessibility.useReducedMotion();

    useNetwork({onReconnect: () => setIsError(false)});

    const [animationFile, setAnimationFile] = useState<LottieViewProps['source']>();
    const [isInteractionComplete, setIsInteractionComplete] = useState(false);
    // Waiting for transitions only matters for the first load, so the prop is read once on mount. Section passes the narrow layout flag here,
    // which flips when the window is resized, and reading it on every render would replace a playing animation with the empty placeholder.
    const [shouldWaitForTransitions] = useState(shouldLoadAfterInteractions);

    useEffect(() => {
        setAnimationFile(source.file);
    }, [setAnimationFile, source.file]);

    useEffect(() => {
        if (!shouldWaitForTransitions) {
            return;
        }

        const handle = TransitionTracker.runAfterTransitions({
            callback: () => setIsInteractionComplete(true),
        });

        return () => {
            handle.cancel();
        };
    }, [shouldWaitForTransitions]);

    const aspectRatioStyle = styles.aspectRatioLottie(source);

    const browser = getBrowser();
    const [hasNavigatedAway, setHasNavigatedAway] = React.useState(false);
    const navigationContainerRef = useContext(NavigationContainerRefContext);
    const navigator = useContext(NavigationContext);

    useEffect(() => {
        if (!browser || !navigationContainerRef || !navigator) {
            return;
        }
        const unsubscribeNavigationFocus = navigator.addListener('focus', () => {
            setHasNavigatedAway(false);
            if (!isReduceMotionEnabled) {
                animationRef.current?.play();
            }
        });
        return unsubscribeNavigationFocus;
    }, [browser, navigationContainerRef, navigator, isReduceMotionEnabled]);

    useEffect(() => {
        if (!browser || !navigationContainerRef || !navigator) {
            return;
        }
        const unsubscribeNavigationBlur = navigator.addListener('blur', () => {
            const state = navigationContainerRef.getRootState();
            const targetRouteName = state?.routes?.[state?.index ?? 0]?.name;
            if (!isSideModalNavigator(targetRouteName) || isMobile()) {
                setHasNavigatedAway(true);
            }
        });
        return unsubscribeNavigationBlur;
    }, [browser, navigationContainerRef, navigator]);

    // If user is being navigated away, let pause the animation to prevent memory leak.
    // see issue: https://github.com/Expensify/App/issues/36645
    useEffect(() => {
        if (!animationRef.current || !hasNavigatedAway) {
            return;
        }
        animationRef?.current?.pause();
    }, [hasNavigatedAway]);

    // If the page navigates to another screen, the image fails to load, app is in background state, animation file isn't ready, or the splash screen isn't hidden yet,
    // we'll just render an empty view as the fallback to prevent
    // 1. heavy rendering, see issues: https://github.com/Expensify/App/issues/34696 and https://github.com/Expensify/App/issues/47273
    // 2. lag on react navigation transitions, see issue: https://github.com/Expensify/App/issues/44812
    if (
        isError ||
        appState.isBackground ||
        !animationFile ||
        hasNavigatedAway ||
        splashScreenState !== CONST.BOOT_SPLASH_STATE.HIDDEN ||
        (!isInteractionComplete && shouldWaitForTransitions)
    ) {
        return (
            <View
                style={[aspectRatioStyle, props.style]}
                testID={CONST.LOTTIE_VIEW_TEST_ID}
            />
        );
    }

    return (
        <LottieView
            {...props}
            source={animationFile}
            key={`${hasNavigatedAway}`}
            ref={(newRef) => {
                animationRef.current = newRef;
                if (typeof ref === 'function') {
                    ref(newRef);
                } else if (ref && 'current' in ref) {
                    // Forwarding the LottieView ref onto the caller-provided RefObject requires mutating `.current`.
                    // eslint-disable-next-line no-param-reassign
                    ref.current = newRef;
                }
            }}
            autoPlay={props.autoPlay && !isReduceMotionEnabled}
            style={[aspectRatioStyle, props.style]}
            webStyle={{...aspectRatioStyle, ...webStyle}}
            onAnimationFailure={() => setIsError(true)}
            testID={CONST.LOTTIE_VIEW_TEST_ID}
        />
    );
}

export default Lottie;
