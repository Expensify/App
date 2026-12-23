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

import type {LottieViewProps, LottieViewRef} from './LottieView/types';

import LottiePlaceholder from './LottiePlaceholder';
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
    // A resize can release the initial wait, but narrowing again must not restart it.
    const [isWaitingForInitialTransition, setIsWaitingForInitialTransition] = useState(!!shouldLoadAfterInteractions);
    if (isWaitingForInitialTransition && !shouldLoadAfterInteractions) {
        setIsWaitingForInitialTransition(false);
    }

    useEffect(() => {
        setAnimationFile(source.file);
    }, [setAnimationFile, source.file]);

    useEffect(() => {
        if (!isWaitingForInitialTransition) {
            return;
        }

        const handle = TransitionTracker.runAfterTransitions({
            callback: () => setIsWaitingForInitialTransition(false),
        });

        return () => {
            handle.cancel();
        };
    }, [isWaitingForInitialTransition]);

    const aspectRatioStyle = styles.aspectRatioLottie(source);
    const animationStyle = [aspectRatioStyle, props.style];
    const animationWebStyle = {...aspectRatioStyle, ...webStyle};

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
    if (isError || appState.isBackground || !animationFile || hasNavigatedAway || splashScreenState !== CONST.BOOT_SPLASH_STATE.HIDDEN || isWaitingForInitialTransition) {
        return (
            <LottiePlaceholder
                style={animationStyle}
                webStyle={animationWebStyle}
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
            style={animationStyle}
            webStyle={animationWebStyle}
            onAnimationFailure={() => setIsError(true)}
            testID={CONST.LOTTIE_VIEW_TEST_ID}
        />
    );
}

export default Lottie;
