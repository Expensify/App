// Shares the tabs of the Spend tab row with the swipe over the results. Building the tabs goes through every report and
// transaction, so only the row does it, and only a change of the tab order renders the swipe area and the results in it again.
import type {SearchKey} from '@libs/SearchKeyUtils';

import type {SearchTypeMenuTabs} from '@pages/Search/hooks/useSearchTypeMenuTabs';

import type {ReactNode} from 'react';

import {deepEqual} from 'fast-equals';
import React, {createContext, useContext, useRef, useState} from 'react';

type SearchTypeMenuTabsActions = {
    shareTabs: (menuTabs: SearchTypeMenuTabs) => void;

    /** The tabs the row shows now, or undefined before the row has mounted. Not for use during render. */
    getTabs: () => SearchTypeMenuTabs | undefined;
};

const SearchTabKeysContext = createContext<SearchKey[]>([]);
const SearchTypeMenuTabsActionsContext = createContext<SearchTypeMenuTabsActions>({shareTabs: () => {}, getTabs: () => undefined});

function SearchTypeMenuTabsProvider({children}: {children: ReactNode}) {
    const menuTabsRef = useRef<SearchTypeMenuTabs>(undefined);
    const [tabKeys, setTabKeys] = useState<SearchKey[]>([]);

    const [actions] = useState<SearchTypeMenuTabsActions>(() => ({
        shareTabs: (menuTabs) => {
            menuTabsRef.current = menuTabs;
            const newTabKeys = menuTabs.tabs.filter((tab) => !tab.isDisabled || tab.key === menuTabs.activeTabKey).map((tab) => tab.key);
            setTabKeys((previousTabKeys) => (deepEqual(previousTabKeys, newTabKeys) ? previousTabKeys : newTabKeys));
        },
        getTabs: () => menuTabsRef.current,
    }));

    return (
        <SearchTypeMenuTabsActionsContext value={actions}>
            <SearchTabKeysContext value={tabKeys}>{children}</SearchTabKeysContext>
        </SearchTypeMenuTabsActionsContext>
    );
}

/** Keys of the tabs a swipe can open, in the order of the row */
function useSearchTabKeys() {
    return useContext(SearchTabKeysContext);
}

function useSearchTypeMenuTabsActions() {
    return useContext(SearchTypeMenuTabsActionsContext);
}

export default SearchTypeMenuTabsProvider;
export {useSearchTabKeys, useSearchTypeMenuTabsActions};
