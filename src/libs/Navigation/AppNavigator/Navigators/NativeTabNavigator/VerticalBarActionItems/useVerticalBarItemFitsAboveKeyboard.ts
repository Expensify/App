/**
 * Whether an item of the vertical bar of a foldable iPhone still fits above a keyboard. UIKit lays the items of the bar
 * out from its top, below the status items, and folds every item into its own "more" button once the lowest one would
 * reach the keyboard, while it leaves the tab column where it is under the keyboard. How low the items sit depends on
 * the status items, which grow with a live activity, and how high the keyboard reaches depends on the keyboard, which is
 * taller with a row of suggestions, so the item is looked up where UIKit put it each time a keyboard opens.
 */
import useKeyboardState from '@hooks/useKeyboardState';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

import type {WindowFrame} from '@expensify/nitro-utils';

import {WindowBarsNitroModule} from '@expensify/nitro-utils';
import {useEffect, useEffectEvent, useState} from 'react';

type ItemPlacement = {
    /** The bottom of the item's view in the window, in points. */
    bottom: number;

    /** The height of the window the item was found in. */
    windowHeight: number;
};

/**
 * @param itemNativeID - The `nativeID` of the view of the lowest item.
 * @param isBarShown - Whether the screen whose bar holds the item is shown. UIKit takes the view of a covered screen out
 * of the window, so its item can't be found then, and a keyboard of another screen has nothing to do with its bar.
 * @returns false from when a keyboard that would make UIKit fold the item starts to open until it starts to close, true otherwise.
 */
function useVerticalBarItemFitsAboveKeyboard(itemNativeID: string, isBarShown: boolean): boolean {
    const {isKeyboardActive, keyboardActiveHeight} = useKeyboardState();
    const {windowHeight} = useWindowDimensions();
    const [itemPlacement, setItemPlacement] = useState<ItemPlacement>();
    // Once the item didn't fit, something else takes its place in the bar until the keyboard closes. The keyboard can
    // get shorter for a moment while it is open, as it does when a menu opens over it, and the item coming back for that
    // moment would close the menu.
    const [isItemOutOfRoom, setIsItemOutOfRoom] = useState(false);

    // The item comes back as soon as the keyboard starts to close, as UIKit gives back the items it folds then too. Where
    // UIKit puts the items can change while there is no keyboard, so a keyboard that opens again is measured against anew.
    if (!isKeyboardActive && (itemPlacement !== undefined || isItemOutOfRoom)) {
        setItemPlacement(undefined);
        setIsItemOutOfRoom(false);
    }

    const placeItem = useEffectEvent((frame: WindowFrame | undefined) => {
        if (!frame) {
            setIsItemOutOfRoom(true);
            return;
        }
        setItemPlacement({bottom: frame.y + frame.height, windowHeight});
    });

    useEffect(() => {
        // The item is looked up as the keyboard starts to open. UIKit never moves an item for a keyboard, it only takes
        // the items out of the window when it folds them, so the item is either where it stays or already gone. A bar
        // that comes back into view while the keyboard is open is looked up then.
        if (!isKeyboardActive || !isBarShown) {
            return;
        }
        let isCancelled = false;
        WindowBarsNitroModule.getFrameInWindow(itemNativeID).then((frame) => {
            if (isCancelled) {
                return;
            }
            placeItem(frame);
        });
        return () => {
            isCancelled = true;
        };
    }, [isKeyboardActive, isBarShown, itemNativeID]);

    if (isItemOutOfRoom) {
        return false;
    }
    if (!isKeyboardActive || itemPlacement === undefined) {
        return true;
    }
    // UIKit gives the item a slot that is larger than its view by a padding on each side, and keeps the slot some way
    // above the keyboard. A look-up from before a rotation or a fold says nothing about where UIKit puts the item now.
    const keyboardTop = windowHeight - keyboardActiveHeight;
    const isOutOfRoom =
        itemPlacement.windowHeight !== windowHeight || itemPlacement.bottom + variables.iosVerticalBarItemViewPadding + variables.iosVerticalBarItemKeyboardSpacing > keyboardTop;
    if (isOutOfRoom) {
        setIsItemOutOfRoom(true);
    }
    return !isOutOfRoom;
}

export default useVerticalBarItemFitsAboveKeyboard;
