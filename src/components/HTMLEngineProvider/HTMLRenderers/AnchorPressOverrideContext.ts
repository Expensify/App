import {createContext} from 'react';

/** Lets a message override anchor presses without replacing the shared anchor renderer. */
const AnchorPressOverrideContext = createContext<(() => void) | undefined>(undefined);

export default AnchorPressOverrideContext;
