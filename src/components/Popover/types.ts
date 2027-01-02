import type {PopoverAnchorPosition} from '@components/Modal/types';
import type BaseModalProps from '@components/Modal/types';
import type {AnchorType} from '@components/PopoverProvider/types';

import type {AnimationProps} from '@libs/Animation/types';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type {ReactNode, RefObject} from 'react';

/** `animationIn` and `animationOut` only work on web. A popover without an overlay ignores them outside of the narrow layout, and `PopoverWithMeasuredContent` ignores them on small screens. */
type PopoverProps = ForwardedFSClassProps &
    AnimationProps &
    Pick<
        BaseModalProps,
        | 'avoidKeyboard'
        | 'containerAnimatedStyle'
        | 'enableEdgeToEdgeBottomSafeAreaPadding'
        | 'innerContainerStyle'
        | 'modalId'
        | 'onModalHide'
        | 'onModalShow'
        | 'onModalWillShow'
        | 'outerStyle'
        | 'restoreFocusType'
        | 'shouldDisplayBelowModals'
        | 'shouldEnableNewFocusManagement'
        | 'shouldHandleNavigationBack'
        | 'shouldLimitHeightIfBottomDockedInLandscapeMode'
        | 'shouldReturnFocus'
        | 'shouldSetModalVisibility'
        | 'shouldUseModalPaddingStyle'
        | 'shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode'
    > & {
        children: ReactNode;
        isVisible: boolean;

        /** On web this is also called when the side panel moves or the route changes */
        onClose?: () => void;

        anchorPosition?: PopoverAnchorPosition;
        anchorRef: RefObject<AnchorType>;

        /** Web only. Defaults to true, which ignores the animation timings outside of the narrow layout. */
        disableAnimation?: boolean;

        /** Whether we don't want to show overlay */
        withoutOverlay?: boolean;

        /** Whether we should close when browser navigation change. This doesn't affect native platform */
        shouldCloseWhenBrowserNavigationChanged?: boolean;
    };

export default PopoverProps;
