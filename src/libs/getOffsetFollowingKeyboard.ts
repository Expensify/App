/**
 * The scroll math that keeps a focused field of the expense view in the middle of its inverted list while the keyboard
 * opens. Both functions are worklets, as the list is scrolled from the UI thread on each frame of the keyboard.
 */
/** Where the field was in its list when it was focused */
type FocusSnapshot = {
    /**
     * How far the field's middle is above the list's bottom edge at offset 0. The inverted list keeps its newest end at
     * its bottom edge, so this stays the same while the list changes size, as long as nothing scrolls it.
     */
    distanceFromListBottom: number;
    fieldHeight: number;
    offset: number;
};

/**
 * Where the field's middle goes: the list's middle, which keeps the whole field in sight even when the list is barely
 * taller than the field, like in landscape. A field taller than the list, with a long hint or error below its input,
 * gets its top at the list's top instead, which keeps the input in sight.
 */
function getFieldTargetCenter(listTop: number, listHeight: number, fieldHeight: number): number {
    'worklet';

    return listTop + Math.max(listHeight, fieldHeight) / 2;
}

/**
 * The list offset that has moved the field `share` of the way from where it was focused to the middle of the list, given
 * how tall the list is right now. The list's height comes from its layout on each frame rather than from the keyboard,
 * so whatever else changes it while the keyboard moves, like the header collapsing or the composer hiding, is accounted
 * for in the same frame. Where the list is on screen doesn't matter, as the field is placed against the list's own edges.
 */
function getOffsetFollowingKeyboard(snapshot: FocusSnapshot, listHeight: number, share: number): number {
    'worklet';

    // The target is taken from the list's top, so the rest of the list's height is how far it is above the bottom edge
    const targetDistanceFromListBottom = listHeight - getFieldTargetCenter(0, listHeight, snapshot.fieldHeight);
    // The list is inverted, so its offset grows toward the top of the expense: a higher offset moves the field down
    const centeringOffset = snapshot.distanceFromListBottom - targetDistanceFromListBottom;
    return Math.max(0, snapshot.offset + (centeringOffset - snapshot.offset) * Math.min(1, Math.max(0, share)));
}

export default getOffsetFollowingKeyboard;
export {getFieldTargetCenter};
export type {FocusSnapshot};
