import type ModalType from '@src/types/utils/ModalType';

/** Modal state */
type Modal = {
    willAlertModalBecomeVisible?: boolean;

    /** Indicates whether the modal should be dismissible using the ESCAPE key */
    disableDismissOnEscape?: boolean;

    /** Indicates if there is a modal currently visible or not */
    isVisible?: boolean;

    /**
     * Indicates if a modal component (a popover, a dialog, a docked modal) is visible.
     * Unlike isVisible, it is not set by a focused RHP screen.
     */
    isModalComponentVisible?: boolean;

    /** The type of the modal if it's visible */
    type?: ModalType;

    /** Indicates if the modal is a popover */
    isPopover?: boolean;
};

export default Modal;
