import type AddWindowFocusListener from './types';

// Native has no browser window to focus.
const addWindowFocusListener: AddWindowFocusListener = () => () => {};

export default addWindowFocusListener;
