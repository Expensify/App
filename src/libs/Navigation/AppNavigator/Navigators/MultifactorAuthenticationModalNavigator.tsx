import FocusTrapExtraContainersContext from '@components/FocusTrap/FocusTrapExtraContainersContext';
import {DefaultCancelConfirmModal} from '@components/MultifactorAuthentication/components/Modals';
import {useMultifactorAuthenticationInternal} from '@components/MultifactorAuthentication/Context/MultifactorAuthenticationInternalApiContext';
import type {MultifactorAuthenticationModalNavigatorInternalParamList} from '@components/MultifactorAuthentication/mfaNavigation';
import {handleInitialScreenLayout, MFA_INITIAL_SCREEN, mfaNavigationRef} from '@components/MultifactorAuthentication/mfaNavigation';
import suppressNextEscapeKeyup from '@components/MultifactorAuthentication/suppressNextEscapeKeyup';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import RHPResizeHandle from '@components/RHPResizeHandle';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelActions from '@hooks/useSidePanelActions';
import useSidePanelState from '@hooks/useSidePanelState';
import useSingleRHPWidth from '@hooks/useSingleRHPWidth';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getNavigationBaseTheme from '@libs/Navigation/getNavigationBaseTheme';
import {setIsMfaModalVisible} from '@libs/Navigation/helpers/mfaModalVisibility';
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
import Animated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

import getRHPFrameStyle from './getRHPFrameStyle';

const MFA_STATE = CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE;

const Stack = createPlatformStackNavigator<MultifactorAuthenticationModalNavigatorInternalParamList>();

const loadValidateCodePage = () => require<ReactComponentModule>('../../../../pages/MultifactorAuthentication/ValidateCodePage').default;
const loadOutcomeSuccessPage = () => require<ReactComponentModule>('../../../../pages/MultifactorAuthentication/OutcomeSuccessPage').default;
const loadOutcomeFailurePage = () => require<ReactComponentModule>('../../../../pages/MultifactorAuthentication/OutcomeFailurePage').default;
const loadPromptPage = () => require<ReactComponentModule>('../../../../pages/MultifactorAuthentication/PromptPage').default;

// Placeholder rendered as the initial route. onLayout triggers the deferred
// push so the card-style interpolator has a measured width for the slide.
function TransparentScreen() {
    return (
        <View
            testID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.INITIAL_SCREEN}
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
    const {state, requestCancel, dismissCancel, confirmCancel, notifyModalClosed} = useMultifactorAuthenticationInternal();
    const {isCancelConfirmVisible, isModalHiddenOnSuccess, modalState, scenario} = state;
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const backdropProgress = useSharedValue(0);
    const modalCardStyleInterpolator = useModalCardStyleInterpolator();
    const CancelConfirmModal = scenario?.modals.cancelConfirmation ?? DefaultCancelConfirmModal;

    const isStackReadyToMount = useAwaitSidePanelClose(modalState !== MFA_STATE.CLOSED);

    const isModalVisible = modalState !== MFA_STATE.CLOSED;
    useEffect(() => {
        if (!isModalVisible) {
            return;
        }
        setIsMfaModalVisible(true);
        return () => setIsMfaModalVisible(false);
    }, [isModalVisible]);

    // One shortcut for every MFA screen, including the transparent initial screen and the outcome screens.
    // It owns Escape until the modal is gone, so nothing underneath reacts to it while the modal is on screen.
    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.ESCAPE,
        () => {
            // The confirmation modal dismisses itself on the Escape keyup, and a closing modal has nothing left to cancel.
            if (modalState !== MFA_STATE.OPEN || isCancelConfirmVisible) {
                return;
            }
            suppressNextEscapeKeyup();
            requestCancel();
        },
        {
            captureOnInputs: true,
            shouldBubble: false,
            isActive: modalState !== MFA_STATE.CLOSED,
        },
    );

    const navigationThemeBase = getNavigationBaseTheme(theme.colorScheme);
    const navigationTheme = {
        ...navigationThemeBase,
        colors: {
            ...navigationThemeBase.colors,
            background: shouldUseNarrowLayout ? theme.appBG : 'transparent',
        },
    };

    useEffect(() => {
        if (modalState === MFA_STATE.OPEN) {
            backdropProgress.set(withTiming(1, {duration: CONST.ANIMATED_TRANSITION}));
            return;
        }
        if (modalState !== MFA_STATE.CLOSING) {
            return;
        }
        if (mfaNavigationRef.isReady() && mfaNavigationRef.canGoBack()) {
            mfaNavigationRef.dispatch(StackActions.popToTop());
        }
        // Fade out in lockstep with the screen's slide-out - same duration and easing as the close
        // spec of Animations.SLIDE_FROM_RIGHT (Animated.timing defaults to inOut(ease)). The navigator
        // unmounts on transitionEnd, so any fade longer than the slide gets cut mid-animation.
        backdropProgress.set(withTiming(0, {duration: CONST.MODAL.ANIMATION_TIMING.RHP_DURATION_OUT_WEB, easing: Easing.inOut(Easing.ease)}));

        // MODAL_CLOSED re-enters the closed state, which flips modalState to closed and unmounts this navigator.
        // If this callback is cancelled (unmount mid-close), the machine's closeFallback timer takes
        // over: it re-enters closed on its own, wiping the context and the mfaNavigation buffer.
        const handle = Navigation.runAfterUpcomingTransition(() => {
            notifyModalClosed();
        });
        return () => handle.cancel();
    }, [modalState, backdropProgress, notifyModalClosed]);

    const backdropAnimatedStyle = useAnimatedStyle(() => ({
        opacity: backdropProgress.get() * variables.rhpOverlayOpacity,
    }));

    const [resizeHandleElement, setResizeHandleElement] = useState<HTMLDivElement | null>(null);
    const {width: singleRHPWidth} = useSingleRHPWidth();
    const frameStyle = getRHPFrameStyle({styles, animatedWidth: variables.rhpWidth, singleRHPWidth, shouldUseNarrowLayout, shouldUseCenteredFrame: false});
    const slideFromWidthInterpolator = (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: {kind: 'slide-from-width'}});
    const stackContentStyle = styles.singleRHPStackBox(!shouldUseNarrowLayout);

    if (modalState === MFA_STATE.CLOSED) {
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
                        getComponent={loadOutcomeSuccessPage}
                    />
                    <Stack.Screen
                        name={SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_FAILURE}
                        getComponent={loadOutcomeFailurePage}
                    />
                </Stack.Navigator>
            </BaseNavigationContainer>
        </NavigationIndependentTree>
    );

    return (
        <View
            style={[StyleSheet.absoluteFill, styles.mfaModalNavigatorRoot, isModalHiddenOnSuccess && styles.opacity0]}
            pointerEvents={isModalHiddenOnSuccess ? 'none' : 'box-none'}
            aria-hidden={isModalHiddenOnSuccess}
        >
            {!shouldUseNarrowLayout && (
                <Animated.View style={[StyleSheet.absoluteFill, styles.overlayBackground, backdropAnimatedStyle]}>
                    <PressableWithoutFeedback
                        sentryLabel={CONST.SENTRY_LABEL.MFA_OVERLAY.BACKDROP}
                        testID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.MODAL_BACKDROP}
                        style={StyleSheet.absoluteFill}
                        onPress={requestCancel}
                        accessibilityLabel={translate('common.close')}
                        role={CONST.ROLE.BUTTON}
                        tabIndex={-1}
                    />
                </Animated.View>
            )}
            <FocusTrapExtraContainersContext.Provider value={resizeHandleElement?.parentElement ? [resizeHandleElement.parentElement] : []}>
                <View style={frameStyle}>
                    <View style={stackContentStyle}>{stack}</View>
                </View>
            </FocusTrapExtraContainersContext.Provider>
            {!shouldUseNarrowLayout && <RHPResizeHandle ref={setResizeHandleElement} />}
            <CancelConfirmModal
                isVisible={isCancelConfirmVisible}
                onConfirm={confirmCancel}
                onCancel={dismissCancel}
                confirmButtonTestID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.CANCEL_DIALOG_CONFIRM_BUTTON}
                cancelButtonTestID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.CANCEL_DIALOG_DISMISS_BUTTON}
            />
        </View>
    );
}

MultifactorAuthenticationModalNavigator.displayName = 'MultifactorAuthenticationModalNavigator';

export default MultifactorAuthenticationModalNavigator;
