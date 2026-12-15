/**
 * The page the flat nav Saved section opens when there are no saved searches.
 */
import EmptyStateComponent from '@components/EmptyStateComponent';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import TabRootScrollViewMarker from '@components/Navigation/TabBarBottomContent/TabRootScrollViewMarker';
import useTabRootScreenWrapperProps from '@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import TopBar from '@components/Navigation/TopBar';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useDocumentTitle from '@hooks/useDocumentTitle';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {buildFlatNavSavedSearchItems} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import Navigation from '@libs/Navigation/Navigation';
import {getCannedSpendSearchRoute, getSpendTabSearch, navigateToSpendTab} from '@libs/SearchNavigationUtils';
import {cancelSpan} from '@libs/telemetry/activeSpans';
import {cancelNavigateToReportsSpans} from '@libs/telemetry/navigateToReportsSpans';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import {lastExpensesSearchQuerySelector} from '@src/selectors/SearchFilters';

import {useFocusEffect, useIsFocused} from '@react-navigation/native';
import React from 'react';

function SavedSearchesEmptyPage() {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate, localeCompare} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['Bookmark']);
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const [lastExpensesSearchQuery] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: lastExpensesSearchQuerySelector});
    const tabRootScreenWrapperProps = useTabRootScreenWrapperProps(NAVIGATION_TABS.SEARCH);
    const scrollProps = useTabRootScrollProps([styles.flexGrow1, styles.flexShrink0], {fillsVisibleArea: true});
    const title = translate('search.savedSearchesMenuItemTitle');
    useDocumentTitle(title);

    // The page is reachable by URL, browser history or a saved search synced from another device, so it hands over to
    // the saved search the Saved row opens once there is one. Pending deletes cannot be opened, so they keep the page.
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const {getItemRoute} = useFlatNavNavigation();
    const savedSearchToOpen = buildFlatNavSavedSearchItems({savedSearches, localeCompare}).find((item) => !item.isDisabled);
    const {isBetaEnabledOrUnknown} = usePermissions();
    // Without flat nav there is no Saved entry to come back to, so a URL or history entry leads to Expenses instead.
    const isFlatNavDisabled = isBetaEnabledOrUnknown(CONST.BETAS.FLAT_NAV) === false;
    let redirectRoute: Route | undefined;
    if (isFlatNavDisabled) {
        redirectRoute = getCannedSpendSearchRoute(CONST.SEARCH.SEARCH_KEYS.EXPENSES, getSpendTabSearch(CONST.SEARCH.SEARCH_KEYS.EXPENSES).searchQuery, lastExpensesSearchQuery);
    } else if (savedSearchToOpen) {
        redirectRoute = getItemRoute(savedSearchToOpen);
    }

    // Only while on screen: a saved search synced while another tab is focused must not pull the user into Search. A focus
    // effect reruns when the route changes and on refocus, without the re-render useIsFocused adds on every focus change.
    useFocusEffect(() => {
        if (!redirectRoute) {
            cancelSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS);
            cancelNavigateToReportsSpans();
            return;
        }
        Navigation.navigate(redirectRoute, {forceReplace: true});
    });

    // Decided while rendering, so the empty state is never painted while the page is about to be replaced. Under an RHP the
    // redirect waits for focus, so the page keeps its empty state rather than a spinner that would last until the RHP closes.
    const isFocused = useIsFocused();
    if (redirectRoute && isFocused) {
        return <FullScreenLoadingIndicator />;
    }

    return (
        <ScreenWrapper
            shouldShowOfflineIndicatorInWideScreen
            enableEdgeToEdgeBottomSafeAreaPadding={false}
            {...tabRootScreenWrapperProps}
            testID="SavedSearchesEmptyPage"
        >
            <TopBar
                breadcrumbLabel={title}
                shouldDisplayHelpButton
            />
            <TabRootScrollViewMarker>
                <ScrollView {...scrollProps}>
                    <EmptyStateComponent
                        headerMedia={illustrations.Bookmark}
                        headerStyles={styles.emptyStateCardIllustrationContainer}
                        headerContentStyles={StyleUtils.getWidthAndHeightStyle(variables.iconSection)}
                        title={translate('search.savedSearchesEmptyState.title')}
                        subtitle={translate('search.savedSearchesEmptyState.subtitle')}
                        minModalHeight={0}
                        buttons={[
                            {
                                buttonText: translate('search.savedSearchesEmptyState.goToExpenses'),
                                sentryLabel: CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCHES_EMPTY_STATE_GO_TO_EXPENSES,
                                buttonAction: () => navigateToSpendTab(getSpendTabSearch(CONST.SEARCH.SEARCH_KEYS.EXPENSES), lastExpensesSearchQuery, clearSelectedTransactions),
                                buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                            },
                        ]}
                    />
                </ScrollView>
            </TabRootScrollViewMarker>
        </ScreenWrapper>
    );
}

export default SavedSearchesEmptyPage;
