import PopoverWithMeasuredContent from '@components/PopoverWithMeasuredContent';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useKeyboardState from '@hooks/useKeyboardState';
import useOnyx from '@hooks/useOnyx';
import usePopoverPosition from '@hooks/usePopoverPosition';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useViewportOffsetTop from '@hooks/useViewportOffsetTop';
import useWindowDimensions from '@hooks/useWindowDimensions';
import useWindowHeightWhileTyping from '@hooks/useWindowHeightWhileTyping';

import getModalBottomInset from '@libs/getModalBottomInset';
import isTablet from '@libs/isTablet';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type AnchorAlignment from '@src/types/utils/AnchorAlignment';
import KeyboardUtils from '@src/utils/keyboard';

import type {ComponentRef, ReactNode, RefObject} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import {useIsFocused} from '@react-navigation/core';
import {willAlertModalBecomeVisibleSelector} from '@selectors/Modal';
import React, {useRef, useState} from 'react';
// The native driver moves the sheet without a layout commit on each keyboard update.
// eslint-disable-next-line no-restricted-imports
import {Animated, Dimensions, View} from 'react-native';
import {useKeyboardAnimation} from 'react-native-keyboard-controller';

type PopoverComponentProps = {
    isExpanded: boolean;
    closeOverlay: () => void;
    setPopoverWidth?: (width: number | undefined) => void;
};

type ButtonComponentProps = {
    onPress: () => void;
    ref: RefObject<ComponentRef<typeof View> | null>;
    isExpanded: boolean;
};

type FilterPopupButtonProps = {
    wrapperStyle?: StyleProp<ViewStyle>;
    popoverWidth?: number;
    popoverAnchorAlignment?: AnchorAlignment;
    PopoverComponent: (props: PopoverComponentProps) => ReactNode;
    renderButton: (props: ButtonComponentProps) => ReactNode;

    /** Called instead of opening the popover when device is in landscape mode */
    onLandscapePress?: () => void;

    /** Called once the popover has finished opening */
    onModalShow?: () => void;

    /** Restores focus to the button after the popover closes. */
    shouldReturnFocus?: boolean;
};

const ANCHOR_ORIGIN = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
};

function FilterPopupButton({
    popoverWidth,
    wrapperStyle,
    popoverAnchorAlignment: popoverAnchorAlignmentProp,
    PopoverComponent,
    renderButton,
    onLandscapePress,
    onModalShow,
    shouldReturnFocus,
}: FilterPopupButtonProps) {
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to distinguish RHP and narrow layout
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const isFocused = useIsFocused();
    const styles = useThemeStyles();
    const {isKeyboardActive} = useKeyboardState();
    // The style is applied inside the popover, which never renders an offline indicator, so don't reserve space for one
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: isSmallScreenWidth && !isKeyboardActive,
        addOfflineIndicatorBottomSafeAreaPadding: false,
    });
    const StyleUtils = useStyleUtils();
    const {paddingTop: safeAreaPaddingTop, paddingBottom: safeAreaPaddingBottom} = useSafeAreaPaddings(true);
    // The modal's avoidKeyboard falls short for inset windows. Lift the phone sheet on the native driver so layout commits cannot delay its keyboard updates.
    const shouldTranslateForKeyboard = isSmallScreenWidth && !isTablet();
    // The controller's height type still uses the generic AnimatedMultiplication removed in React Native 0.88.
    const keyboardAnimation: {height: ReturnType<typeof Animated.multiply>} = useKeyboardAnimation();
    const {height: keyboardOffset} = keyboardAnimation;
    const {windowHeight: currentWindowHeight} = useWindowDimensions();
    const windowHeight = useWindowHeightWhileTyping(currentWindowHeight);
    const viewportOffsetTop = useViewportOffsetTop();
    const modalWindowHeight = Dimensions.get('window').height;
    const modalBottomInset = getModalBottomInset({frameHeight: windowHeight, windowHeight: modalWindowHeight, safeAreaPaddingTop, safeAreaPaddingBottom});
    const keyboardTranslationStyle = {
        transform: [
            {
                translateY: Animated.add(keyboardOffset, safeAreaPaddingBottom + modalBottomInset).interpolate({
                    inputRange: [-1, 0],
                    outputRange: [-1, 0],
                    extrapolateLeft: 'extend',
                    extrapolateRight: 'clamp',
                }),
            },
        ],
    };
    const triggerRef = useRef<ComponentRef<typeof View> | null>(null);
    const anchorRef = useRef<ComponentRef<typeof View> | null>(null);
    const [isOverlayVisible, setIsOverlayVisible] = useState(false);
    // Even a closed popover mounts a modal, so it is mounted on the first opening. It then stays mounted for its closing animation.
    const [hasEverExpanded, setHasEverExpanded] = useState(false);
    const [customPopoverWidth, setCustomPopoverWidth] = useState<number | undefined>(undefined);
    const {calculatePopoverPosition} = usePopoverPosition();

    const [popoverTriggerPosition, setPopoverTriggerPosition] = useState({
        horizontal: 0,
        vertical: 0,
    });

    const [willAlertModalBecomeVisible] = useOnyx(ONYXKEYS.RAM_ONLY_MODAL, {selector: willAlertModalBecomeVisibleSelector});

    const popoverAnchorAlignment = popoverAnchorAlignmentProp ?? ANCHOR_ORIGIN;

    const toggleOverlay = () => {
        setIsOverlayVisible((previousValue) => {
            if (!previousValue && willAlertModalBecomeVisible) {
                return false;
            }

            return !previousValue;
        });
    };

    const calculatePopoverPositionAndToggleOverlay = () => {
        // Dismiss the keyboard before opening the popover. On Android, if a search input is still focused, the
        // keyboard stays up. The bottom-docked popover's KeyboardAvoidingView then reserves keyboard-height
        // padding, so the sheet renders mid-screen instead of at the bottom. dismissKeyboardAndExecute waits for
        // keyboardDidHide on Android before running the callback; on other platforms it runs immediately.
        KeyboardUtils.dismissKeyboardAndExecute(() => {
            calculatePopoverPosition(anchorRef, popoverAnchorAlignment).then((position) => {
                setPopoverTriggerPosition({...position, vertical: position.vertical});
                // Latch in the same batch as the open (and only when it will actually open, mirroring toggleOverlay's
                // alert-modal guard) so the deferred subtree mounts together with the popover becoming visible.
                if (!isOverlayVisible && !willAlertModalBecomeVisible) {
                    setHasEverExpanded(true);
                }
                toggleOverlay();
            });
        });
    };

    const actualPopoverWidth = customPopoverWidth ?? popoverWidth ?? CONST.POPOVER_DROPDOWN_WIDTH;
    const containerStyles = isSmallScreenWidth ? styles.w100 : {width: actualPopoverWidth};

    const popoverContent = PopoverComponent({closeOverlay: toggleOverlay, isExpanded: isOverlayVisible, setPopoverWidth: setCustomPopoverWidth});

    return (
        <View
            ref={anchorRef}
            style={wrapperStyle}
        >
            {renderButton({ref: triggerRef, onPress: isInLandscapeMode && onLandscapePress ? onLandscapePress : calculatePopoverPositionAndToggleOverlay, isExpanded: isOverlayVisible})}
            {isFocused && hasEverExpanded && (
                <PopoverWithMeasuredContent
                    anchorRef={triggerRef}
                    avoidKeyboard={!shouldTranslateForKeyboard}
                    shouldLimitHeightIfBottomDockedInLandscapeMode={!shouldTranslateForKeyboard}
                    containerAnimatedStyle={shouldTranslateForKeyboard ? keyboardTranslationStyle : undefined}
                    isVisible={isOverlayVisible}
                    onClose={toggleOverlay}
                    onModalShow={onModalShow}
                    anchorPosition={popoverTriggerPosition}
                    anchorAlignment={popoverAnchorAlignment}
                    restoreFocusType={CONST.MODAL.RESTORE_FOCUS_TYPE.DELETE}
                    shouldEnableNewFocusManagement
                    shouldReturnFocus={shouldReturnFocus}
                    shouldMeasureAnchorPositionFromTop={false}
                    outerStyle={{...StyleUtils.getOuterModalStyle(windowHeight, viewportOffsetTop), ...containerStyles}}
                    // This must be false because we dont want the modal to close if we open the RHP for selections
                    // such as date years
                    shouldCloseWhenBrowserNavigationChanged={false}
                    innerContainerStyle={{...containerStyles, ...styles.p0}}
                    popoverDimensions={{
                        width: actualPopoverWidth,
                        height: CONST.POPOVER_DROPDOWN_MIN_HEIGHT,
                    }}
                    shouldDisplayBelowModals
                    shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode={false}
                    enableEdgeToEdgeBottomSafeAreaPadding
                >
                    <View style={[containerStyles, styles.flexShrink1, shouldTranslateForKeyboard ? {paddingBottom: safeAreaPaddingBottom} : bottomSafeAreaPaddingStyle]}>
                        {popoverContent}
                    </View>
                </PopoverWithMeasuredContent>
            )}
        </View>
    );
}

export type {PopoverComponentProps, ButtonComponentProps, FilterPopupButtonProps};
export default FilterPopupButton;
