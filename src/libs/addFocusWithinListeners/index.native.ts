import type AddFocusWithinListeners from './types';

// React Native views don't dispatch focusin and focusout events.
const addFocusWithinListeners: AddFocusWithinListeners = () => () => {};

export default addFocusWithinListeners;
