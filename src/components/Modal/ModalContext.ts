import type ModalType from '@src/types/utils/ModalType';

import {createContext} from 'react';

type ModalContextType = {
    // The type of the currently displayed modal, or undefined if there is no currently displayed modal.
    // Note that React Native can only display one modal at a time.
    activeModalType?: ModalType;

    // Whether the modal already wraps its children in a vertical ScrollView, so children must not nest another vertical scroller.
    isContentWrappedInScrollView?: boolean;
    default: boolean;
};

// This context is meant to inform modal children that they are rendering in a modal (and what type of modal they are rendering in)
// Note that this is different than ONYXKEYS.RAM_ONLY_MODAL.isVisible data point in that that is a global variable for whether a modal is visible or not,
// whereas this context is provided by the BaseModal component, and thus is only available to components rendered inside a modal.
const ModalContext = createContext<ModalContextType>({default: true});

export default ModalContext;
