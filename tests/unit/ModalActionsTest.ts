import {areAllModalsHidden, close, onModalDidClose, setCloseModal, setCloseModalScreen, setModalCovering, willAlertModalBecomeVisible} from '@userActions/Modal';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

describe('Modal actions', () => {
    let mergeSpy: jest.SpyInstance;
    let setSpy: jest.SpyInstance;

    beforeEach(() => {
        mergeSpy = jest.spyOn(Onyx, 'merge').mockResolvedValue(undefined);
        setSpy = jest.spyOn(Onyx, 'set').mockResolvedValue(undefined);
    });

    afterEach(() => {
        mergeSpy.mockRestore();
        setSpy.mockRestore();
    });

    it('keeps the covering state while overlapping covering modals close in opening order', () => {
        setModalCovering(1001, true);
        setModalCovering(1002, true);

        setModalCovering(1001, false);
        expect(setSpy).toHaveBeenLastCalledWith(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, true);

        setModalCovering(1002, false);
        expect(setSpy).toHaveBeenLastCalledWith(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, false);
    });

    it('keeps the covering state when the top modal closes first and ignores non-covering modals', () => {
        setModalCovering(1003, true);
        setModalCovering(1004, true);

        setModalCovering(1005, false);
        expect(setSpy).toHaveBeenLastCalledWith(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, true);

        setModalCovering(1004, false);
        expect(setSpy).toHaveBeenLastCalledWith(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, true);

        setModalCovering(1003, false);
        expect(setSpy).toHaveBeenLastCalledWith(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, false);
    });

    it('does not overwrite the covering state when alert visibility changes', () => {
        setModalCovering(1006, true);
        mergeSpy.mockClear();
        setSpy.mockClear();

        willAlertModalBecomeVisible(true, true);

        expect(mergeSpy).toHaveBeenLastCalledWith(ONYXKEYS.RAM_ONLY_MODAL, {willAlertModalBecomeVisible: true, isPopover: true});
        expect(setSpy).not.toHaveBeenCalled();

        setModalCovering(1006, false);
    });

    it('closes a screen with modal content before it goes on', () => {
        // Given an open attachment, which is a screen and not a Modal component
        const calls: string[] = [];
        const unregister = setCloseModalScreen(() => calls.push('screen'));

        // When a shortcut or a notification closes what is open before it opens a page
        close(() => {
            calls.push('callback');
        });
        unregister();

        // Then the screen closes first, so the new page doesn't open above or behind it
        expect(calls).toEqual(['screen', 'callback']);
    });

    it('keeps the screen open when only the menu on top of it closes', () => {
        // Given a menu that is open on an attachment
        const closeScreen = jest.fn();
        const unregisterScreen = setCloseModalScreen(closeScreen);
        const unregisterMenu = setCloseModal(jest.fn());

        // When an item such as Rotate closes the menu and then runs
        const onSelected = jest.fn();
        close(onSelected);
        onModalDidClose();
        unregisterMenu();
        unregisterScreen();

        // Then the attachment stays, because the item works on it
        expect(onSelected).toHaveBeenCalledTimes(1);
        expect(closeScreen).not.toHaveBeenCalled();
    });

    it('closes the menu and the screen when everything has to close', () => {
        // Given a menu that is open on an attachment
        const calls: string[] = [];
        const unregisterScreen = setCloseModalScreen(() => calls.push('screen'));
        const unregisterMenu = setCloseModal(() => calls.push('menu'));

        // When the search opens, which closes all modals first
        close(
            () => {
                calls.push('callback');
            },
            false,
            true,
        );
        onModalDidClose();
        unregisterMenu();
        unregisterScreen();

        // Then nothing is left above or behind the search
        expect(calls).toEqual(['menu', 'screen', 'callback']);
    });

    it('does not count a screen as an open modal', () => {
        // Given an open attachment
        const unregister = setCloseModalScreen(jest.fn());

        // When its own Escape handler asks whether a modal is open above it
        const areModalsHidden = areAllModalsHidden();
        unregister();

        // Then the answer is no, or Escape would never close the attachment
        expect(areModalsHidden).toBe(true);
    });
});
