import type {ComponentRef} from 'react';
import type {View} from 'react-native';

type FocusWithinCallbacks = {
    /** Called when an element inside the container takes focus, with that element's ID (empty when it has none) */
    onFocusIn: (focusedElementID: string) => void;

    /** Called when focus leaves the container. `hasNewTarget` is false when no element takes the focus. */
    onFocusOut: (hasNewTarget: boolean) => void;
};

/** Returns a function that removes the listeners. */
type AddFocusWithinListeners = (container: ComponentRef<typeof View> | HTMLElement | null, callbacks: FocusWithinCallbacks) => () => void;

export default AddFocusWithinListeners;
