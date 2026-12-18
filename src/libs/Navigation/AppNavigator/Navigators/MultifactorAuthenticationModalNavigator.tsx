import FocusTrapExtraContainersContext from '@components/FocusTrap/FocusTrapExtraContainersContext';
import {DefaultCancelConfirmModal} from '@components/MultifactorAuthentication/components/Modals';
import {useMultifactorAuthentication, useMultifactorAuthenticationActions, useMultifactorAuthenticationState} from '@components/MultifactorAuthentication/Context';
import type {MultifactorAuthenticationModalNavigatorInternalParamList} from '@components/MultifactorAuthentication/mfaNavigation';
import {handleInitialScreenLayout, MFA_INITIAL_SCREEN, mfaNavigationRef, resetMfaNavigation} from '@components/MultifactorAuthentication/mfaNavigation';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import RHPResizeHandle from '@components/RHPResizeHandle';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelActions from '@hooks/useSidePanelActions';
import useSidePanelState from '@hooks/useSidePanelState';
import useSingleRHPWidth from '@hooks/useSingleRHPWidth';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getNavigationBaseTheme from '@libs/Navigation/getNavigationBaseTheme';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import Animations from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import Presentation from '@libs/Navigation/PlatformStackNavigation/navigationOptions/presentation';

import enhanceCardStyleInterpolator from '@navigation/AppNavigator/enhanceCardStyleInterpolator';
import RHP_WEB_TRANSITION_SPEC from '@navigation/AppNavigator/RHPTransitionSpec';
import useModalCardStyleInterpolator from '@navigation/AppNavigator/useModalCardStyleInterpolator';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';
import type ReactComponentModule from '@src/types/utils/ReactComponentModule';

import type {StackCardInterpolationProps} from '@react-navigation/stack';

import {BaseNavigationContainer, NavigationIndependentTree, StackActions} from '@react-navigation/core';
import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

import getRHPFrameStyle from './getRHPFrameStyle';

type Phase = 'open' | 'closing' | 'closed';

const Stack = createPlatformStackNavigator<MultifactorAuthenticationModalNavigatorInternalParamList>();
const RHP_OVERLAY_OPACITY = variables.rhpOverlayOpacity;

const loadValidateCodePage = () => require<ReactComponentModule>('../../../../pages/MultifactorAuthentication/ValidateCodePage').default;
const loadOutcomePage = () => require<ReactComponentModule>('../../../../pages/MultifactorAuthentication/OutcomePage').default;
const loadPromptPage = () => require<ReactComponentModule>('../../../../pages/MultifactorAuthentication/PromptPage').default;

// Placeholder rendered as the initial route. onLayout triggers the deferred
// push so the card-style interpolator has a measured width for the slide.
function TransparentScreen() {
    return (
        <View
            style={StyleSheet.absoluteFill}
            onLayout={handleInitialScreenLayout}
        />
    );
}

TransparentScreen.displayName = 'TransparentScreen';

/**
 * Closes the SidePanel on activation and latches `true` only after the close transition ends.
 * Prevents the Stack from mounting while the parent View width is still racing.
 */
function useAwaitSidePanelClose(shouldMount: boolean): boolean {
    const {shouldHideSidePanel, isSidePanelTransitionEnded} = useSidePanelState();
    const {closeSidePanel} = useSidePanelActions();
    const [isSidePanelClosed, setIsSidePanelClosed] = useState(false);

    useEffect(() => {
        if (!shouldMount) {
            return;
        }
        closeSidePanel();
        // closeSidePanel ref is unstable; excluding it prevents the effect from firing twice per activation.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [shouldMount]);

    if (shouldMount && !isSidePanelClosed && shouldHideSidePanel && isSidePanelTransitionEnded) {
        setIsSidePanelClosed(true);
    } else if (!shouldMount && isSidePanelClosed) {
        setIsSidePanelClosed(false);
    }

    return isSidePanelClosed;
}

function MultifactorAuthenticationModalNavigator() {
    const {isAuthorizationComplete, isCancelConfirmVisible, isModalOpen, scenario} = useMultifactorAuthenticationState();
    const {requestCancel, hideCancelConfirm, confirmCancel} = useMultifactorAuthentication();
    const {dispatch} = useMultifactorAuthenticationActions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const [phase, setPhase] = useState<Phase>(isModalOpen ? 'open' : 'closed');
    const backdropProgress = useSharedValue(0);
    const modalCardStyleInterpolator = useModalCardStyleInterpolator();
    const {isOffline} = useNetwork();

    // Offline, the flow can't finish and close itself, so keep the modal visible to leave a way out
    const isModalHidden = !!scenario?.shouldHideModalOnSuccess && isAuthorizationComplete && !isOffline;
    const CancelConfirmModal = scenario?.modals.cancelConfirmation ?? DefaultCancelConfirmModal;

    const isStackReadyToMount = useAwaitSidePanelClose(phase !== 'closed');

    // 'closing' outlives isModalOpen=false so the slide-out animation can play.
    if (isModalOpen && phase !== 'open') {
        setPhase('open');
    } else if (!isModalOpen && phase === 'open') {
        setPhase('closing');
    }

    const navigationThemeBase = getNavigationBaseTheme(theme.colorScheme);
    const navigationTheme = {
        ...navigationThemeBase,
        colors: {
            ...navigationThemeBase.colors,
            background: shouldUseNarrowLayout ? theme.appBG : 'transparent',
        },
    };

    useEffect(() => {
        if (phase === 'open') {
            backdropProgress.set(withTiming(1, {duration: CONST.ANIMATED_TRANSITION}));
            return;
        }
        if (phase !== 'closing') {
            return;
        }
        if (mfaNavigationRef.isReady() && mfaNavigationRef.canGoBack()) {
            mfaNavigationRef.dispatch(StackActions.popToTop());
        }
        backdropProgress.set(withTiming(0, {duration: CONST.ANIMATED_TRANSITION}));
        const handle = Navigation.runAfterUpcomingTransition(() => {
            resetMfaNavigation();
            setPhase('closed');
            dispatch({type: 'RESET'});
        });
        return () => handle.cancel();
    }, [phase, backdropProgress, dispatch]);

    const backdropAnimatedStyle = useAnimatedStyle(() => ({
        opacity: backdropProgress.get() * RHP_OVERLAY_OPACITY,
    }));

    const [resizeHandleElement, setResizeHandleElement] = useState<HTMLDivElement | null>(null);
    const {width: singleRHPWidth} = useSingleRHPWidth();
    const frameStyle = getRHPFrameStyle({styles, animatedWidth: variables.rhpWidth, singleRHPWidth, shouldUseNarrowLayout, shouldUseCenteredFrame: false});
    const slideFromWidthInterpolator = (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: {kind: 'slide-from-width'}});
    const stackContentStyle = styles.singleRHPStackBox(!shouldUseNarrowLayout);

    if (phase === 'closed') {
        return null;
    }

    const stack = isStackReadyToMount && (
        <NavigationIndependentTree>
            <BaseNavigationContainer
                ref={mfaNavigationRef}
                theme={navigationTheme}
            >
                <Stack.Navigator
                    screenOptions={{
                        headerShown: false,
                        animationTypeForReplace: 'push',
                        animation: Animations.SLIDE_FROM_RIGHT,
                        gestureEnabled: false,
                        native: {contentStyle: styles.navigationScreenCardStyle},
                        web: {
                            presentation: Presentation.TRANSPARENT_MODAL,
                            cardOverlayEnabled: false,
                            cardStyle: styles.navigationScreenCardStyle,

                            /**
                             * Always use the Expensify modal interpolator (not just on Safari like RHP does).
                             * The MFA navigator pushes the real screen from MFA_INITIAL's onLayout callback,
                             * so when push fires, the incoming screen's measured width can still be 0.
                             * forHorizontalIOS interpolates translateX from layouts.screen.width — if width
                             * is 0 at push start, the slide range collapses to 0→0 and the screen appears
                             * via opacity only. modalCardStyleInterpolator uses a constant variables.sideBarWidth
                             * on wide layout, so the slide range is stable regardless of layout timing.
                             */
                            cardStyleInterpolator: !shouldUseNarrowLayout
                                ? enhanceCardStyleInterpolator(slideFromWidthInterpolator, {cardStyle: styles.singleRHPCardInterpolatorStyles})
                                : slideFromWidthInterpolator,
                            transitionSpec: shouldUseNarrowLayout ? undefined : RHP_WEB_TRANSITION_SPEC,
                        },
                    }}
                >
                    <Stack.Screen
                        name={MFA_INITIAL_SCREEN}
                        component={TransparentScreen}
                        options={{
                            animation: Animations.NONE,
                            native: {contentStyle: {backgroundColor: 'transparent'}},
                            web: {cardStyle: {backgroundColor: 'transparent'}},
                        }}
                    />
                    <Stack.Screen
                        name={SCREENS.MULTIFACTOR_AUTHENTICATION.VALIDATE_CODE}
                        getComponent={loadValidateCodePage}
                    />
                    <Stack.Screen
                        name={SCREENS.MULTIFACTOR_AUTHENTICATION.PROMPT}
                        getComponent={loadPromptPage}
                    />
                    <Stack.Screen
                        name={SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_SUCCESS}
                        getComponent={loadOutcomePage}
                    />
                    <Stack.Screen
                        name={SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_FAILURE}
                        getComponent={loadOutcomePage}
                    />
                </Stack.Navigator>
            </BaseNavigationContainer>
        </NavigationIndependentTree>
    );

    return (
        <View
            style={[StyleSheet.absoluteFill, styles.mfaModalNavigatorRoot, isModalHidden && styles.opacity0]}
            pointerEvents={isModalHidden ? 'none' : 'box-none'}
            aria-hidden={isModalHidden}
        >
            {!shouldUseNarrowLayout && (
                <Animated.View style={[StyleSheet.absoluteFill, styles.overlayBackground, backdropAnimatedStyle]}>
                    <PressableWithoutFeedback
                        sentryLabel={CONST.SENTRY_LABEL.MFA_OVERLAY.BACKDROP}
                        style={StyleSheet.absoluteFill}
                        onPress={requestCancel}
                        accessibilityLabel={translate('common.close')}
                        role={CONST.ROLE.BUTTON}
                        tabIndex={-1}
                    />
                </Animated.View>
            )}
            <FocusTrapExtraContainersContext.Provider value={resizeHandleElement ? [resizeHandleElement] : []}>
                <View style={frameStyle}>
                    <View style={stackContentStyle}>{stack}</View>
                </View>
            </FocusTrapExtraContainersContext.Provider>
            {!shouldUseNarrowLayout && <RHPResizeHandle ref={setResizeHandleElement} />}
            <CancelConfirmModal
                isVisible={isCancelConfirmVisible}
                onConfirm={confirmCancel}
                onCancel={hideCancelConfirm}
            />
        </View>
    );
}

MultifactorAuthenticationModalNavigator.displayName = 'MultifactorAuthenticationModalNavigator';

export default MultifactorAuthenticationModalNavigator;
