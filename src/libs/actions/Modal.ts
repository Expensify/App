import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type ModalType from '@src/types/utils/ModalType';

import Onyx from 'react-native-onyx';

const closeModals: Array<(isNavigating?: boolean) => void> = [];
const coveringModalIDs = new Set<number>();

let onModalClose: null | (() => void | Promise<void>);
let isNavigate: undefined | boolean;
let shouldCloseAll: boolean | undefined;

/**
 * Allows other parts of the app to call modal close function
 */
function setCloseModal(onClose: () => void) {
    if (!closeModals.includes(onClose)) {
        closeModals.push(onClose);
    }
    return () => {
        const index = closeModals.indexOf(onClose);
        if (index === -1) {
            return;
        }
        closeModals.splice(index, 1);
    };
}

/**
 * Close the topmost or a specific modal based on an offset from the top
 */
function closeTop(topModalOffset?: number) {
    if (closeModals.length === 0) {
        return;
    }

    // Add bounds to the offset to ensure it's not out of bounds and use topmost modal by default.
    const startFromTopMostModal = topModalOffset === undefined ? -1 : Math.max(Math.min(-topModalOffset - 1, -1), -closeModals.length);

    const modalCloseCallback = closeModals.splice(startFromTopMostModal, 1).at(0);

    if (onModalClose) {
        modalCloseCallback?.(isNavigate);
        return;
    }
    modalCloseCallback?.();
}

/**
 * Close modal in other parts of the app
 */
function close(onModalCloseCallback?: () => void | Promise<void>, isNavigating = true, shouldCloseAllModals = false, topModalOffset = 0) {
    if (closeModals.length === 0) {
        onModalCloseCallback?.();
        return;
    }
    if (onModalCloseCallback) {
        onModalClose = onModalCloseCallback;
    }
    shouldCloseAll = shouldCloseAllModals;
    isNavigate = isNavigating;
    closeTop(topModalOffset);
}

function onModalDidClose() {
    if (!onModalClose) {
        return;
    }
    if (closeModals.length && shouldCloseAll) {
        closeTop();
        return;
    }
    onModalClose();
    onModalClose = null;
    isNavigate = undefined;
}

/**
 * Allows other parts of the app to know when a modal has been opened or closed
 */
function setModalVisibility(isVisible: boolean, type: ModalType | null = null) {
    Onyx.merge(ONYXKEYS.MODAL, {
        isVisible,
        isModalComponentVisible: isVisible,
        type,
    });
}

/**
 * Reports that an RHP screen got or lost focus. The rest of the app treats a focused RHP as a visible modal,
 * but it is a route and not a modal component, so isModalComponentVisible is left as the modal components set it.
 */
function setModalScreenVisibility(isVisible: boolean) {
    Onyx.merge(ONYXKEYS.MODAL, {
        isVisible,
        type: isVisible ? CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED : null,
    });
}

/**
 * Reports that the last modal component has closed while an RHP screen is still focused,
 * so the modal stays visible for the rest of the app.
 */
function setModalComponentHidden() {
    Onyx.merge(ONYXKEYS.MODAL, {isModalComponentVisible: false});
}

/**
 * Tracks covering modals by instance so one modal cannot clear the covering state while another is still open.
 * The entry is kept until the modal's hide animation has completed.
 * The published value is RAM-only so independently running browser tabs cannot overwrite each other's registry.
 */
function setModalCovering(modalID: number, isCovering: boolean) {
    if (isCovering) {
        coveringModalIDs.add(modalID);
    } else {
        coveringModalIDs.delete(modalID);
    }

    Onyx.set(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, coveringModalIDs.size > 0);
}

/**
 * Allows other parts of the app to set whether modals should be dismissible using the Escape key
 */
function setDisableDismissOnEscape(disableDismissOnEscape: boolean) {
    Onyx.merge(ONYXKEYS.MODAL, {disableDismissOnEscape});
}

/**
 * Allows other parts of app to know that an alert modal is about to open.
 * This will trigger as soon as a modal is opened but not yet visible while animation is running.
 * isPopover indicates that the next open modal is popover or bottom docked
 */
function willAlertModalBecomeVisible(isVisible: boolean, isPopover = false) {
    // We cancel the pending and active tooltips here instead of in setModalVisibility because
    // we want to do it when a modal is going to show. If we do it when the modal is fully shown,
    // the tooltip in that modal won't show.
    Onyx.merge(ONYXKEYS.MODAL, {
        willAlertModalBecomeVisible: isVisible,
        isPopover,
    });
}

function areAllModalsHidden() {
    return closeModals.length === 0;
}

export {
    setCloseModal,
    close,
    onModalDidClose,
    setModalVisibility,
    setModalScreenVisibility,
    setModalComponentHidden,
    setModalCovering,
    willAlertModalBecomeVisible,
    setDisableDismissOnEscape,
    closeTop,
    areAllModalsHidden,
};
