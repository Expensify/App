import type {ComposerRef} from '@components/Composer/types';
import {ALL_WIDE_RIGHT_MODALS} from '@components/WideRHPContextProvider/WIDE_RIGHT_MODALS';

import SCREENS from '@src/SCREENS';

import type {ComponentRef, RefObject} from 'react';
import type {TextInput} from 'react-native';

import {findFocusedRoute} from '@react-navigation/native';
import React from 'react';

import navigationRef from './Navigation/navigationRef';
import preventTextInputFocusOnFirstResponderOnce from './preventTextInputFocusOnFirstResponderOnce';

type ComposerType = 'main' | 'edit';

type FocusCallback = (shouldFocusForNonBlurInputOnTapOutside?: boolean) => void;

// There are two types of composer: general composer (edit composer) and main composer.
// The general composer callback will take priority if it exists.
const composerRef = React.createRef<ComposerRef>();
const editComposerRef = React.createRef<ComposerRef>();

/**
 * There can be 2 composers present at the same time. This ref is for the side panel.
 */
const sidePanelComposerRef: RefObject<ComponentRef<typeof TextInput> | ComposerRef | null> = React.createRef<ComponentRef<typeof TextInput> | ComposerRef>();

// There are two types of focus callbacks: priority and general
// Priority callback would take priority if it existed
let priorityFocusCallback: FocusCallback | null = null;
let focusCallback: FocusCallback | null = null;

/**
 * Register a callback to be called when focus is requested.
 * Typical uses of this would be call the focus on the ReportActionComposer.
 *
 * @param callback callback to register
 */
function onComposerFocus(callback: FocusCallback | null, isPriorityCallback = false) {
    if (isPriorityCallback) {
        priorityFocusCallback = callback;
    } else {
        focusCallback = callback;
    }
}

/**
 * Request focus on the ReportActionComposer
 */
function focus(shouldFocusForNonBlurInputOnTapOutside?: boolean) {
    if (!navigationRef.isReady()) {
        return;
    }

    // Use the current route so reports with locally initialized navigator state can refocus without focusing a covered report.
    const focusedRoute = findFocusedRoute(navigationRef.getRootState());
    if (!focusedRoute || (focusedRoute.name !== SCREENS.REPORT && !ALL_WIDE_RIGHT_MODALS.has(focusedRoute.name))) {
        return;
    }

    if (typeof priorityFocusCallback !== 'function' && typeof focusCallback !== 'function') {
        return;
    }

    if (typeof priorityFocusCallback === 'function') {
        priorityFocusCallback(shouldFocusForNonBlurInputOnTapOutside);
        return;
    }

    if (typeof focusCallback === 'function') {
        focusCallback();
    }
}

/**
 * Clear the registered focus callback
 */
function clear(isPriorityCallback = false) {
    if (isPriorityCallback) {
        editComposerRef.current = null;
        priorityFocusCallback = null;
    } else {
        focusCallback = null;
    }
}

/**
 * Exposes the current focus state of the report action composer.
 */
function isFocused(): boolean {
    return !!composerRef.current?.isFocused();
}

/**
 * Exposes the current focus state of the edit message composer.
 */
function isEditFocused(): boolean {
    return !!editComposerRef.current?.isFocused();
}

/**
 * This will prevent the composer's text input from focusing the next time it becomes the
 * first responder in the UIResponder chain. (iOS only, no-op on Android)
 */
function preventComposerFocusOnFirstResponderOnce() {
    preventTextInputFocusOnFirstResponderOnce(composerRef);
}

/**
 * This will prevent the edit composer's text input from focusing the next time it becomes the
 * first responder in the UIResponder chain. (iOS only, no-op on Android)
 */
function preventEditComposerFocusOnFirstResponderOnce() {
    preventTextInputFocusOnFirstResponderOnce(editComposerRef);
}

export default {
    composerRef,
    sidePanelComposerRef,
    onComposerFocus,
    focus,
    clear,
    isFocused,
    editComposerRef,
    isEditFocused,
    preventComposerFocusOnFirstResponderOnce,
    preventEditComposerFocusOnFirstResponderOnce,
};

export type {ComposerType};
