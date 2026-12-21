import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ValueOf} from 'type-fest';

import React from 'react';

type GrowlAction = {
    label: string;
    onPress: () => void;
};

/** The set of growl variants the notification UI knows how to render. */
type GrowlType = typeof CONST.GROWL.SUCCESS | typeof CONST.GROWL.ERROR | typeof CONST.GROWL.WARNING | typeof CONST.GROWL.CELEBRATION;
type GrowlPosition = ValueOf<typeof CONST.GROWL.POSITION>;

type GrowlOptions = {
    bodyText: string;
    /** How long the growl stays on screen. `Infinity` keeps it until the user dismisses it or `Growl.hide()` is called with its nonce. */
    duration?: number;
    action?: GrowlAction;

    /** Position where the growl is anchored */
    position?: GrowlPosition;

    /** Overrides the default icon of the growl type */
    icon?: IconAsset;

    /** Replaces the icon of the growl with a loading spinner, for work that is still in progress */
    shouldShowSpinner?: boolean;

    /** Heading shown above the body text, used by the celebration growl */
    title?: string;
};

type GrowlShowOptions = GrowlOptions & {
    type: GrowlType;
};

type GrowlRef = {
    /** Shows the growl and returns its nonce, which identifies this growl for `hide` */
    show?: (options: GrowlShowOptions & {duration: number}) => number;

    /** Slides the growl with this nonce out, if it is the one shown */
    hide?: (nonce: number) => void;
};

const growlRef = React.createRef<GrowlRef>();
let resolveIsReadyPromise: undefined | ((value?: unknown) => void);
const isReadyPromise = new Promise((resolve) => {
    resolveIsReadyPromise = resolve;
});

function setIsReady() {
    if (!resolveIsReadyPromise) {
        return;
    }
    resolveIsReadyPromise();
}

/**
 * Show the growl notification
 * @returns the nonce of the growl, to pass to `hide`. It resolves once the growl is shown, and to undefined if there is no growl to show it.
 */
async function show({bodyText, type, duration, action, position, icon, shouldShowSpinner, title}: GrowlShowOptions): Promise<number | undefined> {
    // Default to a longer duration when there's an action button so users have time to tap it.
    const resolvedDuration = duration ?? (action ? CONST.GROWL.DURATION_WITH_ACTION : CONST.GROWL.DURATION);
    await isReadyPromise;
    return growlRef.current?.show?.({bodyText, type, duration: resolvedDuration, action, position, icon, shouldShowSpinner, title});
}

/**
 * Hide the growl with this nonce (resolved by show, error and success). Does nothing if it is not the shown growl any more.
 * Meant for growls shown with `duration: Infinity`, which never go away on their own.
 */
function hide(nonce: number) {
    growlRef.current?.hide?.(nonce);
}

/**
 * Show error growl.
 */
function error(options: GrowlOptions) {
    return show({...options, type: CONST.GROWL.ERROR});
}

/**
 * Show success growl
 */
function success(options: GrowlOptions) {
    return show({...options, type: CONST.GROWL.SUCCESS});
}

/**
 * Show a square growl with fireworks, used when the user finishes a whole list of work
 */
function celebrate(options: GrowlOptions & {title: string}) {
    show({duration: CONST.GROWL.DURATION_LONG, ...options, type: CONST.GROWL.CELEBRATION});
}

export default {
    show,
    error,
    success,
    hide,
    celebrate,
};

export type {GrowlRef, GrowlAction, GrowlPosition, GrowlType};

export {growlRef, setIsReady};
