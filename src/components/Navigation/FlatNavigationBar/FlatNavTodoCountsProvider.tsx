/**
 * Shares one to-do classification among the section rows of the flat nav bar. Only the provider subscribes to the data
 * the classification reads, and only the rows that read the counts re-render when a count changes.
 */

import useDeferredTodoCounts from '@hooks/useDeferredTodoCounts';
import type {TodoCounts} from '@hooks/useTodoCounts';

import React, {createContext, useContext} from 'react';

const FlatNavTodoCountsContext = createContext<TodoCounts | undefined>(undefined);

type FlatNavTodoCountsProviderProps = {
    children: React.ReactNode;
};

function FlatNavTodoCountsProvider({children}: FlatNavTodoCountsProviderProps) {
    const counts = useDeferredTodoCounts();

    return <FlatNavTodoCountsContext.Provider value={counts}>{children}</FlatNavTodoCountsContext.Provider>;
}

/** Undefined until the first classification has run. */
function useFlatNavTodoCounts(): TodoCounts | undefined {
    return useContext(FlatNavTodoCountsContext);
}

export default FlatNavTodoCountsProvider;
export {useFlatNavTodoCounts};
