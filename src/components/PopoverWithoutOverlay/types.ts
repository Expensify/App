import type PopoverProps from '@components/Popover/types';

import type {WebElement} from '@src/types/utils/PlatformTypes';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type PopoverWithoutOverlayProps = Pick<
    PopoverProps,
    | 'anchorPosition'
    | 'anchorRef'
    | 'children'
    | 'enableEdgeToEdgeBottomSafeAreaPadding'
    | 'forwardedFSClass'
    | 'innerContainerStyle'
    | 'isVisible'
    | 'onClose'
    | 'onModalHide'
    | 'onModalShow'
    | 'outerStyle'
    | 'shouldDisplayBelowModals'
> & {
    withoutOverlayRef: RefObject<ComponentRef<typeof View> | WebElement<HTMLDivElement> | null>;
};

export default PopoverWithoutOverlayProps;
