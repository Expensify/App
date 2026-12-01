import FSClassContext from '@components/FSClassView/FSClassContext';
import {useInputBlurActions, useInputBlurState} from '@components/InputBlurContext';
import KeyboardAvoidingView from '@components/KeyboardAvoidingView';
import ModalContext from '@components/Modal/ModalContext';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useInitialDimensions from '@hooks/useInitialWindowDimensions';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useTackInputFocus from '@hooks/useTackInputFocus';
import useTestToolsTapResponder from '@hooks/useTestToolsTapResponder';
import useThemeStyles from '@hooks/useThemeStyles';
import useViewportOffsetTop from '@hooks/useViewportOffsetTop';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {isMobile, isMobileWebKit, isSafari} from '@libs/Browser';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import addViewportResizeListener from '@libs/VisualViewport';

import CONST from '@src/CONST';

import type {ComponentRef, ForwardedRef, ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useContext, useEffect, useState, useSyncExternalStore} from 'react';
import {Keyboard, PanResponder, View} from 'react-native';
import {KeyboardController, KeyboardEvents} from 'react-native-keyboard-controller';
import {PickerAvoidingView} from 'react-native-picker-select';

// The keyboard's visibility is read when a screen renders, not followed, so keyboard events do not re-render every mounted screen
const subscribeToNothing = () => () => {};

type ScreenWrapperContainerProps = ForwardedFSClassProps &
    React.PropsWithChildren<{
        testID: string;
        style?: StyleProp<ViewStyle>;

        /** Content to display under the offline indicator */
        bottomContent?: ReactNode;

        bottomContentStyle?: StyleProp<ViewStyle>;

        /** Whether the screen wrapper has finished the transition */
        didScreenTransitionEnd?: boolean;

        /** The behavior to pass to the KeyboardAvoidingView, requires some trial and error depending on the layout/devices used.
         *  Search 'switch(behavior)' in ./node_modules/react-native/Libraries/Components/Keyboard/KeyboardAvoidingView.js for more context */
        keyboardAvoidingViewBehavior?: 'padding' | 'height' | 'position';

        keyboardVerticalOffset?: number;

        /** Whether KeyboardAvoidingView should be enabled. Use false for screens where this functionality is not necessary */
        shouldEnableKeyboardAvoidingView?: boolean;

        /** Whether picker modal avoiding should be enabled. Should be enabled when there's a picker at the bottom of a
         *  scrollable form, gives a subtly better UX if disabled on non-scrollable screens with a submit button */
        shouldEnablePickerAvoiding?: boolean;

        /**
         * Whether the KeyboardAvoidingView should compensate for the bottom safe area padding.
         * The KeyboardAvoidingView will use a negative keyboardVerticalOffset.
         */
        shouldKeyboardOffsetBottomSafeAreaPadding?: boolean;

        /** Whether to dismiss keyboard before leaving a screen */
        shouldDismissKeyboardBeforeClose?: boolean;

        /** Whether to use the maxHeight (true) or use the 100% of the height (false) */
        shouldEnableMaxHeight?: boolean;

        /** Whether to use the minHeight. Use true for screens where the window height are changing because of Virtual Keyboard */
        shouldEnableMinHeight?: boolean;

        shouldAvoidScrollOnVirtualViewport?: boolean;

        /** Whether to use cached virtual viewport height  */
        shouldUseCachedViewportHeight?: boolean;

        includeSafeAreaPaddingBottom?: boolean;
        includePaddingTop?: boolean;
        enableEdgeToEdgeBottomSafeAreaPadding?: boolean;

        /**
         * Whether the screen is focused. (Only passed if wrapped in ScreenWrapper)
         */
        isFocused?: boolean;

        /** Whether this screen should be hidden from accessibility tree */
        shouldHideFromAccessibility?: boolean;

        ref?: ForwardedRef<ComponentRef<typeof View>>;
    }>;

function ScreenWrapperContainer({
    children,
    style,
    testID,
    bottomContent,
    bottomContentStyle: bottomContentStyleProp,
    keyboardAvoidingViewBehavior = 'padding',
    keyboardVerticalOffset,
    shouldEnableKeyboardAvoidingView = true,
    shouldEnableMaxHeight = false,
    shouldEnableMinHeight = false,
    shouldEnablePickerAvoiding = true,
    shouldDismissKeyboardBeforeClose = true,
    shouldAvoidScrollOnVirtualViewport = true,
    shouldUseCachedViewportHeight = false,
    shouldKeyboardOffsetBottomSafeAreaPadding: shouldKeyboardOffsetBottomSafeAreaPaddingProp,
    enableEdgeToEdgeBottomSafeAreaPadding,
    includePaddingTop = true,
    includeSafeAreaPaddingBottom = false,
    isFocused = true,
    shouldHideFromAccessibility = false,
    ref,
    forwardedFSClass = CONST.FULLSTORY.CLASS.UNMASK,
}: ScreenWrapperContainerProps) {
    const {windowHeight} = useWindowDimensions(shouldUseCachedViewportHeight);
    const {initialHeight} = useInitialDimensions();
    const styles = useThemeStyles();
    const maxHeight = shouldEnableMaxHeight ? windowHeight : undefined;
    const minHeight = shouldEnableMinHeight && !isSafari() ? initialHeight : undefined;
    const {isBlurred} = useInputBlurState();
    const {setIsBlurred} = useInputBlurActions();
    const isAvoidingViewportScroll = useTackInputFocus(isFocused && shouldEnableMaxHeight && shouldAvoidScrollOnVirtualViewport && isMobileWebKit());
    const viewportOffsetTop = useViewportOffsetTop();

    const isUsingEdgeToEdgeMode = enableEdgeToEdgeBottomSafeAreaPadding !== undefined;
    const shouldKeyboardOffsetBottomSafeAreaPadding = shouldKeyboardOffsetBottomSafeAreaPaddingProp ?? isUsingEdgeToEdgeMode;
    const {paddingTop, paddingBottom, unmodifiedPaddings} = useSafeAreaPaddings(isUsingEdgeToEdgeMode);

    // since Modals are drawn in separate native view hierarchy we should always add paddings
    const ignoreInsetsConsumption = !useContext(ModalContext).default;

    const paddingTopStyle: StyleProp<ViewStyle> = !includePaddingTop
        ? {}
        : {
              paddingTop: !isUsingEdgeToEdgeMode && ignoreInsetsConsumption ? unmodifiedPaddings.top : paddingTop,
          };

    const showBottomContent = isUsingEdgeToEdgeMode ? !!bottomContent : true;
    const edgeToEdgeBottomContentStyle = useBottomSafeSafeAreaPaddingStyle({addBottomSafeAreaPadding: true, addOfflineIndicatorBottomSafeAreaPadding: false});
    const shouldUseUnmodifiedPaddings = includeSafeAreaPaddingBottom && ignoreInsetsConsumption;
    const legacyBottomContentStyle: StyleProp<ViewStyle> = shouldUseUnmodifiedPaddings
        ? {
              paddingBottom: unmodifiedPaddings.bottom,
          }
        : {
              // We always need the safe area padding bottom if we're showing the offline indicator since it is bottom-docked.
              paddingBottom: includeSafeAreaPaddingBottom ? paddingBottom : undefined,
          };

    const bottomContentStyle = [isUsingEdgeToEdgeMode ? edgeToEdgeBottomContentStyle : legacyBottomContentStyle, bottomContentStyleProp];

    const testToolsTapResponder = useTestToolsTapResponder();

    // A screen that is not focused cannot be seen in most cases (a hidden bottom tab, a screen under another page), and following the keyboard there
    // would lay it out again on every frame of the keyboard's movement. One that loses focus while the keyboard is open or moving keeps following
    // it until it has closed, so it does not keep the padding it had at that moment and show it when it is focused again.
    const isKeyboardVisible = useSyncExternalStore(subscribeToNothing, KeyboardController.isVisible);
    const [isFollowingKeyboardAfterBlur, setIsFollowingKeyboardAfterBlur] = useState(false);
    const [prevIsFocused, setPrevIsFocused] = useState(isFocused);
    if (isFocused !== prevIsFocused) {
        setPrevIsFocused(isFocused);
        setIsFollowingKeyboardAfterBlur(!isFocused && isKeyboardVisible);
    }

    useEffect(() => {
        if (!isFollowingKeyboardAfterBlur) {
            return;
        }
        const subscription = KeyboardEvents.addListener('keyboardDidHide', (event) => {
            // A swipe that starts to dismiss the keyboard and is cancelled ends with the keyboard still open
            if (event.height !== 0) {
                return;
            }
            setIsFollowingKeyboardAfterBlur(false);
        });
        return () => subscription.remove();
    }, [isFollowingKeyboardAfterBlur]);

    const [keyboardDismissPanResponder] = useState(
        () =>
            PanResponder.create({
                onMoveShouldSetPanResponderCapture: (_e, gestureState) => {
                    const isHorizontalSwipe = Math.abs(gestureState.dx) > Math.abs(gestureState.dy);
                    const shouldDismissKeyboard = shouldDismissKeyboardBeforeClose && Keyboard.isVisible() && isMobile();

                    return isHorizontalSwipe && shouldDismissKeyboard;
                },
                onPanResponderGrant: Keyboard.dismiss,
            }).panHandlers,
    );

    useEffect(() => {
        /**
         * Handler to manage viewport resize events specific to Safari.
         * Disables the blur state when Safari is detected.
         */
        const handleViewportResize = () => {
            if (!isSafari()) {
                return; // Exit early if not Safari
            }
            setIsBlurred(false); // Disable blur state for Safari
        };

        // Add the viewport resize listener
        const removeResizeListener = addViewportResizeListener(handleViewportResize);

        // Cleanup function to remove the listener
        return () => {
            removeResizeListener();
        };
    }, [setIsBlurred]);

    return (
        <View
            ref={ref}
            // This style gives the background for the screens. Stack cards are transparent to make different width screens in RHP possible.
            style={[styles.flex1, styles.appBG, styles.screenWrapperContainerMinHeight(minHeight)]}
            {...testToolsTapResponder}
            testID={testID}
            fsClass={forwardedFSClass}
            tabIndex={-1}
            accessibilityElementsHidden={shouldHideFromAccessibility}
            aria-hidden={shouldHideFromAccessibility}
        >
            <View
                style={[shouldEnableMaxHeight && {marginTop: viewportOffsetTop}, style, paddingTopStyle]}
                {...keyboardDismissPanResponder}
            >
                <KeyboardAvoidingView
                    style={[styles.w100, styles.h100, !isBlurred ? {maxHeight} : undefined, isAvoidingViewportScroll ? [styles.overflowAuto, styles.overscrollBehaviorContain] : {}]}
                    behavior={keyboardAvoidingViewBehavior}
                    enabled={shouldEnableKeyboardAvoidingView && (isFocused || isFollowingKeyboardAfterBlur)}
                    // Whether the mobile offline indicator or the content in general
                    // should be offset by the bottom safe area padding when the keyboard is open.
                    shouldOffsetBottomSafeAreaPadding={shouldKeyboardOffsetBottomSafeAreaPadding}
                    keyboardVerticalOffset={keyboardVerticalOffset}
                >
                    <PickerAvoidingView
                        style={isAvoidingViewportScroll ? [styles.h100, {marginTop: 1}] : styles.flex1}
                        enabled={shouldEnablePickerAvoiding}
                    >
                        <FSClassContext.Provider value={forwardedFSClass}>{children}</FSClassContext.Provider>
                    </PickerAvoidingView>
                </KeyboardAvoidingView>
            </View>
            {showBottomContent && <View style={bottomContentStyle}>{bottomContent}</View>}
        </View>
    );
}

ScreenWrapperContainer.displayName = 'ScreenWrapperContainer';

export default ScreenWrapperContainer;
export type {ScreenWrapperContainerProps};
