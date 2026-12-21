// Static twin of SearchTypeMenuNarrow - used for fast perceived performance.
// Keep hooks and Onyx subscriptions to an absolute minimum; add new ones only
// when strictly necessary. UI must stay visually identical to the interactive version.
import {useSession} from '@components/OnyxListItemProvider';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';
import type {TabSelectorBaseItem} from '@components/TabSelector/types';

import useActiveSavedSearch from '@hooks/useActiveSavedSearch';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {buildFlatNavSections, getFlatNavNarrowTabs} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useActiveAccountingSubtabDefinition from '@libs/Navigation/FlatNav/useActiveAccountingSubtabDefinition';
import type {SearchKey} from '@libs/SearchKeyUtils';
import type {SearchTypeMenuItem} from '@libs/SearchUIUtils';
import {getSavedSearchIconName, getSearchTypeMenuTabSentryLabel, getSuggestedSearches, SAVED_SEARCH_ICON_NAMES, SEARCH_TYPE_MENU_ICON_NAMES} from '@libs/SearchUIUtils';

import {SearchTypeMenuNarrowContent} from '@pages/Search/SearchTypeMenuNarrow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import staticPolicyInfoSelector from './staticPolicyInfoSelector';

function getActiveKey(similarSearchHash: number, hasGroupPolicy: boolean, searches: Record<string, SearchTypeMenuItem>): SearchKey {
    const reportsSearch = searches[CONST.SEARCH.SEARCH_KEYS.REPORTS];
    const expensesSearch = searches[CONST.SEARCH.SEARCH_KEYS.EXPENSES];
    const submitSearch = searches[CONST.SEARCH.SEARCH_KEYS.SUBMIT];
    const candidates = [reportsSearch, expensesSearch, ...(hasGroupPolicy ? [submitSearch] : [])];
    return candidates.find((entry) => similarSearchHash === entry.similarSearchHash)?.key ?? reportsSearch.key;
}

function StaticSearchTypeMenu({queryJSON}: {queryJSON: SearchQueryJSON}) {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const isFlatNavEnabled = isBetaEnabled(CONST.BETAS.FLAT_NAV);
    const {currentSearchKey} = useSearchQueryContext();
    const accountingSubtabDefinition = useActiveAccountingSubtabDefinition();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(
        isFlatNavEnabled ? [...SEARCH_TYPE_MENU_ICON_NAMES, ...SAVED_SEARCH_ICON_NAMES] : ['Receipt', 'Document', 'Pencil', 'User', ...SAVED_SEARCH_ICON_NAMES],
    );
    const [policyInfo] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: staticPolicyInfoSelector});
    const activeSavedSearch = useActiveSavedSearch();
    const hasGroupPolicy = policyInfo?.hasGroupPolicy ?? false;
    const session = useSession();
    const accountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;

    const suggestedSearches = getSuggestedSearches(accountID);
    const reportsSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.REPORTS];
    const expensesSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.EXPENSES];
    const submitSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SUBMIT];
    const savedSearchTab: TabSelectorBaseItem<SearchKey> | undefined =
        activeSavedSearch && currentSearchKey
            ? {
                  key: currentSearchKey,
                  icon: expensifyIcons[getSavedSearchIconName(activeSavedSearch.query)],
                  title: activeSavedSearch.name,
                  sentryLabel: CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_TAB,
              }
            : undefined;

    const getTab = ({key, translationPath}: Pick<SearchTypeMenuItem, 'key' | 'translationPath'>, icon: TabSelectorBaseItem<SearchKey>['icon']): TabSelectorBaseItem<SearchKey> => ({
        key,
        icon,
        title: translate(translationPath),
        sentryLabel: getSearchTypeMenuTabSentryLabel(key),
    });

    if (isFlatNavEnabled && savedSearchTab) {
        // Reading the other saved searches is left to the interactive menu.
        return (
            <SearchTypeMenuNarrowContent
                tabs={[savedSearchTab]}
                activeTabKey={savedSearchTab.key}
            />
        );
    }

    if (isFlatNavEnabled) {
        // The interactive menu scopes its tabs with the same function, from the searches the Spend menu shows. Before it
        // reads the policies, the searches known to be visible are these and the open one, so a section can gain tabs
        // when the interactive menu takes over. All reports always comes with My reports under flat nav.
        const currentSearch = currentSearchKey ? suggestedSearches[currentSearchKey] : undefined;
        const visibleSearches = new Set([
            reportsSearch,
            suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS],
            expensesSearch,
            ...(hasGroupPolicy ? [submitSearch] : []),
            ...(currentSearch ? [currentSearch] : []),
        ]);
        const sectionTabs = getFlatNavNarrowTabs({
            sections: buildFlatNavSections({typeMenuSections: [{translationPath: 'common.spend', menuItems: [...visibleSearches]}], savedSearchItems: []}),
            searchKey: currentSearchKey,
            // Only saved searches depend on the network, and they are handled above.
            isOffline: false,
            accountingSubtabDefinition,
        });
        if (sectionTabs) {
            return (
                <SearchTypeMenuNarrowContent
                    tabs={sectionTabs.items.flatMap((item) => (item.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH ? [getTab(item, expensifyIcons[item.iconName])] : []))}
                    activeTabKey={currentSearchKey}
                />
            );
        }
    }

    // My reports and My expenses are shown only while they are the open search, as the static menu can't tell whether the user has them
    const isMyReportsActive = currentSearchKey === CONST.SEARCH.SEARCH_KEYS.MY_REPORTS;
    const isMyExpensesActive = currentSearchKey === CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES;
    const tabs: Array<TabSelectorBaseItem<SearchKey>> = [
        getTab(reportsSearch, expensifyIcons.Document),
        ...(isMyReportsActive ? [getTab(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS], expensifyIcons.Document)] : []),
        getTab(expensesSearch, expensifyIcons.Receipt),
        ...(isMyExpensesActive ? [getTab(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES], expensifyIcons.User)] : []),
    ];

    if (hasGroupPolicy) {
        tabs.push(getTab(submitSearch, expensifyIcons.Pencil));
    }

    if (savedSearchTab) {
        tabs.push(savedSearchTab);
    }

    // The saved search with this query is not an active one, because the search resolves to the fixed item instead
    const activeKey = activeSavedSearch || isMyExpensesActive || isMyReportsActive ? currentSearchKey : getActiveKey(queryJSON.similarSearchHash, hasGroupPolicy, suggestedSearches);

    return (
        <SearchTypeMenuNarrowContent
            tabs={tabs}
            activeTabKey={activeKey}
        />
    );
}

export default StaticSearchTypeMenu;
