import {useSession} from '@components/OnyxListItemProvider';
import SearchStaticList from '@components/Search/SearchStaticList';
import type {SearchQueryJSON} from '@components/Search/types';

import Navigation from '@libs/Navigation/Navigation';
import {hasPendingSearchWrite} from '@libs/pendingSearchWrite';
import {isDefaultExpensesQuery, queryHasViolationFilter, getValidGroupBy} from '@libs/SearchQueryUtils';
import {getColumnsToShow, isTransactionSearchType} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {columnsSelector} from '@src/selectors/AdvancedSearchFiltersForm';
import {reportFieldColumnNamesSelector} from '@src/selectors/Policy';
import type {SearchResults} from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';

import {useFocusEffect} from '@react-navigation/native';
import React, {useCallback, useEffect, useState} from 'react';

import useIsVendorColumnAvailable from './useIsVendorColumnAvailable';
import useOnyx from './useOnyx';
import usePolicyForMovingExpenses from './usePolicyForMovingExpenses';

const OVERLAY_SAFETY_TIMEOUT_MS = 5000;

type UseSearchOverlayParams = {
    /** Current search results snapshot used to build the static overlay list. */
    searchResults: SearchResults | undefined;
    /** Parsed query for the active search tab (determines columns, grouping, sort). */
    queryJSON: SearchQueryJSON | undefined;
    /** Whether the device is in narrow (mobile) layout mode. */
    shouldUseNarrowLayout: boolean;
    /** Whether multi-select (long-press) mode is active on mobile. */
    isMobileSelectionModeEnabled: boolean;
    /** Onyx key of the current search snapshot; undefined for live-data "todo" searches. */
    currentSearchKey: string | undefined;
    /** FlatList content padding for narrow layout (accounts for filter bars). */
    contentContainerStyle?: StyleProp<ViewStyle>;
    /** Callback to signal that the destination is visible (for span ending). */
    onDestinationVisible?: (wasListEmpty: boolean, source: 'focus' | 'layout') => void;
};

type UseSearchOverlayResult = {
    /** Static list overlay content to render above Search, or null when not needed. */
    searchOverlayContent: React.ReactNode;
    /** Callback for Search to signal that real content is ready and the overlay can be dismissed. */
    onSearchContentReady: () => void;
    /** Whether the overlay lifecycle is active (armed but not yet ready). */
    isOverlayActive: boolean;
};

/**
 * Manages the SearchStaticList overlay shown above the Search content area
 * during expense-creation flows. The overlay is displayed when a deferred
 * write is pending or a fullscreen route has been pre-inserted under the RHP,
 * and dismissed once the real Search component signals readiness via
 * onContentReady, or after a safety timeout.
 */
function useSearchOverlay({
    searchResults,
    queryJSON,
    shouldUseNarrowLayout,
    isMobileSelectionModeEnabled,
    currentSearchKey,
    contentContainerStyle,
    onDestinationVisible,
}: UseSearchOverlayParams): UseSearchOverlayResult {
    const session = useSession();
    const accountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const [visibleColumns] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: columnsSelector});
    const isVendorColumnAvailable = useIsVendorColumnAvailable();
    const [reportFieldColumnNames] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: reportFieldColumnNamesSelector});
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();

    const [isSearchReady, setIsSearchReady] = useState(() => !hasPendingSearchWrite() && !Navigation.getIsFullscreenPreInsertedUnderRHP());

    const onSearchContentReady = () => {
        setIsSearchReady(true);
    };

    // Re-arm the overlay on focus when a new deferred write was registered
    // (e.g. a subsequent submit flow while Search stays mounted).
    useFocusEffect(
        useCallback(() => {
            const hasPending = hasPendingSearchWrite();
            const hasPreInserted = Navigation.getIsFullscreenPreInsertedUnderRHP();
            const isRevealingPreMounted = Navigation.getIsRevealingPreMountedFullscreen();

            // The reveal clears the pre-mount key before the destination focuses, so a focus while it is still set
            // is the origin screen regaining focus (e.g. RHP closed without submitting).
            const isOriginOfLivePreMount = !!Navigation.getPreMountedFullscreenRouteKey();

            // Both a revealed pre-mount and the unchanged origin already show real content, so an overlay would only flash.
            if ((!hasPending && !hasPreInserted) || isRevealingPreMounted || isOriginOfLivePreMount) {
                return;
            }
            setIsSearchReady(false);
        }, []),
    );

    useEffect(() => {
        if (isSearchReady) {
            return;
        }
        const id = setTimeout(() => setIsSearchReady(true), OVERLAY_SAFETY_TIMEOUT_MS);
        return () => clearTimeout(id);
    }, [isSearchReady]);

    // When the overlay is dismissed, skip column computation and JSX creation.
    // The hook subscriptions (useSession, useOnyx) must remain unconditional per
    // rules-of-hooks, but the derived work below is the expensive part.
    if (isSearchReady) {
        return {searchOverlayContent: null, onSearchContentReady, isOverlayActive: false};
    }

    const isTransaction = isTransactionSearchType(queryJSON?.type);
    const canSelectMultiple = isTransaction && (!shouldUseNarrowLayout || isMobileSelectionModeEnabled);

    const validGroupBy = queryJSON ? getValidGroupBy(queryJSON.groupBy) : undefined;
    const shouldUseStrictDefaultExpenseColumns = currentSearchKey === CONST.SEARCH.SEARCH_KEYS.EXPENSES && !!queryJSON && isDefaultExpensesQuery(queryJSON);

    const searchData = searchResults?.data;
    const overlayColumns = (() => {
        if (!searchData || !queryJSON) {
            return [];
        }
        return getColumnsToShow({
            currentAccountID: accountID,
            data: searchData,
            visibleColumns: visibleColumns ?? [],
            type: queryJSON.type,
            groupBy: validGroupBy,
            shouldUseStrictDefaultExpenseColumns,
            fallbackPolicyID: policyForMovingExpensesID,
            sortBy: queryJSON.sortBy,
            shouldShowViolationsColumn: queryHasViolationFilter(queryJSON),
            isVendorColumnAvailable,
            reportFieldColumnNames,
        });
    })();

    // Narrow layout gets the custom contentContainerStyle (accounts for filter bars);
    // wide layout uses SearchStaticList's own internal padding (styles.pb3).
    const searchOverlayContent =
        isTransaction && searchData && queryJSON ? (
            <SearchStaticList
                searchResults={searchResults}
                queryJSON={queryJSON}
                shouldUseNarrowLayout={shouldUseNarrowLayout}
                canSelectMultiple={canSelectMultiple}
                columns={overlayColumns}
                contentContainerStyle={shouldUseNarrowLayout ? contentContainerStyle : undefined}
                onDestinationVisible={onDestinationVisible}
            />
        ) : null;

    return {searchOverlayContent, onSearchContentReady, isOverlayActive: true};
}

export default useSearchOverlay;
