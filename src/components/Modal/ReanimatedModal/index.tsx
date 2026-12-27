import {ModalLabelProvider} from '@components/DialogLabelContext';
import FocusTrapForModal from '@components/FocusTrap/FocusTrapForModal';
import KeyboardAvoidingView from '@components/KeyboardAvoidingView';
import ModalVerticalBar from '@components/Modal/ModalVerticalBar';

import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import getPlatform from '@libs/getPlatform';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {TransitionHandle} from '@libs/Navigation/TransitionTracker';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {WebKeyboardEvent} from '@src/types/utils/PlatformTypes';

import type {ComponentRef} from 'react';
import type {EventSubscription, ViewStyle} from 'react-native';

import noop from 'lodash/noop';
import React, {useEffect, useId, useRef, useState} from 'react';
import {BackHandler, Modal, StyleSheet, View} from 'react-native';
import {LayoutAnimationConfig} from 'react-native-reanimated';

import type ReanimatedModalProps from './types';

import Backdrop from './Backdrop';
import Container from './Container';

function ReanimatedModal({
    testID,
    animationInDelay,
    animationInTiming = CONST.MODAL.ANIMATION_TIMING.DEFAULT_IN,
    animationOutTiming = CONST.MODAL.ANIMATION_TIMING.DEFAULT_OUT,
    animationIn = 'fadeIn',
    animationOut = 'fadeOut',
    avoidKeyboard = false,
    coverScreen = true,
    children,
    hasBackdrop = true,
    backdropColor = 'black',
    backdropOpacity = variables.overlayOpacity,
    customBackdrop = null,
    isVisible = false,
    onModalWillShow = noop,
    onModalShow = noop,
    onModalWillHide = noop,
    onModalHide = noop,
    onDismiss,
    onBackdropPress = noop,
    onBackButtonPress = noop,
    style,
    type,
    statusBarTranslucent = false,
    onSwipeComplete,
    swipeDirection,
    swipeThreshold,
    shouldPreventScrollOnFocus,
    shouldDeactivateFocusTrapOnOutsideInteraction,
    initialFocus,
    shouldIgnoreBackHandlerDuringTransition = false,
    shouldEnableNewFocusManagement,
    shouldReturnFocus,
    launcherRef,
    accessibilityLabel,
    ...props
}: ReanimatedModalProps) {
    const [isVisibleState, setIsVisibleState] = useState(isVisible);
    const [isContainerOpen, setIsContainerOpen] = useState(false);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const {windowWidth, windowHeight} = useWindowDimensions();

    const backHandlerListener = useRef<EventSubscription | null>(null);
    const transitionHandleRef = useRef<TransitionHandle | null>(null);
    const containerRef = useRef<ComponentRef<typeof View> | null>(null);
    const titleID = useId();

    const styles = useThemeStyles();

    const onBackButtonPressHandler = () => {
        if (shouldIgnoreBackHandlerDuringTransition && isTransitioning) {
            return false;
        }
        if (isVisibleState) {
            onBackButtonPress();
            return true;
        }
        return false;
    };

    const handleEscape = (e: WebKeyboardEvent) => {
        if (e.key !== 'Escape' || onBackButtonPressHandler() !== true) {
            return;
        }
        e.stopImmediatePropagation();
    };

    useEffect(() => {
        if (getPlatform() === CONST.PLATFORM.WEB) {
            document.body.addEventListener('keyup', handleEscape, {capture: true});
        } else {
            backHandlerListener.current = BackHandler.addEventListener('hardwareBackPress', onBackButtonPressHandler);
        }

        return () => {
            if (getPlatform() === CONST.PLATFORM.WEB) {
                document.body.removeEventListener('keyup', handleEscape, {capture: true});
            } else {
                backHandlerListener.current?.remove();
            }
        };
    }, [handleEscape, onBackButtonPressHandler]);

    useEffect(
        () => () => {
            if (transitionHandleRef.current) {
                TransitionTracker.endTransition(transitionHandleRef.current);
                transitionHandleRef.current = null;
            }

            setIsVisibleState(false);
            setIsContainerOpen(false);
        },

        [],
    );

    useEffect(() => {
        if (isVisible && !isContainerOpen && !isTransitioning) {
            transitionHandleRef.current = TransitionTracker.startTransition();
            onModalWillShow();

            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsVisibleState(true);
            setIsTransitioning(true);
        } else if (!isVisible && isContainerOpen && !isTransitioning) {
            transitionHandleRef.current = TransitionTracker.startTransition();
            onModalWillHide();

            // Only drop focus that is inside this modal, because its content is about to unmount. By now the focus trap may
            // have already returned focus to the launcher that opened us, which sits outside; blurring that would
            // silently undo the return (visible on Escape, where focus-trap deactivates before we close).
            // The containment test lives in the web implementation: this file also runs on native, where `HTMLElement`
            // and `document` are undeclared and referencing them throws.
            blurActiveElement(containerRef.current);
            setIsVisibleState(false);
            setIsTransitioning(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isVisible, isContainerOpen, isTransitioning]);

    const backdropStyle: ViewStyle = {width: windowWidth, height: windowHeight, backgroundColor: backdropColor};

    const onOpenCallBack = () => {
        setIsTransitioning(false);
        setIsContainerOpen(true);
        if (transitionHandleRef.current) {
            TransitionTracker.endTransition(transitionHandleRef.current);
            transitionHandleRef.current = null;
        }
        onModalShow();
    };

    const onCloseCallBack = () => {
        setIsTransitioning(false);
        setIsContainerOpen(false);
        if (transitionHandleRef.current) {
            TransitionTracker.endTransition(transitionHandleRef.current);
            transitionHandleRef.current = null;
        }

        // Because on Android, the Modal's onDismiss callback does not work reliably. There's a reported issue at:
        // https://stackoverflow.com/questions/58937956/react-native-modal-ondismiss-not-invoked
        // Therefore, we manually call onModalHide() here for Android.
        if (getPlatform() === CONST.PLATFORM.ANDROID) {
            onModalHide();
        }
    };

    const modalStyle = {zIndex: StyleSheet.flatten(style)?.zIndex};

    const containerView = (
        <Container
            ref={containerRef}
            pointerEvents="box-none"
            animationInTiming={animationInTiming}
            animationOutTiming={animationOutTiming}
            animationInDelay={animationInDelay}
            onOpenCallBack={onOpenCallBack}
            onCloseCallBack={onCloseCallBack}
            animationIn={animationIn}
            animationOut={animationOut}
            style={style}
            type={type}
            onSwipeComplete={onSwipeComplete}
            swipeDirection={swipeDirection}
        >
            <ModalLabelProvider
                containerRef={containerRef}
                titleID={titleID}
            >
                {children}
            </ModalLabelProvider>
        </Container>
    );

    const backdropView = (
        <Backdrop
            isBackdropVisible={isVisible}
            style={backdropStyle}
            customBackdrop={customBackdrop}
            onBackdropPress={onBackdropPress}
            animationInTiming={animationInTiming}
            animationOutTiming={animationOutTiming}
            animationInDelay={animationInDelay}
            backdropOpacity={backdropOpacity}
        />
    );

    if (!coverScreen && isVisibleState) {
        return (
            <View
                pointerEvents="box-none"
                style={[styles.modalBackdrop, styles.modalContainerBox]}
            >
                {hasBackdrop && backdropView}
                {containerView}
            </View>
        );
    }
    const isBackdropMounted = isVisibleState || ((isTransitioning || isContainerOpen !== isVisibleState) && getPlatform() === CONST.PLATFORM.WEB);
    const modalVisibility = isVisibleState || isTransitioning || isContainerOpen !== isVisibleState;
    return (
        <LayoutAnimationConfig skipExiting={getPlatform() !== CONST.PLATFORM.WEB}>
            <Modal
                transparent
                animationType="none"
                visible={modalVisibility}
                onRequestClose={() => {
                    onBackButtonPressHandler();
                }}
                statusBarTranslucent={statusBarTranslucent}
                testID={testID}
                onDismiss={() => {
                    onDismiss?.();
                    if (getPlatform() !== CONST.PLATFORM.ANDROID) {
                        onModalHide();
                    }
                }}
                style={modalStyle}
                accessibilityLabel={accessibilityLabel}
                aria-labelledby={accessibilityLabel ? undefined : titleID}
                {...props}
            >
                <ModalVerticalBar isClosing={!isVisibleState}>
                    {isBackdropMounted && hasBackdrop && backdropView}
                    {avoidKeyboard ? (
                        <KeyboardAvoidingView
                            behavior="padding"
                            pointerEvents="box-none"
                            style={[style, styles.m0]}
                        >
                            {isVisibleState && containerView}
                        </KeyboardAvoidingView>
                    ) : (
                        <FocusTrapForModal
                            active={modalVisibility}
                            initialFocus={initialFocus}
                            shouldReturnFocus={shouldReturnFocus ?? !shouldEnableNewFocusManagement}
                            shouldPreventScroll={shouldPreventScrollOnFocus}
                            shouldDeactivateOnOutsideInteraction={shouldDeactivateFocusTrapOnOutsideInteraction}
                            launcherRef={launcherRef}
                        >
                            {isVisibleState && containerView}
                        </FocusTrapForModal>
                    )}
                </ModalVerticalBar>
            </Modal>
        </LayoutAnimationConfig>
    );
}

export default ReanimatedModal;
