/**
 * Gives a modal a bar of its own in the vertical bar of a foldable iPhone. A modal covers the screen it is shown over and
 * that screen's bar items, so a back button in the modal's header can only move into the vertical bar through a bar that
 * belongs to the modal.
 *
 * Every modal is wrapped, while most never have a header with a back button, and only a foldable iPhone has a vertical bar.
 * So the modal only keeps track of the headers here, and reads the vertical bar and draws the bar once one of them adds
 * its button, which a header only does when the window has a vertical bar.
 */
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';

import noop from 'lodash/noop';
import React, {useRef, useState} from 'react';

import type ModalVerticalBarProps from './types';

import ModalVerticalBarContext from './ModalVerticalBarContext';
import ModalVerticalBarStrip from './ModalVerticalBarStrip';

/** A header in the modal that has a back button. */
type BackButtonOwner = {
    /** The order the header first added its button in. A header that adds it again keeps this place. */
    order: number;

    /** What a press on the button does */
    onPress: () => void;
};

function ModalVerticalBar({children, isClosing = false}: ModalVerticalBarProps) {
    const insets = useSafeAreaInsets();
    const [backButtonOwners, setBackButtonOwners] = useState<BackButtonOwner[]>([]);
    // A header adds its button again whenever what its effect depends on changes. It must not move above the headers
    // that came after it then, or a press would go back from a page that is covered.
    const headerOrders = useRef<Map<string, number> | null>(null);

    const addBackButton = (headerID: string, onPress: () => void) => {
        if (!headerOrders.current) {
            headerOrders.current = new Map();
        }
        let order = headerOrders.current.get(headerID);
        if (order === undefined) {
            order = headerOrders.current.size;
            headerOrders.current.set(headerID, order);
        }
        const owner = {order, onPress};
        setBackButtonOwners((owners) => [...owners, owner].sort((first, second) => first.order - second.order));
        return () => setBackButtonOwners((owners) => owners.filter((currentOwner) => currentOwner !== owner));
    };
    const contextValue = {addBackButton};

    // The header that came last is the one on top, e.g. a page of a modal that shows one page after another.
    const currentOwner = backButtonOwners.at(-1);
    // A closing modal drops its content, and with it the header, at once, but stays over the screen and its bar until the
    // transition ends. The button stays until then, so the vertical bar is never left without one, and a press does
    // nothing, as the header already went back. A modal whose headers had no button left before it closed keeps none.
    const [previousShownOwner, setPreviousShownOwner] = useState<BackButtonOwner | undefined>(currentOwner);
    const shownOwner = currentOwner ?? (isClosing ? previousShownOwner : undefined);
    if (shownOwner !== previousShownOwner) {
        setPreviousShownOwner(shownOwner);
    }
    // In Split View the window leaves the vertical bar out of its safe area, so the modal lays its content over the bar,
    // and its headers keep their own button. The side that meets the other app has no inset either, while the vertical
    // bar's side always has one outside Split View, so no side inset at all means there is no room for the bar. The
    // vertical bar itself is only read once a header adds a button, so a modal doesn't watch it for nothing.
    const hasSideInset = insets.left > 0 || insets.right > 0;

    return (
        <ModalVerticalBarContext.Provider value={hasSideInset ? contextValue : undefined}>
            {children}
            {hasSideInset && !!shownOwner && <ModalVerticalBarStrip onBackButtonPress={currentOwner?.onPress ?? noop} />}
        </ModalVerticalBarContext.Provider>
    );
}

export default ModalVerticalBar;
