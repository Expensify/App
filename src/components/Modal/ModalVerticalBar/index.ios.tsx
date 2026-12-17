/**
 * Gives a modal its own bar in the vertical bar of a foldable iPhone, since a modal covers the screen's bar items.
 * The context is always provided, so headers know they are in a modal. They can add a back button only while the
 * window has room for the bar.
 */
import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';

import noop from 'lodash/noop';
import React, {useRef, useState} from 'react';

import type ModalVerticalBarProps from './types';

import ModalVerticalBarContext from './ModalVerticalBarContext';
import ModalVerticalBarStrip from './ModalVerticalBarStrip.ios';

/** A header in the modal that has a back button. */
type BackButtonOwner = {
    /** Order of the header's first add, kept on re-adds */
    order: number;

    /** What a press on the button does */
    onPress: () => void;
};

function ModalVerticalBar({children, isClosing = false}: ModalVerticalBarProps) {
    const hasVerticalBar = useHasVerticalBar();
    const insets = useSafeAreaInsets();
    const [backButtonOwners, setBackButtonOwners] = useState<BackButtonOwner[]>([]);
    // Keeps a re-adding header under later ones, so a press never goes back from a covered page.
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

    // Last header is the one on top.
    const currentOwner = backButtonOwners.at(-1);
    // A closing modal drops its header at once but covers the screen until the transition ends, so the button stays until
    // then, doing nothing on press.
    const [previousShownOwner, setPreviousShownOwner] = useState<BackButtonOwner | undefined>(currentOwner);
    const shownOwner = currentOwner ?? (isClosing ? previousShownOwner : undefined);
    if (shownOwner !== previousShownOwner) {
        setPreviousShownOwner(shownOwner);
    }
    // Without a side inset the content isn't next to the vertical bar, like in Split View or in onboarding's centered
    // card, so headers keep their own button.
    const hasRoomForBar = hasVerticalBar && (insets.left > 0 || insets.right > 0);
    const contextValue = {addBackButton: hasRoomForBar ? addBackButton : undefined};

    return (
        <ModalVerticalBarContext.Provider value={contextValue}>
            {children}
            {hasRoomForBar && !!shownOwner && <ModalVerticalBarStrip onBackButtonPress={currentOwner?.onPress ?? noop} />}
        </ModalVerticalBarContext.Provider>
    );
}

export default ModalVerticalBar;
