/**
 * The expense threads the violation fixer has loaded since it opened. A card loads its thread while it waits behind the
 * top card, and the set keeps it from loading the thread again once it moves to the top.
 */
import {createContext} from 'react';

const ViolationFixerLoadedThreadsContext = createContext<Set<string>>(new Set());

export default ViolationFixerLoadedThreadsContext;
