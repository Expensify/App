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

import getModalKeyboardPadding from '@libs/getModalKeyboardPadding';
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
import {Dimensions, View} from 'react-native';
import {useReanimatedKeyboardAnimation} from 'react-native-keyboard-controller';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';

type PopoverComponentProps = {
    isExpanded: boolean;
    closeOverlay: () => void;
    setPopoverWidth?: (width: number | undefined) => void;

    /** Tallest the popover may be. Undefined on small screens, where the content is a bottom sheet */
    maxHeight?: number;
};

type ButtonComponentProps = {
    onPress: () => void;
    ref: RefObject<ComponentRef<typeof View> | null>;
    isExpanded: boolean;
};

type FilterPopupButtonProps = {
    wrapperStyle?: StyleProp<ViewStyle>;
    popoverWidth?: number;

    /** Height the dropdown can always grow to on wide layouts, even when the window has less space below the trigger. Capped at 90% of the window height. Defaults to `CONST.POPOVER_DROPDOWN_MAX_HEIGHT` */
    popoverBaseMaxHeight?: number;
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
    popoverBaseMaxHeight = CONST.POPOVER_DROPDOWN_MAX_HEIGHT,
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
    // The modal's avoidKeyboard pads from a modal-local frame and falls short when the modal window is inset, so on phones the sheet pads itself and drops the landscape height cap that would clip it.
    const shouldPadForKeyboard = isSmallScreenWidth && !isTablet();
    const {height: keyboardOffset} = useReanimatedKeyboardAnimation();
    const {windowHeight: currentWindowHeight} = useWindowDimensions();
    const windowHeight = useWindowHeightWhileTyping(currentWindowHeight);
    const viewportOffsetTop = useViewportOffsetTop();
    const modalWindowHeight = Dimensions.get('window').height;
    const keyboardRoomStyle = useAnimatedStyle(() => ({
        paddingBottom: getModalKeyboardPadding({
            keyboardHeight: -keyboardOffset.get(),
            frameHeight: windowHeight,
            windowHeight: modalWindowHeight,
            safeAreaPaddingTop,
            safeAreaPaddingBottom,
        }),
    }));
    const triggerRef = useRef<ComponentRef<typeof View> | null>(null);
    const anchorRef = useRef<ComponentRef<typeof View> | null>(null);
    const [isOverlayVisible, setIsOverlayVisible] = useState(false);
    // Defer mounting the (potentially heavy) popover content until the dropdown is first opened, then keep it
    // mounted so the close animation and reopening stay instant. The content is otherwise mounted eagerly on
    // screen focus even while hidden, which runs each filter selector's expensive option-building on page load.
    const [hasEverExpanded, setHasEverExpanded] = useState(false);
    const [customPopoverWidth, setCustomPopoverWidth] = useState<number | undefined>(undefined);
    const {calculatePopoverPosition} = usePopoverPosition();

    const [popoverTriggerPosition, setPopoverTriggerPosition] = useState({
        horizontal: 0,
        vertical: 0,
    });

    const [willAlertModalBecomeVisible] = useOnyx(ONYXKEYS.MODAL, {selector: willAlertModalBecomeVisibleSelector});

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

    // A popover that opens below its trigger can use all the space down to the bottom of the window. One that opens above it has no such space, so it keeps the base height.
    // In a short window the base height wins over the bottom clearance, because a dropdown squeezed into the remaining space would show less than one option.
    const opensBelowTrigger = popoverAnchorAlignment.vertical === CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP;
    const baseMaxHeight = Math.min(popoverBaseMaxHeight, windowHeight * CONST.MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO);
    const wideLayoutMaxHeight = opensBelowTrigger ? Math.max(windowHeight - popoverTriggerPosition.vertical - CONST.FILTER_POPOVER_BOTTOM_CLEARANCE, baseMaxHeight) : baseMaxHeight;
    const maxHeight = isSmallScreenWidth ? undefined : wideLayoutMaxHeight;

    const actualPopoverWidth = customPopoverWidth ?? popoverWidth ?? CONST.POPOVER_DROPDOWN_WIDTH;
    const containerStyles = isSmallScreenWidth ? styles.w100 : {width: actualPopoverWidth};

    const popoverContent = PopoverComponent({closeOverlay: toggleOverlay, isExpanded: isOverlayVisible, setPopoverWidth: setCustomPopoverWidth, maxHeight});

    return (
        <View
            ref={anchorRef}
            style={wrapperStyle}
        >
            {/* Dropdown Trigger */}
            {renderButton({ref: triggerRef, onPress: isInLandscapeMode && onLandscapePress ? onLandscapePress : calculatePopoverPositionAndToggleOverlay, isExpanded: isOverlayVisible})}
            {/* Dropdown overlay. Gated on hasEverExpanded so the (potentially heavy) content subtree isn't mounted
                until the dropdown is first opened — PopoverWithMeasuredContentBase mounts children even while hidden. */}
            {isFocused && hasEverExpanded && (
                <PopoverWithMeasuredContent
                    anchorRef={triggerRef}
                    avoidKeyboard={!shouldPadForKeyboard}
                    shouldLimitHeightIfBottomDockedInLandscapeMode={!shouldPadForKeyboard}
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
                    shouldSkipRemeasurement
                    shouldDisplayBelowModals
                    shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode={false}
                    enableEdgeToEdgeBottomSafeAreaPadding
                >
                    <Animated.View
                        style={[
                            containerStyles,
                            styles.flexShrink1,
                            maxHeight !== undefined && StyleUtils.getMaximumHeight(maxHeight),
                            shouldPadForKeyboard ? keyboardRoomStyle : bottomSafeAreaPaddingStyle,
                        ]}
                    >
                        {popoverContent}
                    </Animated.View>
                </PopoverWithMeasuredContent>
            )}
        </View>
    );
}

export type {PopoverComponentProps, ButtonComponentProps, FilterPopupButtonProps};
export default FilterPopupButton;
