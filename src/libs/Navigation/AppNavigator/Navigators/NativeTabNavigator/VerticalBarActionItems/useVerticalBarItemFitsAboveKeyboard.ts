/**
 * Whether an item of the vertical bar of a foldable iPhone still fits above a keyboard. UIKit lays the items of the bar
 * out from its top, below the status items, and folds every item into its own "more" button once the lowest one would
 * reach the keyboard, while it leaves the tab column where it is under the keyboard. How low the items sit depends on
 * the status items, which grow with a live activity, and how high the keyboard reaches depends on the keyboard, which is
 * taller with a row of suggestions, so the item is looked up where UIKit put it each time the keyboard or the window changes.
 */
import useKeyboardState from '@hooks/useKeyboardState';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

import {WindowBarsNitroModule} from '@expensify/nitro-utils';
import {useEffect, useState} from 'react';

/**
 * @param itemNativeID - The `nativeID` of the view of the lowest item.
 * @param isBarShown - Whether the screen whose bar holds the item is shown. UIKit takes the view of a covered screen out
 * of the window, so its item can't be found then, and a keyboard of another screen has nothing to do with its bar.
 * @returns false from when a keyboard that would make UIKit fold the item starts to open until it starts to close, true otherwise.
 */
function useVerticalBarItemFitsAboveKeyboard(itemNativeID: string, isBarShown: boolean): boolean {
    const {isKeyboardActive, keyboardActiveHeight} = useKeyboardState();
    const {windowHeight} = useWindowDimensions();
    // Only ever set while a keyboard is open. Once the item is out of room, something else takes its place and the window
    // no longer holds it, so a look-up after the keyboard changes, as it does when a menu opens over it, finds nothing and
    // the item stays out until the keyboard closes. The item coming back for a moment would close that menu.
    const [isItemOutOfRoom, setIsItemOutOfRoom] = useState(false);

    // The item comes back as soon as the keyboard starts to close, as UIKit gives back the items it folds then too.
    if (!isKeyboardActive && isItemOutOfRoom) {
        setIsItemOutOfRoom(false);
    }

    useEffect(() => {
        // UIKit never moves an item for a keyboard, it only takes the items out of the window when it folds them, so the
        // item is either where it stays or already gone.
        if (!isKeyboardActive || !isBarShown) {
            return;
        }
        let isCancelled = false;
        // UIKit gives the item a slot that is larger than its view by a padding on each side, and keeps the slot some way
        // above the keyboard.
        const keyboardTop = windowHeight - keyboardActiveHeight;
        WindowBarsNitroModule.getFrameInWindow(itemNativeID).then((frame) => {
            if (isCancelled) {
                return;
            }
            if (!frame || frame.y + frame.height + variables.iosVerticalBarItemViewPadding + variables.iosVerticalBarItemKeyboardSpacing > keyboardTop) {
                setIsItemOutOfRoom(true);
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [isKeyboardActive, keyboardActiveHeight, windowHeight, isBarShown, itemNativeID]);

    return !isItemOutOfRoom;
}

export default useVerticalBarItemFitsAboveKeyboard;
