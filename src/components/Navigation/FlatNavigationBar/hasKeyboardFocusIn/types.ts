/**
 * Whether keyboard focus is inside the element. Only keyboard focus counts: an item clicked with the mouse keeps focus too, and must not hold anything
 * open after the pointer leaves. Always false on native.
 */
type HasKeyboardFocusIn = (element: unknown) => boolean;

export default HasKeyboardFocusIn;
