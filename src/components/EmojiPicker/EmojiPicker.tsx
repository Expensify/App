import type {Emoji} from '@assets/emojis/types';

import {Actions, useActionSheetAwareScrollViewActions} from '@components/ActionSheetAwareScrollView';
import FocusTrapForModal from '@components/FocusTrap/FocusTrapForModal';
import PopoverWithMeasuredContent from '@components/PopoverWithMeasuredContent';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useKeyboardState from '@hooks/useKeyboardState';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useViewportOffsetTop from '@hooks/useViewportOffsetTop';
import useWindowDimensions from '@hooks/useWindowDimensions';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import type {AnchorOrigin, EmojiPickerOnModalHide, EmojiPickerRef, EmojiPopoverAnchor, OnEmojiSelected, ShowEmojiPickerOptions} from '@libs/actions/EmojiPickerAction';
import {isMobileChrome} from '@libs/Browser';
import calculateAnchorPosition from '@libs/calculateAnchorPosition';
import DomUtils from '@libs/DomUtils';
import getElementID from '@libs/getElementID';
import refocusComposerAfterPreventFirstResponder from '@libs/refocusComposerAfterPreventFirstResponder';
import type {ComposerType} from '@libs/ReportActionComposeFocusManager';
import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

import {close} from '@userActions/Modal';

import CONST from '@src/CONST';
import KeyboardUtils from '@src/utils/keyboard';

import type {ForwardedRef} from 'react';

import React, {Activity, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {Dimensions, View} from 'react-native';

import EmojiPickerMenu from './EmojiPickerMenu';

const DEFAULT_ANCHOR_ORIGIN = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
};

const EMPTY_EMOJI_POPOVER_ANCHOR: EmojiPopoverAnchor = {current: null};

type EmojiPickerProps = {
    ref?: ForwardedRef<EmojiPickerRef>;
};

function EmojiPicker({ref}: EmojiPickerProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {transitionActionSheetState} = useActionSheetAwareScrollViewActions();

    const [isEmojiPickerVisible, setIsEmojiPickerVisible] = useState(false);
    const [emojiPopoverAnchorPosition, setEmojiPopoverAnchorPosition] = useState({
        horizontal: 0,
        vertical: 0,
    });
    const [emojiPopoverAnchorOrigin, setEmojiPopoverAnchorOrigin] = useState<AnchorOrigin>(DEFAULT_ANCHOR_ORIGIN);
    const [isWithoutOverlay, setIsWithoutOverlay] = useState(true);
    const [activeID, setActiveID] = useState<string | null>();
    const emojiPopoverAnchorRef = useRef<EmojiPopoverAnchor | null>(null);
    // Render reads the anchor from state because refs cannot be read during render, while imperative calls use emojiPopoverAnchorRef
    const [shownEmojiPopoverAnchor, setShownEmojiPopoverAnchor] = useState<EmojiPopoverAnchor>(EMPTY_EMOJI_POPOVER_ANCHOR);
    const [emojiAnchorDimensions, setEmojiAnchorDimensions] = useState({
        width: 0,
        height: 0,
    });
    const onModalHide = useRef<EmojiPickerOnModalHide>(() => {});
    const onEmojiSelected = useRef<OnEmojiSelected>(() => {});
    const [activeEmoji, setActiveEmoji] = useState<string | undefined>();
    const emojiSearchInput = useRef<BaseTextInputRef | null>(null);
    const composerToRefocusOnClose = useRef<ComposerType | undefined>(undefined);
    const {windowHeight} = useWindowDimensions();
    const viewportOffsetTop = useViewportOffsetTop();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    /**
     * Get the popover anchor ref
     *
     * emojiPopoverAnchorRef contains either null or the ref object of the anchor element.
     * { current: { current: anchorElement } }
     *
     * Don't directly get the ref from emojiPopoverAnchorRef, instead use getEmojiPopoverAnchor()
     */
    const getEmojiPopoverAnchor = () => emojiPopoverAnchorRef.current ?? EMPTY_EMOJI_POPOVER_ANCHOR;

    /**
     * Show the emoji picker menu.
     *
     * @param [onModalHideValue=() => {}] - Run a callback when Modal hides.
     * @param [onEmojiSelectedValue=() => {}] - Run a callback when Emoji selected.
     * @param emojiPopoverAnchorValue - Element to which Popover is anchored
     * @param [anchorOrigin=DEFAULT_ANCHOR_ORIGIN] - Anchor origin for Popover
     * @param [onWillShow] - Run a callback when Popover will show
     * @param id - Unique id for EmojiPicker
     * @param activeEmojiValue - Selected emoji to be highlighted
     */
    const showEmojiPicker = ({
        onModalHide: onModalHideValue,
        onEmojiSelected: onEmojiSelectedValue,
        emojiPopoverAnchor: emojiPopoverAnchorValue,
        anchorOrigin,
        onWillShow = () => {},
        id = undefined,
        activeEmoji: activeEmojiValue,
        withoutOverlay = true,
        composerToRefocusOnClose: composerToRefocusOnCloseValue,
    }: ShowEmojiPickerOptions) => {
        transitionActionSheetState({
            type: Actions.TRANSITION_POPOVER,
        });

        composerToRefocusOnClose.current = composerToRefocusOnCloseValue;
        if (composerToRefocusOnCloseValue === 'main') {
            ReportActionComposeFocusManager.preventComposerFocusOnFirstResponderOnce();
        } else if (composerToRefocusOnCloseValue === 'edit') {
            ReportActionComposeFocusManager.preventEditComposerFocusOnFirstResponderOnce();
        }

        onModalHide.current = onModalHideValue;
        onEmojiSelected.current = onEmojiSelectedValue;
        setIsWithoutOverlay(withoutOverlay);
        emojiPopoverAnchorRef.current = emojiPopoverAnchorValue;
        const emojiPopoverAnchor = getEmojiPopoverAnchor();
        // Drop focus to avoid blue focus ring.
        emojiPopoverAnchor?.current?.blur();

        const anchorOriginValue = anchorOrigin ?? DEFAULT_ANCHOR_ORIGIN;

        // It's possible that the anchor is inside an active modal (e.g., add emoji reaction in report context menu).
        // So, we need to get the anchor position first before closing the active modal which will also destroy the anchor.
        KeyboardUtils.dismiss({shouldSkipSafari: true}).then(() =>
            calculateAnchorPosition(emojiPopoverAnchor?.current, anchorOriginValue).then((value) => {
                close(() => {
                    onWillShow?.();
                    setIsEmojiPickerVisible(true);
                    setEmojiPopoverAnchorPosition({
                        horizontal: value.horizontal,
                        vertical: value.vertical,
                    });
                    setEmojiAnchorDimensions({
                        width: value.width,
                        height: value.height,
                    });
                    setShownEmojiPopoverAnchor(emojiPopoverAnchor);
                    setActiveEmoji(activeEmojiValue);
                    setEmojiPopoverAnchorOrigin(anchorOriginValue);
                    setActiveID(id);
                });
            }),
        );
    };

    const resetEmojiPopoverAnchor = () => {
        emojiPopoverAnchorRef.current = null;
        setShownEmojiPopoverAnchor(EMPTY_EMOJI_POPOVER_ANCHOR);
    };

    /**
     * Hide the emoji picker menu.
     */
    const hideEmojiPicker = (isNavigating?: boolean) => {
        const activeElementId = getElementID(DomUtils.getActiveElement());
        if (activeElementId !== CONST.COMPOSER.NATIVE_ID) {
            blurActiveElement();
        }
        const currOnModalHide = onModalHide.current;
        onModalHide.current = () => {
            if (currOnModalHide) {
                currOnModalHide(!!isNavigating);
            }

            resetEmojiPopoverAnchor();
        };
        setIsEmojiPickerVisible(false);
        transitionActionSheetState({
            type: Actions.CLOSE_POPOVER,
        });
    };

    const handleModalHide = () => {
        onModalHide.current();

        refocusComposerAfterPreventFirstResponder(composerToRefocusOnClose.current).then(() => {
            composerToRefocusOnClose.current = undefined;
        });
    };

    /**
     * Focus the search input in the emoji picker.
     */
    const focusEmojiSearchInput = () => {
        if (!emojiSearchInput.current) {
            return;
        }
        emojiSearchInput.current.focus();
    };

    /**
     * Callback for the emoji picker to add whatever emoji is chosen into the main input
     */
    const selectEmoji = (emoji: string, emojiObject: Emoji, preferredSkinTone: number) => {
        // Prevent fast click / multiple emoji selection;
        // The first click will hide the emoji picker by calling the hideEmojiPicker() function
        if (!isEmojiPickerVisible) {
            return;
        }

        hideEmojiPicker(false);
        if (typeof onEmojiSelected.current === 'function') {
            onEmojiSelected.current(emoji, emojiObject, preferredSkinTone);
        }
    };

    /**
     * Whether emoji picker is active for the given id.
     */
    const isActive = (id: string) => !!id && id === activeID;

    const clearActive = () => setActiveID(null);

    useImperativeHandle(ref, () => ({showEmojiPicker, isActive, clearActive, hideEmojiPicker, isEmojiPickerVisible, resetEmojiPopoverAnchor}));

    useEffect(() => {
        const emojiPopoverDimensionListener = Dimensions.addEventListener('change', () => {
            const emojiPopoverAnchor = getEmojiPopoverAnchor();
            if (!emojiPopoverAnchor?.current) {
                // In small screen width, the window size change might be due to keyboard open/hide, we should avoid hide EmojiPicker in those cases
                if (isEmojiPickerVisible && !shouldUseNarrowLayout) {
                    hideEmojiPicker();
                }
                return;
            }
            calculateAnchorPosition(emojiPopoverAnchor?.current, emojiPopoverAnchorOrigin).then((value) => {
                setEmojiPopoverAnchorPosition({
                    horizontal: value.horizontal,
                    vertical: value.vertical,
                });
                setEmojiAnchorDimensions({
                    width: value.width,
                    height: value.height,
                });
            });
        });
        return () => {
            if (!emojiPopoverDimensionListener) {
                return;
            }
            emojiPopoverDimensionListener.remove();
        };
    }, [isEmojiPickerVisible, shouldUseNarrowLayout, emojiPopoverAnchorOrigin, getEmojiPopoverAnchor, hideEmojiPicker]);

    // A floating picker is positioned by its fixed height, so extra padding would push its search input off the top of a short window.
    // For a docked picker, only add the bottom safe-area padding when the keyboard is hidden. When the search keyboard is shown it already
    // covers the bottom inset, so adding the padding on top of it leaves an unwanted gap above the keyboard.
    // Use isKeyboardActive (toggles on keyboardWillShow/WillHide) rather than isKeyboardShown (toggles on
    // keyboardDidShow/DidHide) so the padding changes in sync with the modal's keyboard-avoidance animation. Keying it
    // on isKeyboardShown removes/re-adds the padding only after the keyboard animation finishes, which abruptly changes
    // the picker height a beat behind the modal motion and makes the picker bounce.
    const {isKeyboardActive} = useKeyboardState();
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({addBottomSafeAreaPadding: shouldUseNarrowLayout && !isKeyboardActive});

    return (
        <PopoverWithMeasuredContent
            shouldHandleNavigationBack={isMobileChrome()}
            isVisible={isEmojiPickerVisible}
            onClose={hideEmojiPicker}
            onModalShow={focusEmojiSearchInput}
            onModalHide={handleModalHide}
            shouldSetModalVisibility={false}
            anchorPosition={{
                vertical: emojiPopoverAnchorPosition.vertical,
                horizontal: emojiPopoverAnchorPosition.horizontal,
            }}
            anchorRef={shownEmojiPopoverAnchor}
            withoutOverlay={isWithoutOverlay}
            popoverDimensions={{
                width: CONST.EMOJI_PICKER_SIZE.WIDTH,
                height: CONST.EMOJI_PICKER_SIZE.HEIGHT,
            }}
            anchorAlignment={emojiPopoverAnchorOrigin}
            outerStyle={StyleUtils.getOuterModalStyle(windowHeight, viewportOffsetTop)}
            innerContainerStyle={styles.popoverInnerContainer}
            anchorDimensions={emojiAnchorDimensions}
            avoidKeyboard
            shouldSwitchPositionIfOverflow
            shouldEnableNewFocusManagement
            restoreFocusType={CONST.MODAL.RESTORE_FOCUS_TYPE.DELETE}
            shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode={false}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <FocusTrapForModal active={isEmojiPickerVisible}>
                <Activity mode={isEmojiPickerVisible ? 'visible' : 'hidden'}>
                    <View style={bottomSafeAreaPaddingStyle}>
                        <EmojiPickerMenu
                            onEmojiSelected={selectEmoji}
                            activeEmoji={activeEmoji}
                            ref={(el) => {
                                emojiSearchInput.current = el;
                            }}
                        />
                    </View>
                </Activity>
            </FocusTrapForModal>
        </PopoverWithMeasuredContent>
    );
}

export default EmojiPicker;
