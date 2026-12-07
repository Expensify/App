/**
 * Resizing from a focused handle on web: the arrow keys move its edge in fixed steps, and Enter or Space do what a click
 * does. Shared by panes and table columns, so both read the same to assistive technology.
 *
 * Keyboard focus goes to a hidden native range input inside the handle rather than to the handle itself. Windows screen
 * readers in browse mode keep the arrow keys for their own navigation on a focusable separator, so the keys never reach
 * the page, while on a range input they switch to focus mode and pass them through. Screen readers also adjust a range
 * input with their own slider commands, which set its value without sending any key events. Narrator does that even in scan
 * mode, where it keeps the arrow keys: its left arrow lowers the value and its right arrow raises it.
 */
import useLocalize from '@hooks/useLocalize';

import {RANGE_INPUT_KEYS, isRangeInputKey} from '@libs/RangeInputUtils';

import CONST from '@src/CONST';

import type React from 'react';
import type {RefObject} from 'react';

import {useRef} from 'react';

import getDraggedSize from './getDraggedSize';
import getKeyboardResizeAction from './getKeyboardResizeAction';

/** Arrow-key size painted on a handle's target but not stored yet. */
type KeyboardResize<Target> = {
    target: Target;

    /** The size before the first arrow press. */
    startSize: number;

    /** The size the last arrow press painted. */
    size: number;
};

type UseKeyboardResizeParams<Target> = {
    /**
     * The arrow-key size not stored yet, `null` at rest. Owned by the caller, so code set up before this hook can read it,
     * e.g. to keep painted sizes through renders while it's set.
     */
    keyboardResizeRef: RefObject<KeyboardResize<Target> | null>;

    /** A drag owns the size until it ends, so keys do nothing meanwhile. */
    isDragging: () => boolean;

    /** The size the first arrow press steps from, `undefined` when there's none yet. */
    readSize: (target: Target) => number | undefined;

    /** Paints a size ahead of React. The size is stored once the key is released. */
    paintSize: (target: Target, size: number) => void;

    /** Stores the size the arrow keys painted. */
    settleSize: (keyboardResize: KeyboardResize<Target>) => void;

    /** Enter or Space, which do what a click does. */
    onActivate: (target: Target) => void;

    /** The input took keyboard focus, or a key acted on an input a pointer press focused, so its handle should show where it is. */
    onShowFocus: (handle: HTMLElement) => void;

    /** Called after the size the arrow keys painted is stored on blur. */
    onBlur: () => void;
};

/**
 * A left edge's range input holds where the edge sits, mirrored between the bounds, so it needs an upper bound. Without one
 * every size would map to the lower bound and the input couldn't move.
 */
type EdgeBounds<Target> =
    | {
          /** The handle sits on its target's left edge, so the left arrow widens the target. */
          isLeftEdge: true;

          /** The same bounds a drag is held to. */
          getBounds: (target: Target) => {min: number; max: number};
      }
    | {
          isLeftEdge?: false;
          getBounds: (target: Target) => {min: number; max?: number};
      };

type KeyboardResizeInputProps = Pick<
    React.ComponentPropsWithoutRef<'input'>,
    'type' | 'role' | 'min' | 'max' | 'step' | 'value' | 'tabIndex' | 'aria-valuetext' | 'style' | 'onKeyDown' | 'onKeyUp' | 'onChange' | 'onFocus' | 'onBlur'
>;

type KeyboardResizeController<Target> = {
    /** Props for the range input inside the handle, which takes keyboard focus and holds `size`. The caller adds its label. */
    getKeyboardInputProps: (target: Target, bounds: {size: number; min: number; max: number}) => KeyboardResizeInputProps;
};

// DOM `input` styles, which the React Native style system can't type. The input fills the handle, so a screen reader outlines
// the edge itself, and it's invisible and lets every pointer event through, so presses and drags reach the handle.
const RANGE_INPUT_STYLE: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    margin: 0,
    opacity: 0,
    pointerEvents: 'none',
};

function useKeyboardResize<Target>(params: UseKeyboardResizeParams<Target> & EdgeBounds<Target>): KeyboardResizeController<Target> {
    const {keyboardResizeRef, isDragging, readSize, getBounds, paintSize, settleSize, onActivate, onShowFocus, onBlur} = params;
    const isLeftEdge = !!params.isLeftEdge;
    const {translate} = useLocalize();

    /** Set while an arrow, Home, End or a Page key is held with a modifier, so the step the browser makes on the range input on its own is ignored. */
    const isModifiedKeyHeldRef = useRef(false);

    /** Shared by key release, blur, value changes and Enter or Space. */
    const commitKeyboardResize = () => {
        const keyboardResize = keyboardResizeRef.current;

        if (!keyboardResize) {
            return;
        }

        // eslint-disable-next-line no-param-reassign -- the caller owns the ref, so code set up before this hook can read it
        keyboardResizeRef.current = null;
        settleSize(keyboardResize);
    };

    /** The input fills its handle, which draws the line that shows where focus is. */
    const showFocus = (input: HTMLInputElement) => {
        if (!input.parentElement) {
            return;
        }

        onShowFocus(input.parentElement);
    };

    /**
     * Turns a size into the range input's value, and a value back into a size. On a left edge the value is where the edge
     * sits, as in a window splitter, so lowering it widens the target the way the left arrow does, also when a screen reader
     * lowers it with its own left arrow or slider command. That mirror is its own inverse, so one function goes both ways.
     * Elsewhere the value is the size itself.
     */
    const mirrorOnLeftEdge = (target: Target, sizeOrValue: number) => {
        // Read from `params`, not the destructured values, so TypeScript narrows to the left edge's bounds, whose `max` is required.
        if (!params.isLeftEdge) {
            return sizeOrValue;
        }

        const {min, max} = params.getBounds(target);
        return min + max - sizeOrValue;
    };

    const stepSize = (target: Target, step: number, input: HTMLInputElement) => {
        // Blur commits before focus reaches another handle, so this only guards against a missed blur.
        if (keyboardResizeRef.current && keyboardResizeRef.current.target !== target) {
            commitKeyboardResize();
        }

        const pendingResize = keyboardResizeRef.current;
        const size = pendingResize?.size ?? readSize(target);

        if (size === undefined) {
            return;
        }

        const steppedSize = getDraggedSize(size, step, getBounds(target));

        // A size already past the bound would otherwise jump to it, against the arrow pressed.
        if (Math.sign(steppedSize - size) !== Math.sign(step)) {
            return;
        }

        // eslint-disable-next-line no-param-reassign -- the caller owns the ref, so code set up before this hook can read it
        keyboardResizeRef.current = {target, startSize: pendingResize?.startSize ?? size, size: steppedSize};
        paintSize(target, steppedSize);

        // Nothing renders until the key is released, so screen readers would otherwise announce the old size on each press.
        // eslint-disable-next-line no-param-reassign -- the input's DOM value is updated ahead of React, the same as the painted size
        input.value = String(mirrorOnLeftEdge(target, steppedSize));
        input.setAttribute('aria-valuetext', translate('common.widthInPixels', {width: steppedSize}));
    };

    const resizeFromKey = (target: Target, event: React.KeyboardEvent<HTMLInputElement>) => {
        const action = getKeyboardResizeAction(event);

        if (!action || isDragging()) {
            // The range input would otherwise move its own value, outside the steps and bounds the handle keeps to. End would
            // otherwise jump a column to its unbounded maximum.
            if (isRangeInputKey(event)) {
                event.preventDefault();
                return;
            }

            // A modified key keeps its browser and OS shortcut, e.g. Alt+Left goes back in Chrome, so it isn't prevented. Chrome
            // also steps the range input on a modified arrow the same as on a plain one, which `resizeFromValue` ignores until the
            // key is released.
            if (RANGE_INPUT_KEYS.has(event.key)) {
                isModifiedKeyHeldRef.current = true;
            }

            return;
        }

        // Otherwise the arrows also move the range input's own value or scroll sideways, Space scrolls the page, and Enter
        // reaches global shortcuts.
        event.preventDefault();
        event.stopPropagation();

        // A pointer focus shows nothing, so the first key press does.
        showFocus(event.currentTarget);

        if (action.type === 'moveEdge') {
            stepSize(target, isLeftEdge ? -action.travel : action.travel, event.currentTarget);
            return;
        }

        // Holding the key would otherwise repeat the click on every repeat.
        if (event.repeat) {
            return;
        }

        commitKeyboardResize();
        onActivate(target);
    };

    /**
     * A screen reader's own slider commands, e.g. VoiceOver's or Narrator's, set the value without sending any key event.
     * Each change moves one keyboard step its way, the same as an arrow press, and is stored right away, since no key
     * release follows.
     */
    const resizeFromValue = (target: Target, renderedSize: number, event: React.ChangeEvent<HTMLInputElement>) => {
        if (isDragging() || isModifiedKeyHeldRef.current) {
            return;
        }

        const pendingResize = keyboardResizeRef.current?.target === target ? keyboardResizeRef.current : null;

        // The screen reader moved the value the input showed. That's the rendered size, since React puts the input back on it
        // after each change and each render until the stored size renders, or a held arrow's size it set on the DOM since the
        // last render. Comparing with the stored size instead would read a second command before that render as going backwards.
        // A command moves the value by the input's 1px step, far less than the keyboard step between those two sizes, so it
        // moved from whichever one it's closer to.
        const requestedSize = mirrorOnLeftEdge(target, Number(event.currentTarget.value));
        const isFromPendingSize = !!pendingResize && Math.abs(requestedSize - pendingResize.size) < Math.abs(requestedSize - renderedSize);
        const direction = Math.sign(requestedSize - (isFromPendingSize && pendingResize ? pendingResize.size : renderedSize));

        if (!direction) {
            return;
        }

        showFocus(event.currentTarget);
        stepSize(target, direction * CONST.RESIZE_HANDLE.KEYBOARD_STEP, event.currentTarget);
        commitKeyboardResize();
    };

    const getKeyboardInputProps: KeyboardResizeController<Target>['getKeyboardInputProps'] = (target, {size, min, max}) => ({
        type: 'range',
        // A range input is a slider without it, but the Enter shortcut of a page's primary button only stands down for a focused
        // element whose role attribute is set. Without it, Enter on the handle would reset the size and submit the page.
        role: CONST.ROLE.SLIDER,
        // Widened to take in a size already past a bound, which the arrow keys leave alone, since the browser would otherwise
        // move the value inside the bounds. On a left edge the largest size has the lowest value.
        min: mirrorOnLeftEdge(target, isLeftEdge ? Math.max(max, size) : Math.min(min, size)),
        max: mirrorOnLeftEdge(target, isLeftEdge ? Math.min(min, size) : Math.max(max, size)),
        // The browser rounds a range input's value onto its step, so every whole width has to be a valid value.
        step: 1,
        value: mirrorOnLeftEdge(target, size),
        // Safari leaves form controls other than text fields out of the Tab order by default, unless their tabindex is set.
        tabIndex: 0,
        // Screen readers otherwise announce the size as a percentage of the range.
        // eslint-disable-next-line @typescript-eslint/naming-convention -- the DOM names this attribute, so it can't follow the naming convention
        'aria-valuetext': translate('common.widthInPixels', {width: size}),
        style: RANGE_INPUT_STYLE,
        onKeyDown: (event) => resizeFromKey(target, event),
        onKeyUp: () => {
            isModifiedKeyHeldRef.current = false;
            commitKeyboardResize();
        },
        onChange: (event) => resizeFromValue(target, size, event),
        onFocus: (event) => {
            // Pointer presses focus the input too, and show nothing until a key acts on it.
            if (!event.currentTarget.matches(':focus-visible')) {
                return;
            }

            showFocus(event.currentTarget);
        },
        onBlur: () => {
            isModifiedKeyHeldRef.current = false;
            commitKeyboardResize();
            onBlur();
        },
    });

    return {getKeyboardInputProps};
}

export default useKeyboardResize;
export type {KeyboardResize, KeyboardResizeInputProps};
