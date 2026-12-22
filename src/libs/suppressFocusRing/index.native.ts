import type {IsFocusRingSuppressed, SuppressFocusRing} from './types';

// Native controls do not use DOM focus-ring attributes or listeners.
const suppressFocusRing: SuppressFocusRing = () => {};
const isFocusRingSuppressed: IsFocusRingSuppressed = () => false;

export default suppressFocusRing;
export {isFocusRingSuppressed};
