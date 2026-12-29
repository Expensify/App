import Modal from '@components/Modal';

import CONST from '@src/CONST';

import React from 'react';

import type PopoverProps from './types';

/** On iOS and Android a popover is always a bottom docked modal, so its anchor position has no effect. */
function Popover(props: PopoverProps) {
    return (
        <Modal
            {...props}
            type={CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED}
            animationIn="slideInUp"
            animationOut="slideOutDown"
        />
    );
}

export default Popover;
