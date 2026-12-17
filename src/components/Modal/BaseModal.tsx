import ColorSchemeWrapper from '@components/ColorSchemeWrapper';
import FSClassContext from '@components/FSClassView/FSClassContext';
import HorizontalSafeAreaContext, {HORIZONTAL_SAFE_AREA_PLACEMENT} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import NavigationBar from '@components/NavigationBar';
import {PressableWithoutFeedback} from '@components/Pressable';
import RHPResizeHandle from '@components/RHPResizeHandle';
import ScreenWrapperOfflineIndicatorContext from '@components/ScreenWrapper/ScreenWrapperOfflineIndicatorContext';
import ScreenWrapperTopInsetHeaderContext from '@components/ScreenWrapper/ScreenWrapperTopInsetHeaderContext';
import {getTopInsetHeaderContextValue, useTopInsetHeaderRequests} from '@components/ScreenWrapper/useTopInsetHeaderContextValue';
import ScrollView from '@components/ScrollView';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useKeyboardState from '@hooks/useKeyboardState';
import useLocalize from '@hooks/useLocalize';
import usePrevious from '@hooks/usePrevious';
import useRecordModalForFrameDrops from '@hooks/useRecordModalForFrameDrops';
import useResizableSingleRHP from '@hooks/useResizableSingleRHP';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useSidePanelState from '@hooks/useSidePanelState';
import useSingleRHPWidth from '@hooks/useSingleRHPWidth';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import {canUseTouchScreen as canUseTouchScreenCheck} from '@libs/DeviceCapabilities';
import getHadTabNavigation from '@libs/hadTabNavigation';
import isHTMLElement from '@libs/isHTMLElement';
import NarrowPaneContext from '@libs/Navigation/AppNavigator/Navigators/NarrowPaneContext';
import Overlay from '@libs/Navigation/AppNavigator/Navigators/Overlay';
import Navigation from '@libs/Navigation/Navigation';
import suppressFocusRing from '@libs/suppressFocusRing';

import variables from '@styles/variables';

import {areAllModalsHidden, closeTop, onModalDidClose, setCloseModal, setModalCovering, setModalVisibility, willAlertModalBecomeVisible} from '@userActions/Modal';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {GestureResponderEvent, LayoutChangeEvent} from 'react-native';

import React, {useContext, useEffect, useRef, useState} from 'react';
// Animated required for side panel navigation
// eslint-disable-next-line no-restricted-imports
import {Animated, View} from 'react-native';

import type BaseModalProps from './types';

import ModalContext from './ModalContext';
import ReanimatedModal from './ReanimatedModal';

function BaseModal({
    isVisible,
    onClose,
    shouldSetModalVisibility = true,
    shouldTreatModalAsCovering,
    onModalHide = () => {},
    type,
    popoverAnchorPosition = {},
    innerContainerStyle = {},
    outerStyle,
    onModalShow = () => {},
    onModalWillShow,
    onModalWillHide,
    fullscreen = true,
    animationIn,
    animationOut,
    hideModalContentWhileAnimating = false,
    animationInTiming,
    animationOutTiming,
    animationInDelay,
    statusBarTranslucent = true,
    navigationBarTranslucent = true,
    onLayout,
    avoidKeyboard = false,
    children,
    shouldUseCustomBackdrop = false,
    onBackdropPress,
    modalId,
    shouldEnableNewFocusManagement = false,
    shouldReturnFocus,
    launcherRef,
    restoreFocusType,
    shouldUseModalPaddingStyle = true,
    initialFocus = false,
    swipeThreshold = 150,
    swipeDirection,
    shouldPreventScrollOnFocus = false,
    shouldDeactivateFocusTrapOnOutsideInteraction = true,
    enableEdgeToEdgeBottomSafeAreaPadding,
    shouldApplySidePanelOffset: shouldApplySidePanelOffsetProp,
    hasBackdrop,
    backdropOpacity,
    shouldDisableBottomSafeAreaPadding = false,
    shouldIgnoreBackHandlerDuringTransition = false,
    forwardedFSClass = CONST.FULLSTORY.CLASS.UNMASK,
    ref,
    shouldDisplayBelowModals = false,
    shouldKeepRightDockedBackdropInNarrowPane = false,
    shouldShowBackdrop = false,
    shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode = true,
    shouldLimitHeightIfBottomDockedInLandscapeMode = true,
}: BaseModalProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {windowWidth, windowHeight} = useWindowDimensions();
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to apply correct modal width
    const canUseTouchScreen = canUseTouchScreenCheck();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, shouldUseNarrowLayout, isInNarrowPaneModal, isInLandscapeMode} = useResponsiveLayout();

    const {sidePanelOffset} = useSidePanelState();

    // This prop does not have a default value, because React Compiler throws an internal error if this is provided as a default value.
    const shouldApplySidePanelOffset = shouldApplySidePanelOffsetProp ?? type === CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED;
    const isModalCovering = shouldTreatModalAsCovering ?? (type !== CONST.MODAL.MODAL_TYPE.POPOVER && type !== CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED);
    const sidePanelAnimatedStyle = shouldApplySidePanelOffset && !isSmallScreenWidth ? {transform: [{translateX: Animated.multiply(sidePanelOffset.current, -1)}]} : undefined;
    const keyboardStateContextValue = useKeyboardState();

    const [modalOverlapsWithTopSafeArea, setModalOverlapsWithTopSafeArea] = useState(false);
    const [modalHeight, setModalHeight] = useState(0);

    const insets = useSafeAreaInsets();
    const hasVerticalBar = useHasVerticalBar();
    const topInsetHeaderRequests = useTopInsetHeaderRequests();

    const shouldCallHideModalOnUnmount = useRef(false);
    const hideModalCallbackRef = useRef<(callHideCallback: boolean) => void>(undefined);
    const bottomDockedDismissButtonRef = useRef<ComponentRef<typeof View>>(null);
    const dismissFocusRingCleanupRef = useRef<(() => void) | undefined>(undefined);
    const [fallbackModalID] = useState(() => ComposerFocusManager.getId());
    const coveringModalID = fallbackModalID;
    // On Android the hide callback fires from the reanimated exit-animation snapshot taken when the close began,
    // so it closes over that render's isVisible. Read the current value through a ref instead, or a reopen during
    // the exit would be misread as still closed and its covering entry cleared.
    const isVisibleRef = useRef(isVisible);

    const wasVisible = usePrevious(isVisible);

    const uniqueModalId = modalId ?? fallbackModalID;
    const saveFocusState = () => {
        if (shouldEnableNewFocusManagement) {
            ComposerFocusManager.saveFocusState(uniqueModalId);
        }
        ComposerFocusManager.resetReadyToFocus(uniqueModalId);
    };
    /**
     * Hides modal
     * @param callHideCallback - Should we call the onModalHide callback
     */
    const hideModal = (callHideCallback = true) => {
        shouldCallHideModalOnUnmount.current = false;
        willAlertModalBecomeVisible(false);
        if (areAllModalsHidden()) {
            if (shouldSetModalVisibility && !Navigation.isTopmostRouteModalScreen()) {
                setModalVisibility(false);
            }
        }
        if (callHideCallback) {
            onModalHide();
        }
        onModalDidClose();
        ComposerFocusManager.refocusAfterModalFullyClosed(uniqueModalId, restoreFocusType);
    };

    const handleDismissModal = () => {
        ComposerFocusManager.setReadyToFocus(uniqueModalId);
    };

    useEffect(() => {
        let removeOnCloseListener: () => void;
        if (isVisible) {
            shouldCallHideModalOnUnmount.current = true;
            setModalCovering(coveringModalID, isModalCovering);
            willAlertModalBecomeVisible(true, type === CONST.MODAL.MODAL_TYPE.POPOVER || type === CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED);
            // To handle closing any modal already visible when this modal is mounted, i.e. PopoverReportActionContextMenu
            if (onClose) {
                removeOnCloseListener = setCloseModal(onClose);
            }
        }

        // When the modal becomes not visible, run dismiss logic to setReadyToFocus after it fully closes.
        if (!isVisible && wasVisible) {
            handleDismissModal();
        }

        return () => {
            if (!removeOnCloseListener) {
                return;
            }
            removeOnCloseListener();
        };
    }, [isVisible, wasVisible, onClose, type, isModalCovering, handleDismissModal, coveringModalID]);

    const hideModalOnUnmount = (callHideCallback: boolean) => {
        // Unmounting while visible skips the dismiss effect, so resolve the ready-to-focus promise here or delayed composer focus waits on it forever.
        handleDismissModal();
        hideModal(callHideCallback);
    };

    useEffect(() => {
        hideModalCallbackRef.current = hideModalOnUnmount;
    }, [hideModalOnUnmount]);

    useEffect(() => {
        isVisibleRef.current = isVisible;
    }, [isVisible]);

    useRecordModalForFrameDrops(isVisible, type);

    // The covering entry must not outlive the component, whatever path unmounts it.
    useEffect(() => () => setModalCovering(coveringModalID, false), [coveringModalID]);

    useEffect(
        () => () => {
            if (!shouldCallHideModalOnUnmount.current) {
                return;
            }
            hideModalCallbackRef.current?.(true);
        },

        [],
    );

    const handleShowModal = () => {
        if (shouldSetModalVisibility) {
            setModalVisibility(true, type);
        }
        onModalShow();
    };

    const handleBackdropPress = (e?: GestureResponderEvent | KeyboardEvent) => {
        if (e && 'key' in e && e.key === CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey) {
            return;
        }

        if (onBackdropPress) {
            onBackdropPress();
        } else {
            onClose?.();
        }
    };

    // Checks if modal overlaps with topSafeArea. Used to offset tall bottom docked modals with keyboard.
    // Only a modal that avoids the keyboard is lifted by it. One that doesn't stays put, so the margin would only grow
    // its wrapper over the backdrop above it, where it swallows the taps meant to dismiss the modal.
    useEffect(() => {
        if (type !== CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED || !canUseTouchScreen || !isSmallScreenWidth || !avoidKeyboard) {
            setModalOverlapsWithTopSafeArea(false);
            return;
        }
        const {paddingTop} = StyleUtils.getPlatformSafeAreaPadding(insets);
        const availableHeight = windowHeight - modalHeight - keyboardStateContextValue.keyboardActiveHeight - paddingTop;
        setModalOverlapsWithTopSafeArea((keyboardStateContextValue.isKeyboardAnimatingRef.current || keyboardStateContextValue.isKeyboardActive) && Math.floor(availableHeight) <= 0);
    }, [
        StyleUtils,
        insets,
        keyboardStateContextValue.isKeyboardActive,
        keyboardStateContextValue.isKeyboardAnimatingRef,
        keyboardStateContextValue.keyboardActiveHeight,
        modalHeight,
        type,
        windowHeight,
        modalOverlapsWithTopSafeArea,
        canUseTouchScreen,
        isSmallScreenWidth,
        avoidKeyboard,
    ]);

    const onViewLayout = (e: LayoutChangeEvent) => {
        setModalHeight(e.nativeEvent.layout.height);
    };

    const {isInNarrowPane} = useContext(NarrowPaneContext);

    // A right docked modal opened from inside the RHP sits on the RHP's own card, so it must not dim it or add a second shadow.
    const isStackedOnRHP = type === CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED && !isSmallScreenWidth && (isInNarrowPane || isInNarrowPaneModal) && !shouldKeepRightDockedBackdropInNarrowPane;
    const {isResizable: isResizableSingleRHP} = useResizableSingleRHP();
    const {width: singleRHPWidth} = useSingleRHPWidth();
    const stackedResizableRHPWidth = isStackedOnRHP && isResizableSingleRHP ? singleRHPWidth : undefined;

    const {
        modalStyle,
        modalContainerStyle,
        animationIn: modalStyleAnimationIn,
        animationOut: modalStyleAnimationOut,
        shouldAddTopSafeAreaMargin,
        shouldAddBottomSafeAreaMargin,
        shouldAddTopSafeAreaPadding,
        shouldAddBottomSafeAreaPadding,
        shouldAddSideSafeAreaPadding,
        hideBackdrop,
    } = StyleUtils.getModalStyles({
        type,
        windowDimensions: {
            windowWidth,
            windowHeight,
            isSmallScreenWidth,
            shouldUseNarrowLayout,
            isInLandscapeMode,
        },
        popoverAnchorPosition,
        innerContainerStyle,
        outerStyle,
        shouldUseModalPaddingStyle,
        safeAreaOptions: {
            modalOverlapsWithTopSafeArea,
            shouldDisableBottomSafeAreaPadding: !!shouldDisableBottomSafeAreaPadding,
        },
        enableEdgeToEdgeBottomSafeAreaPadding,
        shouldDisplayBelowModals,
        isStackedOnRHP,
        stackedResizableRHPWidth,
    });

    // When the `enableEdgeToEdgeBottomSafeAreaPadding` prop is explicitly set, we enable edge-to-edge mode.
    const isUsingEdgeToEdgeMode = enableEdgeToEdgeBottomSafeAreaPadding !== undefined;

    // A modal that pads the top inset itself, instead of a ScreenWrapper inside it, gives the inset to its first header the way
    // a screen does, so the header sits beside the status ring like the header of the screen the modal opened from.
    const {isHeaderInTopInset, topInsetHeaderContextValue} = getTopInsetHeaderContextValue(topInsetHeaderRequests, shouldUseModalPaddingStyle && shouldAddTopSafeAreaPadding);

    const paddings = StyleUtils.getModalPaddingStyles({
        shouldAddBottomSafeAreaMargin,
        shouldAddTopSafeAreaMargin,
        // enableEdgeToEdgeBottomSafeAreaPadding is used as a temporary solution to disable safe area bottom spacing on modals, to allow edge-to-edge content
        shouldAddBottomSafeAreaPadding: !isUsingEdgeToEdgeMode && (!avoidKeyboard || !keyboardStateContextValue.isKeyboardActive) && shouldAddBottomSafeAreaPadding,
        shouldAddTopSafeAreaPadding: shouldAddTopSafeAreaPadding && !isHeaderInTopInset,
        modalContainerStyle,
        insets,
        shouldAddSideSafeAreaPadding,
        hasVerticalBar,
    });
    const modalPaddingStyles = shouldUseModalPaddingStyle ? paddings : {paddingLeft: paddings.paddingLeft, paddingRight: paddings.paddingRight};

    const isFullWidthNarrowSheet =
        (type === CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED || type === CONST.MODAL.MODAL_TYPE.CENTERED_SWIPEABLE_TO_RIGHT) && isSmallScreenWidth && !shouldKeepRightDockedBackdropInNarrowPane;
    // A right docked sheet floats like the RHP on wide web, so it dims the page as lightly as the RHP does.
    const rightDockedBackdropOpacity = type === CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED && !isSmallScreenWidth ? variables.rhpOverlayOpacity : undefined;
    const backdropOpacityAdjusted =
        !shouldShowBackdrop && (hideBackdrop || isStackedOnRHP || isFullWidthNarrowSheet) // full-width narrow sheets (RHP-like) shouldn't dim a backdrop behind them
            ? 0
            : (backdropOpacity ?? rightDockedBackdropOpacity);

    const dragArea = type === CONST.MODAL.MODAL_TYPE.CENTERED || type === CONST.MODAL.MODAL_TYPE.CENTERED_UNSWIPEABLE ? undefined : false;

    const isBottomDockedModalInLandscapeMode = type === CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED && isInLandscapeMode;

    const shouldWrapChildrenInScrollView = shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode && isBottomDockedModalInLandscapeMode;

    const modalContextValue = {
        activeModalType: isVisible ? type : undefined,
        isContentWrappedInScrollView: shouldWrapChildrenInScrollView,
        default: false,
    };

    const shouldShowBottomDockedDismissButton = isSmallScreenWidth && type === CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED && !!(onBackdropPress ?? onClose);

    useEffect(
        () => () => {
            dismissFocusRingCleanupRef.current?.();
            dismissFocusRingCleanupRef.current = undefined;
        },
        [isVisible, shouldShowBottomDockedDismissButton],
    );

    // `bottomDockedDismissButtonRef.current` can be `null` by the time focus-trap reads `initialFocus` (the read is
    // deferred via setTimeout) — e.g. the sheet was dismissed quickly, or a layout change flipped `shouldShowBottomDockedDismissButton`
    // and unmounted the button. focus-trap throws on a `null` (vs `false`) initial focus, so coerce it to `false` ("no initial focus").
    const modalInitialFocus = shouldShowBottomDockedDismissButton
        ? () => {
              dismissFocusRingCleanupRef.current?.();
              dismissFocusRingCleanupRef.current = undefined;
              const dismissButton = bottomDockedDismissButtonRef.current;
              if (isHTMLElement(dismissButton) && !getHadTabNavigation()) {
                  dismissFocusRingCleanupRef.current = suppressFocusRing(dismissButton);
              }
              return dismissButton ?? false;
          }
        : initialFocus;

    return (
        <ModalContext.Provider value={modalContextValue}>
            <ScreenWrapperOfflineIndicatorContext.Provider value={{}}>
                <View
                    // this is a workaround for modal not being visible on the new arch in some cases
                    // it's necessary to have a non-collapsible view as a parent of the modal to prevent
                    // a conflict between RN core and Reanimated shadow tree operations
                    // position absolute is needed to prevent the view from interfering with flex layout
                    collapsable={false}
                    style={[styles.pAbsolute, {zIndex: 1}]}
                >
                    <ReanimatedModal
                        dataSet={{dragArea}}
                        // Prevent the parent element to capture a click. This is useful when the modal component is put inside a pressable.
                        onClick={(e) => e.stopPropagation()}
                        onBackdropPress={handleBackdropPress}
                        // Note: Escape key on web will trigger onBackButtonPress callback
                        onBackButtonPress={closeTop}
                        onModalShow={handleShowModal}
                        onModalHide={() => {
                            // A hide callback can fire after this modal was already asked to re-show (the interrupted
                            // close completes first); only a hide for a modal that is staying closed clears its
                            // covering entry, so the marketing window cannot appear over a reopened modal.
                            if (!isVisibleRef.current) {
                                setModalCovering(coveringModalID, false);
                            }
                            hideModal();
                        }}
                        onModalWillShow={() => {
                            saveFocusState();
                            onModalWillShow?.();
                        }}
                        onModalWillHide={() => {
                            // Reset willAlertModalBecomeVisible when modal is about to hide
                            // This ensures it's cleared before any other components check its value
                            if (areAllModalsHidden()) {
                                willAlertModalBecomeVisible(false);
                            }
                            onModalWillHide?.();
                        }}
                        onDismiss={handleDismissModal}
                        onSwipeComplete={onClose}
                        swipeDirection={swipeDirection}
                        shouldPreventScrollOnFocus={shouldPreventScrollOnFocus}
                        shouldDeactivateFocusTrapOnOutsideInteraction={shouldDeactivateFocusTrapOnOutsideInteraction}
                        initialFocus={modalInitialFocus}
                        swipeThreshold={swipeThreshold}
                        isVisible={isVisible}
                        backdropColor={theme.overlay}
                        backdropOpacity={backdropOpacityAdjusted}
                        backdropTransitionOutTiming={0}
                        hasBackdrop={hasBackdrop ?? fullscreen}
                        coverScreen={fullscreen}
                        style={modalStyle}
                        deviceHeight={windowHeight}
                        deviceWidth={windowWidth}
                        animationIn={animationIn ?? modalStyleAnimationIn}
                        animationInTiming={animationInTiming}
                        animationInDelay={animationInDelay}
                        animationOut={animationOut ?? modalStyleAnimationOut}
                        animationOutTiming={animationOutTiming}
                        hideModalContentWhileAnimating={hideModalContentWhileAnimating}
                        statusBarTranslucent={statusBarTranslucent}
                        navigationBarTranslucent={navigationBarTranslucent}
                        onLayout={onLayout}
                        avoidKeyboard={avoidKeyboard}
                        customBackdrop={shouldUseCustomBackdrop ? <Overlay onPress={handleBackdropPress} /> : undefined}
                        type={type}
                        shouldIgnoreBackHandlerDuringTransition={shouldIgnoreBackHandlerDuringTransition}
                        shouldEnableNewFocusManagement={shouldEnableNewFocusManagement}
                        supportedOrientations={['portrait', 'portrait-upside-down', 'landscape', 'landscape-left', 'landscape-right']}
                        shouldReturnFocus={shouldReturnFocus}
                        launcherRef={launcherRef}
                    >
                        <Animated.View
                            onLayout={onViewLayout}
                            style={[
                                styles.defaultModalContainer,
                                modalContainerStyle,
                                modalPaddingStyles,
                                !isVisible && styles.pointerEventsNone,
                                sidePanelAnimatedStyle,
                                isBottomDockedModalInLandscapeMode &&
                                    shouldLimitHeightIfBottomDockedInLandscapeMode && {maxHeight: windowHeight * CONST.MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO_LANDSCAPE_MODE},
                            ]}
                            ref={ref}
                            fsClass={forwardedFSClass}
                        >
                            {shouldShowBottomDockedDismissButton && (
                                <PressableWithoutFeedback
                                    ref={bottomDockedDismissButtonRef}
                                    onPress={handleBackdropPress}
                                    onKeyDown={(event) => {
                                        // A one-control focus trap can wrap Tab back to Dismiss without firing blur.
                                        if (event.nativeEvent.key !== CONST.KEYBOARD_SHORTCUTS.TAB.shortcutKey) {
                                            return;
                                        }
                                        dismissFocusRingCleanupRef.current?.();
                                        dismissFocusRingCleanupRef.current = undefined;
                                    }}
                                    role={CONST.ROLE.BUTTON}
                                    accessibilityRole={CONST.ROLE.BUTTON}
                                    accessibilityLabel={translate('common.dismiss')}
                                    sentryLabel={CONST.SENTRY_LABEL.MODAL.DISMISS_DIALOG}
                                    style={styles.bottomDockedModalDismissButton}
                                >
                                    <View />
                                </PressableWithoutFeedback>
                            )}
                            <FSClassContext.Provider value={forwardedFSClass}>
                                <HorizontalSafeAreaContext.Provider value={HORIZONTAL_SAFE_AREA_PLACEMENT.BOX}>
                                    {/* A header in the modal must not take the top inset over from the screen behind it, which keeps its own padding.
                                        A ScreenWrapper inside the modal that pads the top inset itself provides this context again for its own header. */}
                                    <ScreenWrapperTopInsetHeaderContext.Provider value={topInsetHeaderContextValue}>
                                        <ColorSchemeWrapper>{shouldWrapChildrenInScrollView ? <ScrollView>{children}</ScrollView> : children}</ColorSchemeWrapper>
                                    </ScreenWrapperTopInsetHeaderContext.Provider>
                                </HorizontalSafeAreaContext.Provider>
                            </FSClassContext.Provider>
                        </Animated.View>
                        {stackedResizableRHPWidth !== undefined && isVisible && (
                            // Shifts with the card when the Side Panel opens, since the handle straddles the card's edge.
                            <Animated.View
                                pointerEvents="box-none"
                                style={[styles.fullScreen, sidePanelAnimatedStyle]}
                            >
                                <RHPResizeHandle />
                            </Animated.View>
                        )}
                        {!keyboardStateContextValue?.isKeyboardActive && <NavigationBar />}
                    </ReanimatedModal>
                </View>
            </ScreenWrapperOfflineIndicatorContext.Provider>
        </ModalContext.Provider>
    );
}

export default BaseModal;
