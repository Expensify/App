import {WindowSafeAreaInsets} from '@components/ScreenSafeAreaInsets';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';
import type ModalType from '@src/types/utils/ModalType';

import React from 'react';

import type BaseModalProps from './types';

import BaseModal from './BaseModal';

/** Full-height modals, which leave room for their back button in the vertical bar, like screens. Sheets, dialogs, popovers and full-screen modals cover it. */
const MODAL_TYPES_BESIDE_VERTICAL_BAR = new Set<ModalType | undefined>([
    CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED,
    CONST.MODAL.MODAL_TYPE.CENTERED,
    CONST.MODAL.MODAL_TYPE.CENTERED_SMALL,
    CONST.MODAL.MODAL_TYPE.CENTERED_UNSWIPEABLE,
    CONST.MODAL.MODAL_TYPE.CENTERED_SWIPEABLE_TO_RIGHT,
]);

function Modal({children, ...rest}: BaseModalProps) {
    const {isInNarrowPaneModal} = useResponsiveLayout();
    const animationInTiming = rest.animationInTiming ?? (isInNarrowPaneModal ? CONST.MODAL.ANIMATION_TIMING.DEFAULT_RIGHT_DOCKED_IOS_IN : undefined);
    const animationOutTiming = rest.animationOutTiming ?? (isInNarrowPaneModal ? CONST.MODAL.ANIMATION_TIMING.DEFAULT_RIGHT_DOCKED_IOS_OUT : undefined);

    return (
        <WindowSafeAreaInsets shouldKeepScreenSideInsets={MODAL_TYPES_BESIDE_VERTICAL_BAR.has(rest.type)}>
            <BaseModal
                {...rest}
                animationInTiming={animationInTiming}
                animationOutTiming={animationOutTiming}
            >
                {children}
            </BaseModal>
        </WindowSafeAreaInsets>
    );
}

export default Modal;
