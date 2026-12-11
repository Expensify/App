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
    const {currentSearchKey} = useSearchQueryContext();
    const accountingSubtabDefinition = useActiveAccountingSubtabDefinition();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(accountingSubtabDefinition ? SEARCH_TYPE_MENU_ICON_NAMES : ['Receipt', 'Document', 'Pencil', 'User', ...SAVED_SEARCH_ICON_NAMES]);
    const [policyInfo] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: staticPolicyInfoSelector});
    const activeSavedSearch = useActiveSavedSearch();
    const hasGroupPolicy = policyInfo?.hasGroupPolicy ?? false;
    const session = useSession();
    const accountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;

    const suggestedSearches = getSuggestedSearches(accountID);

    // Which other searches of the subtab the user can see is not known until the interactive menu reads the policies.
    const accountingSubtabSearch = accountingSubtabDefinition && currentSearchKey ? suggestedSearches[currentSearchKey] : undefined;
    if (accountingSubtabSearch) {
        return (
            <SearchTypeMenuNarrowContent
                tabs={[
                    {
                        key: accountingSubtabSearch.key,
                        icon: expensifyIcons[accountingSubtabSearch.icon],
                        title: translate(accountingSubtabSearch.translationPath),
                        sentryLabel: getSearchTypeMenuTabSentryLabel(accountingSubtabSearch.key),
                    },
                ]}
                activeTabKey={accountingSubtabSearch.key}
            />
        );
    }
    const reportsSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.REPORTS];
    const expensesSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.EXPENSES];
    const submitSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SUBMIT];

    const tabs: Array<TabSelectorBaseItem<SearchKey>> = [
        {key: reportsSearch.key, icon: expensifyIcons.Document, title: translate(reportsSearch.translationPath), sentryLabel: getSearchTypeMenuTabSentryLabel(reportsSearch.key)},
        {key: expensesSearch.key, icon: expensifyIcons.Receipt, title: translate(expensesSearch.translationPath), sentryLabel: getSearchTypeMenuTabSentryLabel(expensesSearch.key)},
    ];

    // Shown only while it is the open search, as the static menu can't tell whether the user has it
    const isMyExpensesActive = currentSearchKey === CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES;
    if (isMyExpensesActive) {
        const myExpensesSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES];
        tabs.push({
            key: myExpensesSearch.key,
            icon: expensifyIcons.User,
            title: translate(myExpensesSearch.translationPath),
            sentryLabel: getSearchTypeMenuTabSentryLabel(myExpensesSearch.key),
        });
    }

    if (hasGroupPolicy) {
        tabs.push({key: submitSearch.key, icon: expensifyIcons.Pencil, title: translate(submitSearch.translationPath), sentryLabel: getSearchTypeMenuTabSentryLabel(submitSearch.key)});
    }

    if (activeSavedSearch && currentSearchKey) {
        tabs.push({
            key: currentSearchKey,
            icon: expensifyIcons[getSavedSearchIconName(activeSavedSearch.query)],
            title: activeSavedSearch.name,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_TAB,
        });
    }

    // The saved search with this query is not an active one, because the search resolves to the fixed item instead
    const activeKey = activeSavedSearch || isMyExpensesActive ? currentSearchKey : getActiveKey(queryJSON.similarSearchHash, hasGroupPolicy, suggestedSearches);

    return (
        <SearchTypeMenuNarrowContent
            tabs={tabs}
            activeTabKey={activeKey}
        />
    );
}

export default StaticSearchTypeMenu;
