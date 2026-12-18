import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import DomUtils from '@libs/DomUtils';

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

    /** Whether a recycled list cell hands browser focus to the cell now showing the focused item, or gives it up, when its item loses focus */
    shouldHandBackFocusOnRecycle?: boolean;
};

// The opted-in elements whose item is focused. A list can briefly render one item in two cells, so it can't rely on a
// single element.
const focusedElementRefs = new Set<FocusableRef>();

// The opted-in elements that held browser focus when their item lost focus, checked again in the next frame
const unfocusedElementRefs = new Set<FocusableRef>();
let handBackFocusFrame: number | undefined;
let isSyncingFocus = false;

function isSyncFocusInProgress(): boolean {
    return isSyncingFocus;
}

// Keep try/finally outside the hook so React Compiler can still compile it.
function focusWithSyncGuard(element: ComponentRef<typeof View> | HTMLElement | null): void {
    const wasSyncingFocus = isSyncingFocus;
    isSyncingFocus = true;
    try {
        element?.focus({preventScroll: true});
    } finally {
        isSyncingFocus = wasSyncingFocus;
    }
}

/**
 * Gives browser focus back to a cell showing the focused item, or blurs the cell if none takes it, in the next frame
 * rather than during the commit, so it can't start another render from inside this one. It only acts if the cell still
 * holds focus then: a plain arrow move has already focused the next row, and an element that took focus in the
 * meantime keeps it.
 */
function scheduleHandBackFocus(unfocusedElementRef: FocusableRef) {
    unfocusedElementRefs.add(unfocusedElementRef);
    if (handBackFocusFrame !== undefined) {
        return;
    }
    handBackFocusFrame = requestAnimationFrame(() => {
        handBackFocusFrame = undefined;
        const hasStaleFocus = [...unfocusedElementRefs].some((ref) => !focusedElementRefs.has(ref) && !!ref.current && ref.current === DomUtils.getActiveElement());
        unfocusedElementRefs.clear();
        if (!hasStaleFocus) {
            return;
        }
        // The set also holds the focused rows of lists on screens kept mounted underneath, where focus() does nothing,
        // so only an element that actually took focus ends the search
        for (const focusedRef of focusedElementRefs) {
            focusWithSyncGuard(focusedRef.current);
            if (!!focusedRef.current && focusedRef.current === DomUtils.getActiveElement()) {
                return;
            }
        }
        blurActiveElement();
    });
}

/**
 * Custom React hook created to handle sync of focus on an element when the user navigates through the app with keyboard.
 * When the user navigates through the app using the arrows and then the tab button, the focus on the element and the native focus of the browser differs.
 * To maintain consistency when an element is focused in the app, the focus() method is additionally called on the focused element to eliminate the difference between native browser focus and application focus.
 */
const useSyncFocusImplementation = (ref: FocusableRef, isFocused: boolean, {shouldSyncFocus = true, shouldHandBackFocusOnRecycle = false}: UseSyncFocusOptions = {}) => {
    // this hook can be used outside ScreenWrapperStatusContext (eg. in Popovers). So we to check if the context is present.
    // If we are outside context we don't have to look at transition status
    const contextValue = useContext(ScreenWrapperStatusContext);

    const didScreenTransitionEnd = contextValue ? contextValue.didScreenTransitionEnd : true;

    useLayoutEffect(() => {
        if (isFocused) {
            focusedItemRef = ref.current;
        }

        // A recycled cell would otherwise carry its focus ring onto the next item it shows
        if (!isFocused && shouldHandBackFocusOnRecycle && ref.current && ref.current === DomUtils.getActiveElement()) {
            scheduleHandBackFocus(ref);
        }

        if (!isFocused || !shouldSyncFocus || !didScreenTransitionEnd) {
            return;
        }

        focusWithSyncGuard(ref.current);
        if (!shouldHandBackFocusOnRecycle) {
            return;
        }
        focusedElementRefs.add(ref);
        return () => {
            focusedElementRefs.delete(ref);
        };

        // Re-running when the options change would focus the row again
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [didScreenTransitionEnd, isFocused, ref]);
};

export default useSyncFocusImplementation;
export {focusedItemRef, isSyncFocusInProgress};
