/** The wide Search header on an Accounting subtab, titled after the subtab, with the subtab's searches as tabs below the title. */
import {useSearchQueryContext} from '@components/Search/SearchContext';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorBaseItem} from '@components/TabSelector/types';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';

import {getActiveAccountingSubtab} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useAccountingSubtabs from '@libs/Navigation/FlatNav/useAccountingSubtabs';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getSearchTypeMenuTabSentryLabel, SEARCH_TYPE_MENU_ICON_NAMES} from '@libs/SearchUIUtils';

import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import React from 'react';
import {View} from 'react-native';

import SearchPageHeaderCommon from './SearchPageHeaderCommon';

type AccountingSubtabPageHeaderWideProps = {
    queryJSONType: SearchDataTypes;
};

function AccountingSubtabPageHeaderWide({queryJSONType}: AccountingSubtabPageHeaderWideProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {singleExecution} = useSingleExecution();
    const icons = useMemoizedLazyExpensifyIcons(SEARCH_TYPE_MENU_ICON_NAMES);
    const {currentSearchKey} = useSearchQueryContext();
    const subtabs = useAccountingSubtabs();
    const {navigateToItem} = useFlatNavNavigation();

    // A link can open a search the user cannot see. It has no tab to select, so the page keeps the search's own title.
    const activeSubtab = getActiveAccountingSubtab(subtabs, currentSearchKey);
    if (!activeSubtab) {
        return <SearchPageHeaderCommon queryJSONType={queryJSONType} />;
    }

    const tabs: Array<TabSelectorBaseItem<SearchKey>> = activeSubtab.items.map((item) => ({
        key: item.key,
        icon: icons[item.iconName],
        title: translate(item.translationPath),
        sentryLabel: getSearchTypeMenuTabSentryLabel(item.key),
    }));

    const openTab = (searchKey: SearchKey) => {
        const item = activeSubtab.items.find((subtabItem) => subtabItem.key === searchKey);
        if (!item) {
            return;
        }
        navigateToItem(item);
    };

    return (
        <>
            <SearchPageHeaderCommon
                queryJSONType={queryJSONType}
                accountingSubtabDefinition={activeSubtab.definition}
            />
            <View style={styles.ph5}>
                <TabSelectorContextProvider activeTabKey={currentSearchKey}>
                    <TabSelectorBase
                        contentContainerStyles={[styles.ph0, styles.pb0, styles.flexGrow0]}
                        tabs={tabs}
                        activeTabKey={currentSearchKey}
                        onTabPress={singleExecution(openTab)}
                    />
                </TabSelectorContextProvider>
            </View>
        </>
    );
}

export default AccountingSubtabPageHeaderWide;
