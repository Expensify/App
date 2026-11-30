import type {PopoverAnchorPosition} from '@components/Modal/types';
import type BaseModalProps from '@components/Modal/types';
import type {AnchorType} from '@components/PopoverProvider/types';

import type AnchorAlignment from '@src/types/utils/AnchorAlignment';
import type ChildrenProps from '@src/types/utils/ChildrenProps';
import type {Dimensions} from '@src/types/utils/Layout';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type PopoverProps = BaseModalProps &
    ChildrenProps & {
        anchorPosition?: PopoverAnchorPosition;
        anchorAlignment?: AnchorAlignment;
        anchorRef: RefObject<AnchorType>;
        disableAnimation?: boolean;

        /** Whether we don't want to show overlay */
        withoutOverlay?: boolean;

        /**
         * Judges `withoutOverlay` on screen size rather than on whether this is a narrow pane, so the popover survives
         * inside the RHP on a wide screen. Only for one that must leave the control that opened it usable, such as the
         * calendar the user keeps typing a date into. A small screen still gets the full modal.
         */
        shouldAllowWithoutOverlayInNarrowPane?: boolean;

        /**
         * Whether scrolling the page dismisses the popover. Only reaches an overlay-free popover, since the others
         * cover the page and cannot be scrolled past in the first place.
         * @default true
         */
        shouldCloseOnWheel?: boolean;

        /**
         * Whether leaving the browser tab dismisses the popover. Only reaches an overlay-free popover, since the
         * others are dismissed by the modal layer instead.
         * @default true
         */
        shouldCloseOnBrowserTabChange?: boolean;

        popoverDimensions?: Dimensions;
        withoutOverlayRef?: RefObject<ComponentRef<typeof View> | HTMLDivElement>;

        /** Whether we want to show the popover on the right side of the screen */
        fromSidebarMediumScreen?: boolean;

        /** Whether we should close when browser navigation change. This doesn't affect native platform */
        shouldCloseWhenBrowserNavigationChanged?: boolean;

        /** Whether we should display the popover below other modals (e.g. SidePanel, RHP) */
        shouldDisplayBelowModals?: boolean;

        /**
         * Temporary flag to disable safe area bottom spacing in modals and to allow edge-to-edge content.
         * Modals should not always apply bottom safe area padding, instead it should be applied to the scrollable/bottom-docked content directly.
         * This flag can be removed, once all components/screens have switched to edge-to-edge safe area handling.
         */
        enableEdgeToEdgeBottomSafeAreaPadding?: boolean;
    };

export default PopoverProps;
