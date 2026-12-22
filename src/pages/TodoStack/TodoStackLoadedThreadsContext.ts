/**
 * The threads a to-do stack has loaded since it opened. A card loads its thread while it waits behind the top card, and
 * the set keeps it from loading the thread again once it moves to the top.
 */
import {createContext} from 'react';

const TodoStackLoadedThreadsContext = createContext<Set<string>>(new Set());

export default TodoStackLoadedThreadsContext;
