import CONST from '@src/CONST';
import type {Modal} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

const willAlertModalBecomeVisibleSelector = (modal: OnyxEntry<Modal>) => modal?.willAlertModalBecomeVisible;

const isRHPVisibleSelector = (modal: OnyxEntry<Modal>) => modal?.type === CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED;

const isModalCoveringSelector = (modal: OnyxEntry<Modal>) => !!modal?.willAlertModalBecomeVisible && !modal?.isPopover;

const isModalActiveSelector = (modal: OnyxEntry<Modal>) => !!modal?.isVisible || !!modal?.willAlertModalBecomeVisible;

// The RHP is a screen, so a modal can open on top of it.
const isModalActiveOutsideRHPSelector = (modal: OnyxEntry<Modal>) => !!modal?.willAlertModalBecomeVisible || (!!modal?.isVisible && !isRHPVisibleSelector(modal));

const activeModalKindSelector = (modal: OnyxEntry<Modal>): 'none' | 'popover' | 'other' => {
    if (!isModalActiveSelector(modal)) {
        return 'none';
    }
    return modal?.isPopover ? 'popover' : 'other';
};

export {willAlertModalBecomeVisibleSelector, isRHPVisibleSelector, isModalCoveringSelector, isModalActiveSelector, isModalActiveOutsideRHPSelector, activeModalKindSelector};
