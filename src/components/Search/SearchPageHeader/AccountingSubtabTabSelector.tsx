/** The searches of the current Accounting subtab, as tabs between the page title and the search bar on wide layouts. */
import {useSearchQueryContext} from '@components/Search/SearchContext';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorBaseItem} from '@components/TabSelector/types';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';

import type {AccountingSubtabDefinition} from '@libs/Navigation/FlatNav/types';
import useAccountingSubtabs from '@libs/Navigation/FlatNav/useAccountingSubtabs';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getSearchTypeMenuTabSentryLabel, SEARCH_TYPE_MENU_ICON_NAMES} from '@libs/SearchUIUtils';

import React from 'react';
import {View} from 'react-native';

type AccountingSubtabTabSelectorProps = {
    subtabDefinition: AccountingSubtabDefinition;
};

function AccountingSubtabTabSelector({subtabDefinition}: AccountingSubtabTabSelectorProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {singleExecution} = useSingleExecution();
    const icons = useMemoizedLazyExpensifyIcons(SEARCH_TYPE_MENU_ICON_NAMES);
    const {currentSearchKey} = useSearchQueryContext();
    const subtabs = useAccountingSubtabs();
    const {navigateToItem} = useFlatNavNavigation();

    const items = subtabs.find((subtab) => subtab.definition.id === subtabDefinition.id)?.items ?? [];

    const tabs: Array<TabSelectorBaseItem<SearchKey>> = items.map((item) => ({
        key: item.key,
        icon: icons[item.iconName],
        title: translate(item.translationPath),
        sentryLabel: getSearchTypeMenuTabSentryLabel(item.key),
    }));

    const openTab = (searchKey: SearchKey) => {
        const item = items.find((subtabItem) => subtabItem.key === searchKey);
        if (!item) {
            return;
        }
        navigateToItem(item);
    };

    return (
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
    );
}

export default AccountingSubtabTabSelector;
