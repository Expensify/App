import {PressableWithFeedback} from '@components/Pressable';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import clearSelectedText from '@libs/clearSelectedText/clearSelectedText';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import {setIsSearchTabHovered} from '@libs/Navigation/helpers/searchTabPreloadStore';
import Navigation from '@libs/Navigation/Navigation';
import {startNavigateToReportsTabSpans} from '@libs/telemetry/startTabNavigationSpans';

import navigationRef from '@navigation/navigationRef';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {lastExpensesSearchQuerySelector} from '@src/selectors/SearchFilters';

import type {ValueOf} from 'type-fest';

import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import getSearchTabRoute from './getSearchTabRoute';
import NAVIGATION_TABS from './NAVIGATION_TABS';
import TabBarItem from './TabBarItem';
import useSignedInLinkRoute from './useSignedInLinkRoute';
import useStoredSearchTabRoute from './useStoredSearchTabRoute';

type SearchTabButtonProps = {
    selectedTab: ValueOf<typeof NAVIGATION_TABS>;
    isWideLayout: boolean;

    /** Whether the wide-layout button uses the shorter row, for windows too short to fit the full-height rows */
    isCompact?: boolean;
};

function SearchTabButton({selectedTab, isWideLayout, isCompact = false}: SearchTabButtonProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['ReceiptMultiple']);
    const searchAccessibilityState = {selected: selectedTab === NAVIGATION_TABS.SEARCH};
    const navigateToSearch = async () => {
        if (selectedTab === NAVIGATION_TABS.SEARCH) {
            return;
        }
        clearSelectedText();
        const [session, lastSearchParams, searchFilters] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, ONYXKEYS.SEARCH_FILTERS]);
        const lastExpensesSearchQuery = lastExpensesSearchQuerySelector(searchFilters);
        interceptAnonymousUser(() => {
            startNavigateToReportsTabSpans();

            Navigation.navigate(getSearchTabRoute(navigationRef.getRootState(), lastSearchParams, lastExpensesSearchQuery));
        }, session);
    };
    const getSignedInLinkRoute = useSignedInLinkRoute();
    const searchTabRoute = getSignedInLinkRoute(useStoredSearchTabRoute());

    // The wide button gets no hover out when it goes away while hovered, on a switch to the narrow layout or an unmount.
    useEffect(() => () => setIsSearchTabHovered(false), [isWideLayout]);

    if (isWideLayout) {
        return (
            <PressableWithFeedback
                onPress={navigateToSearch}
                linkRoute={searchTabRoute}
                role={CONST.ROLE.TAB}
                accessibilityLabel={translate('common.spend')}
                accessibilityState={searchAccessibilityState}
                style={({hovered}) => [styles.leftNavigationTabBarItem, isCompact && styles.leftNavigationTabBarItemCompact, hovered && styles.navigationTabBarItemHovered]}
                sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.REPORTS}
                onHoverIn={() => setIsSearchTabHovered(true)}
                onHoverOut={() => setIsSearchTabHovered(false)}
            >
                {({hovered}) => (
                    <TabBarItem
                        icon={expensifyIcons.ReceiptMultiple}
                        label={translate('common.spend')}
                        isSelected={selectedTab === NAVIGATION_TABS.SEARCH}
                        isHovered={hovered}
                    />
                )}
            </PressableWithFeedback>
        );
    }

    return (
        <PressableWithFeedback
            onPress={navigateToSearch}
            linkRoute={searchTabRoute}
            role={CONST.ROLE.TAB}
            accessibilityLabel={translate('common.spend')}
            accessibilityState={searchAccessibilityState}
            wrapperStyle={styles.navigationTabBarSlot}
            style={styles.navigationTabBarItem}
            sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.REPORTS}
        >
            <TabBarItem
                icon={expensifyIcons.ReceiptMultiple}
                label={translate('common.spend')}
                isSelected={selectedTab === NAVIGATION_TABS.SEARCH}
                numberOfLines={1}
            />
        </PressableWithFeedback>
    );
}

export default SearchTabButton;
