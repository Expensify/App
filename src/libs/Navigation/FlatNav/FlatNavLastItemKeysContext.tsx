/** Remembers the search the user last had open in each flat nav section, so returning to a section reopens it. */
import type {SearchKey} from '@libs/SearchKeyUtils';

import React, {createContext, useContext, useState} from 'react';

import type {FlatNavLastItemKeys} from './types';

import {getUpdatedFlatNavLastItemKeys} from './FlatNavUtils';

const FlatNavLastItemKeysContext = createContext<FlatNavLastItemKeys>({});

type FlatNavLastItemKeysProviderProps = {
    /** The signed in account. Another account starts with nothing remembered, since its sections can differ. */
    accountID: number;

    /** The key of the current search, which outlives the Search page, so a section left for another tab keeps its search */
    currentSearchKey: SearchKey | undefined;

    children: React.ReactNode;
};

/** The keys live for the session: after a reload only the section of the restored search remembers an item. */
function FlatNavLastItemKeysProvider({accountID, currentSearchKey, children}: FlatNavLastItemKeysProviderProps) {
    const [state, setState] = useState<{accountID: number; lastItemKeys: FlatNavLastItemKeys}>({accountID, lastItemKeys: {}});
    const accountLastItemKeys = state.accountID === accountID ? state.lastItemKeys : {};
    const updatedLastItemKeys = getUpdatedFlatNavLastItemKeys(accountLastItemKeys, currentSearchKey);
    // Updated during render, so the keys follow the search on the render that changes it. The update stops once
    // getUpdatedFlatNavLastItemKeys returns the object it was given.
    if (state.accountID !== accountID || updatedLastItemKeys !== state.lastItemKeys) {
        setState({accountID, lastItemKeys: updatedLastItemKeys});
    }
    return <FlatNavLastItemKeysContext value={updatedLastItemKeys}>{children}</FlatNavLastItemKeysContext>;
}

/** The search the user last had open in each flat nav section */
function useFlatNavLastItemKeys(): FlatNavLastItemKeys {
    return useContext(FlatNavLastItemKeysContext);
}

export {FlatNavLastItemKeysProvider, useFlatNavLastItemKeys};
