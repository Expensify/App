import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

import {useContext, useLayoutEffect} from 'react';

// This mutable ref holds the currently focused item's ref.
// It enables external actions like calling .focus() from outside this hook,
// as demonstrated in this PR: https://github.com/Expensify/App/pull/59206
// eslint-disable-next-line import/no-mutable-exports
let focusedItemRef: ComponentRef<typeof View> | HTMLElement | null;

type FocusableRef = RefObject<ComponentRef<typeof View> | HTMLElement | null>;

type UseSyncFocusOptions = {
    /** Whether the element takes browser focus when its item is focused */
    shouldSyncFocus?: boolean;

    /**
     * Whether the element gives up browser focus when its item loses focus, for a list cell that is reused for another
     * item. It turns on the hand back of focus to another cell showing the focused item.
     */
    shouldBlurOnFocusLoss?: boolean;
};

// The opted-in elements whose item is focused. A list can briefly render one item in two cells, so it can't rely on a
// single element.
const focusedElementRefs = new Set<FocusableRef>();
let handBackFocusFrame: number | undefined;
let isSyncingFocus = false;

/**
 * Whether a focus event comes from this hook mirroring which item is focused, rather than from the user. A list that
 * moved its focus from such an event would move it back and forth between the cells it is mirrored to.
 */
function isSyncFocusInProgress() {
    return isSyncingFocus;
}

// Keep try/finally outside the hook so React Compiler can still compile it.
function syncFocus(element: ComponentRef<typeof View> | HTMLElement) {
    const wasSyncingFocus = isSyncingFocus;
    isSyncingFocus = true;
    try {
        element.focus({preventScroll: true});
    } finally {
        isSyncingFocus = wasSyncingFocus;
    }
}

/**
 * Gives browser focus back to a cell showing the focused item, in the next frame rather than during the commit, so it
 * can't start another render from inside this one. If something else took focus meanwhile, such as the list restoring
 * focus after reordering its rows, that focus stays.
 */
function scheduleHandBackFocus() {
    if (handBackFocusFrame !== undefined) {
        cancelAnimationFrame(handBackFocusFrame);
    }
    handBackFocusFrame = requestAnimationFrame(() => {
        handBackFocusFrame = undefined;
        if (document.activeElement && document.activeElement !== document.body) {
            return;
        }
        const focusedElement = [...focusedElementRefs].find((focusedRef) => focusedRef.current instanceof HTMLElement && focusedRef.current.isConnected)?.current;
        if (focusedElement) {
            syncFocus(focusedElement);
        }
    });
}

/**
 * Custom React hook created to handle sync of focus on an element when the user navigates through the app with keyboard.
 * When the user navigates through the app using the arrows and then the tab button, the focus on the element and the native focus of the browser differs.
 * To maintain consistency when an element is focused in the app, the focus() method is additionally called on the focused element to eliminate the difference between native browser focus and application focus.
 */
const useSyncFocusImplementation = (ref: FocusableRef, isFocused: boolean, {shouldSyncFocus = true, shouldBlurOnFocusLoss = false}: UseSyncFocusOptions = {}) => {
    // this hook can be used outside ScreenWrapperStatusContext (eg. in Popovers). So we to check if the context is present.
    // If we are outside context we don't have to look at transition status
    const contextValue = useContext(ScreenWrapperStatusContext);

    const didScreenTransitionEnd = contextValue ? contextValue.didScreenTransitionEnd : true;

    useLayoutEffect(() => {
        if (isFocused) {
            focusedItemRef = ref.current;
        }

        // A recycled list cell keeps the browser focus of the item it showed before, so its focus ring would follow it
        // onto whichever item it shows next. The cell now showing the focused item takes the focus back instead.
        if (!isFocused && shouldBlurOnFocusLoss && ref.current && ref.current === document.activeElement) {
            ref.current.blur();
            scheduleHandBackFocus();
        }

        if (!isFocused || !shouldSyncFocus || !didScreenTransitionEnd) {
            return;
        }

        if (ref.current) {
            syncFocus(ref.current);
        }
        if (!shouldBlurOnFocusLoss) {
            return;
        }
        focusedElementRefs.add(ref);
        return () => {
            focusedElementRefs.delete(ref);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [didScreenTransitionEnd, isFocused, ref]);
};

export default useSyncFocusImplementation;
export {focusedItemRef, isSyncFocusInProgress};
export type {UseSyncFocusOptions};
