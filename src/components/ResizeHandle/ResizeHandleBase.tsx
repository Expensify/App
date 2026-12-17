/**
 * The draggable edge of a pane or a table column on web, with the range input that takes its keyboard focus inside it.
 * Both handles render it, so the code that goes from the handle to its input and back relies on this markup alone.
 */

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type React from 'react';

import type {KeyboardResizeInputProps} from './useKeyboardResize';

type ResizeHandleBaseProps = Omit<React.ComponentPropsWithRef<'div'>, 'children'> & {
    /** Props for the range input, from `useKeyboardResize`. */
    inputProps: KeyboardResizeInputProps;

    /** What screen readers call the input, e.g. "Resize panel". */
    label: string;

    /** The label Sentry and FullStory report the handle's interactions under. */
    sentryLabel: SentryLabel;

    /** The lines and hit areas drawn on the handle. */
    children?: React.ReactNode;
};

/** The handle an input rendered here sits in, which draws the line that shows where focus is. */
function getResizeHandle(input: HTMLInputElement): HTMLElement | null {
    return input.parentElement;
}

/** The range input inside a handle rendered here. */
function getResizeHandleInput(handle: Element): HTMLInputElement | null {
    return handle.querySelector('input[type="range"]');
}

/** A plain `div` because it relies on DOM pointer capture. */
function ResizeHandleBase({inputProps, label, sentryLabel, children, ...handleProps}: ResizeHandleBaseProps) {
    return (
        <div
            {...handleProps}
            data-sentry-label={sentryLabel}
            data-sentry-label-exact
        >
            <input
                {...inputProps}
                aria-label={label}
            />
            {children}
        </div>
    );
}

export default ResizeHandleBase;
export {getResizeHandle, getResizeHandleInput};
