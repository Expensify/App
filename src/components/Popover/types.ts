import type {AnchorType} from '@components/PopoverProvider/types';

import type {AnimationProps} from '@libs/Animation/types';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type CONST from '@src/CONST';

import type {ReactNode, RefObject} from 'react';
import type {ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

type PopoverAnchorPosition = {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
};

/** `animationIn` and `animationOut` only work on web. A popover without an overlay ignores them outside of the narrow layout, and `PopoverWithMeasuredContent` ignores them on small screens. */
type PopoverProps = ForwardedFSClassProps &
    AnimationProps & {
        children: ReactNode;
        isVisible: boolean;

        /** On web this is also called when the side panel moves or the route changes */
        onClose?: () => void;

        onModalWillShow?: () => void;
        onModalShow?: () => void;
        onModalHide?: () => void;

        anchorPosition?: PopoverAnchorPosition;
        anchorRef: RefObject<AnchorType>;

        /** Web only. Defaults to true, which ignores the animation timings outside of the narrow layout. */
        disableAnimation?: boolean;

        /** Whether we don't want to show overlay */
        withoutOverlay?: boolean;

        /** Whether we should close when browser navigation change. This doesn't affect native platform */
        shouldCloseWhenBrowserNavigationChanged?: boolean;

        /** Web only. Browser Back closes the popover instead of leaving the page. */
        shouldHandleNavigationBack?: boolean;

        /** Whether we should display the popover below other modals (e.g. SidePanel, RHP) */
        shouldDisplayBelowModals?: boolean;

        /** Defaults to true. When false, the visibility in `ONYXKEYS.MODAL` does not change. */
        shouldSetModalVisibility?: boolean;

        modalId?: number;

        /** iOS and Android only */
        avoidKeyboard?: boolean;

        outerStyle?: ViewStyle;
        innerContainerStyle?: ViewStyle;

        /** Should we apply padding style in modal itself. If this value is false, we will handle it in ScreenWrapper */
        shouldUseModalPaddingStyle?: boolean;

        /**
         * Whether the modal should enable the new focus manager.
         * We are attempting to migrate to a new refocus manager, adding this property for gradual migration.
         * */
        shouldEnableNewFocusManagement?: boolean;

        /** Whether the element that had focus before the popover opened gets it back on close. Defaults to the inverse of `shouldEnableNewFocusManagement`. */
        shouldReturnFocus?: boolean;

        restoreFocusType?: ValueOf<typeof CONST.MODAL.RESTORE_FOCUS_TYPE>;

        /**
         * Temporary flag to disable safe area bottom spacing in modals and to allow edge-to-edge content.
         * Modals should not always apply bottom safe area padding, instead it should be applied to the scrollable/bottom-docked content directly.
         * This flag can be removed, once all components/screens have switched to edge-to-edge safe area handling.
         */
        enableEdgeToEdgeBottomSafeAreaPadding?: boolean;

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

export default PopoverProps;
export type {PopoverAnchorPosition};
