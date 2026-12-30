/** Returns a function that removes the listener. */
type AddWindowFocusListener = (callback: () => void) => () => void;

export default AddWindowFocusListener;
