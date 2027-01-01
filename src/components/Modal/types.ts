import type {AnimationProps} from '@libs/Animation/types';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type CONST from '@src/CONST';

import type {ReactNode} from 'react';
// The sheet surface uses React Native's native-driver Animated.View, not Reanimated.
// eslint-disable-next-line no-restricted-imports
import type {Animated, StyleProp, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import type {ModalFocusProps, SwipeDirection} from './ReanimatedModal/types';

type PopoverAnchorPosition = {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
};

type BaseModalProps = ForwardedFSClassProps &
    AnimationProps &
    ModalFocusProps & {
        children?: ReactNode;

        /** Defaults to true. When false, the visibility in `ONYXKEYS.MODAL` does not change. */
        shouldSetModalVisibility?: boolean;

        /**
         * Whether this modal should suppress persistent surfaces that must not overlap covering modals.
         * POPOVER and BOTTOM_DOCKED modals default to false; other modal types default to true.
         */
        shouldTreatModalAsCovering?: boolean;

        /** Callback method fired when the user requests to close the modal */
        onClose?: () => void;

        /** Function to call when the user presses on the modal backdrop */
        onBackdropPress?: () => void;

        /** State that determines whether to display the modal or not */
        isVisible: boolean;

        onModalWillShow?: () => void;
        onModalWillHide?: () => void;

        /** Callback method fired when the modal is hidden */
        onModalHide?: () => void;

        /** Callback method fired when the modal is shown */
        onModalShow?: () => void;

        type?: ValueOf<typeof CONST.MODAL.MODAL_TYPE>;

        /** The name screen readers use for a modal without a `HeaderTitle.Text`. A modal that has one is named by it. */
        accessibilityLabel?: string;

        /** The anchor position of a popover modal. Has no effect on other modal types. */
        popoverAnchorPosition?: PopoverAnchorPosition;

        /** Styles for the outer most view wrapper */
        outerStyle?: ViewStyle;

        /** iOS and Android only */
        avoidKeyboard?: boolean;

        /** Modal container styles  */
        innerContainerStyle?: ViewStyle;

        /** Applied to the native Animated sheet surface, separately from the modal's entry and exit animation. */
        containerAnimatedStyle?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;

        /** Web only. Browser Back closes the modal instead of leaving the page. */
        shouldHandleNavigationBack?: boolean;

        /** Should we use a custom backdrop for the modal? (This prevents focus issues on desktop) */
        shouldUseCustomBackdrop?: boolean;

        modalId?: number;

        /** How to re-focus after the modal is dismissed */
        restoreFocusType?: ValueOf<typeof CONST.MODAL.RESTORE_FOCUS_TYPE>;

        /** Should we apply padding style in modal itself. If this value is false, we will handle it in ScreenWrapper */
        shouldUseModalPaddingStyle?: boolean;

        swipeDirection?: SwipeDirection;
        shouldIgnoreBackHandlerDuringTransition?: boolean;

        /**
         * Temporary flag to disable safe area bottom spacing in modals and to allow edge-to-edge content.
         * Modals should not always apply bottom safe area padding, instead it should be applied to the scrollable/bottom-docked content directly.
         * This flag can be removed, once all components/screens have switched to edge-to-edge safe area handling.
         */
        enableEdgeToEdgeBottomSafeAreaPadding?: boolean;

        /**
         * Disables the bottom safe area padding in the modal. Used in for scrollable FeatureTrainingModal.
         */
        shouldDisableBottomSafeAreaPadding?: boolean;

        /**
         * Whether the modal should display under the side panel.
         */
        shouldDisplayBelowModals?: boolean;

        /**
         * Whether a RIGHT_DOCKED modal should keep its backdrop when it opens inside a narrow-pane RIGHT_DOCKED flow on larger screens.
         * Set this to true for nested flows, such as inline date editing launching the Month/Year picker RHP, where the underlying pane should stay dimmed.
         * Leave it false for the default same-width RHP case, where keeping the backdrop would create a double backdrop.
         * See https://github.com/Expensify/App/issues/88645 for more details.
         */
        shouldKeepRightDockedBackdropInNarrowPane?: boolean;

        /**
         * Whether a modal type that hides its backdrop by default should show one anyway.
         * POPOVER modals hide the backdrop so menus and tooltips do not dim the screen.
         * Set this to true for a popover that reads as a dialog and should dim what sits behind it.
         */
        shouldShowBackdrop?: boolean;

        /**
         * Whether the modal should wrap the children in a scroll view if it is a bottom docked modal in landscape mode.
         * Defaults to true.
         */
        shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode?: boolean;

        /**
         * Whether a bottom docked modal in landscape mode is capped at part of the window height.
         * Turn off for content that sizes itself to the window, so the cap doesn't clip it. Defaults to true.
         */
        shouldLimitHeightIfBottomDockedInLandscapeMode?: boolean;
    };

export default BaseModalProps;
export type {PopoverAnchorPosition};
