import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type CONST from '@src/CONST';

import type {FocusTrapProps} from 'focus-trap-react';
import type {ComponentRef, ForwardedRef} from 'react';
import type {View, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import type ReanimatedModalProps from './ReanimatedModal/types';
import type {SwipeDirection} from './ReanimatedModal/types';

type FocusTrapOptions = Exclude<FocusTrapProps['focusTrapOptions'], undefined>;

type PopoverAnchorPosition = {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
};

type BaseModalProps = Partial<ReanimatedModalProps> &
    ForwardedFSClassProps & {
        /** Decides whether the modal should cover fullscreen. FullScreen modal has backdrop */
        fullscreen?: boolean;

        /** Should we announce the Modal visibility changes? */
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

        /** Callback method fired when the modal is hidden */
        onModalHide?: () => void;

        /** Callback method fired when the modal is shown */
        onModalShow?: () => void;

        type?: ValueOf<typeof CONST.MODAL.MODAL_TYPE>;

        /** The anchor position of a popover modal. Has no effect on other modal types. */
        popoverAnchorPosition?: PopoverAnchorPosition;

        /** Styles for the outer most view wrapper */
        outerStyle?: ViewStyle;

        /** Whether the modal should go under the system statusbar */
        statusBarTranslucent?: boolean;

        /** Whether the modal should go under the system navigation bar */
        navigationBarTranslucent?: boolean;

        avoidKeyboard?: boolean;

        /** Modal container styles  */
        innerContainerStyle?: ViewStyle;

        /** Whether handle navigation back when modal show. */
        shouldHandleNavigationBack?: boolean;

        /** Should we use a custom backdrop for the modal? (This prevents focus issues on desktop) */
        shouldUseCustomBackdrop?: boolean;

        modalId?: number;

        /**
         * Whether the modal should enable the new focus manager.
         * We are attempting to migrate to a new refocus manager, adding this property for gradual migration.
         * */
        shouldEnableNewFocusManagement?: boolean;

        /** How to re-focus after the modal is dismissed */
        restoreFocusType?: ValueOf<typeof CONST.MODAL.RESTORE_FOCUS_TYPE>;

        /** Should we apply padding style in modal itself. If this value is false, we will handle it in ScreenWrapper */
        shouldUseModalPaddingStyle?: boolean;

        /** Whether the modal pads its content by the left and right safe area insets. Off for a modal whose margins already clear them. */
        shouldAddSideSafeAreaPadding?: boolean;

        /** After swipe more than threshold modal will close */
        swipeThreshold?: number;

        swipeDirection?: SwipeDirection;
        initialFocus?: FocusTrapOptions['initialFocus'];

        /** Whether to prevent the focus trap from scrolling the element into view. */
        shouldPreventScrollOnFocus?: boolean;

        /** Web only. Defaults to true, so a click outside or Escape releases focus. Pass false for a modal that ignores both. */
        shouldDeactivateFocusTrapOnOutsideInteraction?: boolean;

        /**
         * Temporary flag to disable safe area bottom spacing in modals and to allow edge-to-edge content.
         * Modals should not always apply bottom safe area padding, instead it should be applied to the scrollable/bottom-docked content directly.
         * This flag can be removed, once all components/screens have switched to edge-to-edge safe area handling.
         */
        enableEdgeToEdgeBottomSafeAreaPadding?: boolean;

        /**
         * Whether the modal should apply the Side Panel offset.
         * This is used to adjust the modal position when the Side Panel is open.
         */
        shouldApplySidePanelOffset?: boolean;

        /**
         * Disables the bottom safe area padding in the modal. Used in for scrollable FeatureTrainingModal.
         */
        shouldDisableBottomSafeAreaPadding?: boolean;

        ref?: ForwardedRef<ComponentRef<typeof View>>;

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
export type {PopoverAnchorPosition, FocusTrapOptions};
