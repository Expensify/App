/**
 * Where the user is, for the flat nav bar of narrow web. The bar is given the selected tab alone, so the section on
 * screen is read here: from the Search tab route on an empty state page, which shows no search, and otherwise from the
 * search key, by the rule useNativeFlatNavSearchSection follows for the native bar.
 */
import {useSearchQueryContext} from '@components/Search/SearchContext';

import useCanSendInvoice from '@hooks/useCanSendInvoice';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {getFlatNavSectionIDForSearchKey} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useSearchTabEmptyStateSectionID from '@libs/Navigation/FlatNav/useSearchTabEmptyStateSectionID';
import type FlatNavTabBarFocus from '@libs/Navigation/FlatNavTabBar/FlatNavTabBarFocus';

import type {ValueOf} from 'type-fest';

import NAVIGATION_TABS from './NAVIGATION_TABS';
import ROUTE_TO_NAVIGATION_TAB from './ROUTE_TO_NAVIGATION_TAB';

/** Returns the route of the selected tab and, on Search, the section of the search or empty state the Search page shows. */
function useFlatNavTabBarFocus(selectedTab: ValueOf<typeof NAVIGATION_TABS>): FlatNavTabBarFocus {
    const {currentSearchKey} = useSearchQueryContext();
    const emptyStateSectionID = useSearchTabEmptyStateSectionID();
    const isInvoicesSectionVisible = useCanSendInvoice();

    const focusedTabRouteName = Object.keys(ROUTE_TO_NAVIGATION_TAB).find((routeName) => ROUTE_TO_NAVIGATION_TAB[routeName] === selectedTab);
    const sectionID = selectedTab === NAVIGATION_TABS.SEARCH ? (emptyStateSectionID ?? getFlatNavSectionIDForSearchKey(currentSearchKey)) : undefined;
    // Saved and Accounting are taken from the key alone. A hidden Invoices section is not listed by the More menu, so the
    // bar falls back to Expenses instead of highlighting More with no entry marked, e.g. for an Invoices key that
    // arrives through a link before Search drops it.
    const isSectionHidden = sectionID === FLAT_NAV.SECTION.INVOICES && !isInvoicesSectionVisible;

    return {focusedTabRouteName, activeFlatNavSectionID: isSectionHidden ? undefined : sectionID};
}

export default useFlatNavTabBarFocus;
