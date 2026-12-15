import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import ScrollView from '@components/ScrollView';
import {useSearchQueryContext, useSearchSelectionActions} from '@components/Search/SearchContext';

import useApproveTripsCount from '@hooks/useApproveTripsCount';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';
import useTodoCounts from '@hooks/useTodoCounts';

import type {SearchKey} from '@libs/SearchKeyUtils';
import navigateToCannedSpendSearch, {getCannedSpendSearchRoute} from '@libs/SearchNavigationUtils';
import type {SearchTypeMenuSection} from '@libs/SearchUIUtils';
import {getItemBadgeText, getLastSearchQuery, getSearchTypeMenuItemSentryLabel, getSectionBadgeText, SEARCH_TYPE_MENU_ICON_NAMES} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchFilters} from '@src/types/onyx';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {NativeScrollEvent, NativeSyntheticEvent, ScrollView as RNScrollView} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {useRoute} from '@react-navigation/native';
import React, {useContext, useLayoutEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import SavedSearchList from './SavedSearchList';
import SearchTypeMenuAccordion from './SearchTypeMenuAccordion';
import SearchTypeMenuItem from './SearchTypeMenuItem';

type SectionParams = {
    section: SearchTypeMenuSection;
    reportCounts: Record<string, number>;
    onItemPress: (key: SearchKey, query: string) => void;

    /** Filters that hold the query each item was last left with */
    searchFilters: OnyxEntry<SearchFilters>;
};

function Section({section, reportCounts, onItemPress, searchFilters}: SectionParams) {
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(SEARCH_TYPE_MENU_ICON_NAMES);

    const {currentSearchKey} = useSearchQueryContext();

    const [isExpanded, setIsExpanded] = useState(true);

    const isSavedSearchesSection = section.translationPath === 'search.savedSearchesMenuItemTitle';

    return (
        <SearchTypeMenuAccordion
            isExpanded={isExpanded}
            onSectionHeaderPress={() => {
                setIsExpanded((prevIsExpanded) => !prevIsExpanded);
            }}
            title={translate(section.translationPath)}
            badgeText={getSectionBadgeText(section.translationPath, reportCounts)}
        >
            {isSavedSearchesSection && <SavedSearchList />}
            {!isSavedSearchesSection &&
                section.menuItems.map((item) => {
                    const focused = item.key === currentSearchKey;
                    const icon = typeof item.icon === 'string' ? expensifyIcons[item.icon] : item.icon;

                    return (
                        <SearchTypeMenuItem
                            key={item.key}
                            title={translate(item.translationPath)}
                            icon={icon}
                            badgeText={getItemBadgeText(item.key, reportCounts)}
                            focused={focused}
                            onPress={() => onItemPress(item.key, item.searchQuery)}
                            linkRoute={getCannedSpendSearchRoute(item.key, item.searchQuery, getLastSearchQuery(searchFilters, item.key))}
                            sentryLabel={getSearchTypeMenuItemSentryLabel(item.key)}
                        />
                    );
                })}
        </SearchTypeMenuAccordion>
    );
}

function SearchTypeMenuWide() {
    const styles = useThemeStyles();
    const {singleExecution} = useSingleExecution();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const typeMenuSections = useSearchTypeMenuSectionsForNavigation();
    const [searchFilters] = useOnyx(ONYXKEYS.SEARCH_FILTERS);
    // Intentionally left enabled (no focus freeze): the wide menu renders in the search navigator's ExtraContent
    // slot, where useIsFocused() does not track visibility, so freezing on it would be unreliable.
    const {counts: todoCounts} = useTodoCounts();
    const approveTripsCount = useApproveTripsCount(typeMenuSections.some((section) => section.menuItems.some((item) => item.key === CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS)));
    const reportCounts = {...todoCounts, [CONST.SEARCH.SEARCH_KEYS.APPROVE_TRIPS]: approveTripsCount};

    const route = useRoute();
    const scrollViewRef = useRef<ComponentRef<typeof RNScrollView>>(null);
    const {saveScrollOffset, getScrollOffset} = useContext(ScrollOffsetContext);
    const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        // If the layout measurement is 0, it means the flash list is not displayed but the onScroll may be triggered with offset value 0.
        // We should ignore this case.
        if (e.nativeEvent.layoutMeasurement.height === 0) {
            return;
        }
        saveScrollOffset(route, e.nativeEvent.contentOffset.y);
    };

    const handleTypeMenuItemPress = singleExecution((searchKey: SearchKey, searchQuery: string) => {
        navigateToCannedSpendSearch(searchKey, searchQuery, getLastSearchQuery(searchFilters, searchKey), clearSelectedTransactions);
    });

    useLayoutEffect(() => {
        const scrollOffset = getScrollOffset(route);
        if (!scrollOffset || !scrollViewRef.current) {
            return;
        }
        scrollViewRef.current.scrollTo({y: scrollOffset, animated: false});
    }, [getScrollOffset, route]);

    const expenseReportsSection = typeMenuSections.find((section) => section.translationPath === 'search.tabs.expenseReports');
    const nonExpenseReportsSections = typeMenuSections.filter((section) => section.translationPath !== 'search.tabs.expenseReports');

    return (
        <ScrollView
            onScroll={onScroll}
            ref={scrollViewRef}
        >
            <View style={[styles.pb4, styles.mh3, styles.gap4]}>
                {!!expenseReportsSection && (
                    <Section
                        section={expenseReportsSection}
                        onItemPress={handleTypeMenuItemPress}
                        reportCounts={reportCounts}
                        searchFilters={searchFilters}
                    />
                )}

                {nonExpenseReportsSections.map((section) => (
                    <Section
                        key={section.translationPath}
                        section={section}
                        onItemPress={handleTypeMenuItemPress}
                        reportCounts={reportCounts}
                        searchFilters={searchFilters}
                    />
                ))}
            </View>
        </ScrollView>
    );
}

export default SearchTypeMenuWide;
