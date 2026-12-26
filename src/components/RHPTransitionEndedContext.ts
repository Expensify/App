import {createContext} from 'react';

/** True once the right-hand panel has finished opening, so screens it remounts later (e.g. Next/Previous) don't wait for a transition that won't run. */
const RHPTransitionEndedContext = createContext(false);

export default RHPTransitionEndedContext;
