/**
 * The scroll math that keeps a focused field of the expense view in the middle of its inverted list while the keyboard
 * opens. Both functions are worklets, as the list is scrolled from the UI thread on each frame of the keyboard.
 */
import {EXTRA_SCROLL_PADDING} from './getScrollDeltaToReveal';

/** Where the list and the field were when the field was focused, in window coordinates */
type FocusSnapshot = {
    listTop: number;
    listHeight: number;
    fieldCenter: number;
    fieldHeight: number;
    offset: number;

    /** How far the keyboard had opened, from 0 for closed to 1 for open */
    keyboardProgress: number;
};

/**
 * Where the field's middle goes: the list's middle, unless the field is too tall to fit there with the hint or error
 * below its input. Its top then goes to the list's top instead, which keeps the input in sight.
 */
function getFieldTargetCenter(listTop: number, listHeight: number, fieldHeight: number): number {
    'worklet';

    return Math.max(listTop + listHeight / 2, listTop + EXTRA_SCROLL_PADDING + fieldHeight / 2);
}

/** The list offset that, once the keyboard has opened by `keyboardProgress`, has moved the field that far toward the middle of the list */
function getOffsetFollowingKeyboard(snapshot: FocusSnapshot, keyboardProgress: number, keyboardHeight: number, bottomSafeAreaPadding: number): number {
    'worklet';

    // The keyboard also covers the bottom safe area padding below the composer, so the list loses the rest of its height
    const listShrinkLeft = (keyboardHeight - bottomSafeAreaPadding) * (1 - snapshot.keyboardProgress);
    // The inverted list keeps its offset while it shrinks, so the field rises along with the list's bottom edge
    const finalFieldCenter = snapshot.fieldCenter - listShrinkLeft;
    const finalTargetCenter = getFieldTargetCenter(snapshot.listTop, snapshot.listHeight - listShrinkLeft, snapshot.fieldHeight);
    const share = snapshot.keyboardProgress < 1 ? Math.min(1, Math.max(0, (keyboardProgress - snapshot.keyboardProgress) / (1 - snapshot.keyboardProgress))) : 1;
    // The list is inverted, so its offset grows toward the top of the expense: a higher offset moves the field down
    return Math.max(0, snapshot.offset + (finalTargetCenter - finalFieldCenter) * share);
}

export default getOffsetFollowingKeyboard;
export {getFieldTargetCenter};
export type {FocusSnapshot};
