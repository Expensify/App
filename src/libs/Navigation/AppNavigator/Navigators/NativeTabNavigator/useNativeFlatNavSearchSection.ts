/**
 * The flat nav section of the search the Search tab shows, read from its search key so the tab navigator does not build
 * the sections. Bills and Invoices are checked against their visibility, Saved and Accounting are taken from the key
 * alone, see FlatNavTabBarFocus.
 */
import useBillSearchVisibility from '@hooks/useBillSearchVisibility';
import useCanSendInvoice from '@hooks/useCanSendInvoice';
import useOnyx from '@hooks/useOnyx';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {getFlatNavSectionIDForSearchKey} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import type {SearchKey} from '@libs/SearchKeyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import {storedSearchTabSearchKeySelector} from '@selectors/ReportNavigation';
import {useState} from 'react';

type NativeFlatNavSearchSectionParams = {
    isSearchFocused: boolean;
};

/**
 * Returns the resolver of the section from the `searchKey` param of the search the Search tab route shows. The tab
 * navigator reads that param from its current state when it builds the screen options, since navigation state read in
 * this component lags one commit behind it, and the bar would select the item of the previous search in the meantime.
 */
function useNativeFlatNavSearchSection({isSearchFocused}: NativeFlatNavSearchSectionParams): (searchKey: SearchKey | undefined) => FlatNavSectionID | undefined {
    const [storedSearchKey] = useOnyx(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {selector: storedSearchTabSearchKeySelector});
    const [hasSearchBeenShown, setHasSearchBeenShown] = useState(isSearchFocused);
    if (isSearchFocused && !hasSearchBeenShown) {
        setHasSearchBeenShown(true);
    }

    const isInvoicesSectionVisible = useCanSendInvoice();
    // Stay idle off Search so background report writes do not scan all reports again, unless a stored Bills key needs its slot resolved before Search mounts.
    const shouldWatchBills = isSearchFocused || (!hasSearchBeenShown && getFlatNavSectionIDForSearchKey(storedSearchKey) === FLAT_NAV.SECTION.BILLS);
    const {hasBills: isBillsSectionVisible} = useBillSearchVisibility(shouldWatchBills, true);

    return (searchKey) => {
        // Search mounts with no search key and gets the stored search before its first visit, see TabPressListeners, so
        // until then it starts in the placeholder of that search instead of moving there when it mounts.
        const sectionID = getFlatNavSectionIDForSearchKey(searchKey ?? (hasSearchBeenShown ? undefined : storedSearchKey));
        // A hidden section is not listed by the More menu, so the bar falls back to Expenses instead of highlighting More
        // with no entry marked, e.g. for an Invoices or Bills key that arrives through a link before Search drops it.
        if (sectionID === FLAT_NAV.SECTION.INVOICES && !isInvoicesSectionVisible) {
            return undefined;
        }
        if (sectionID === FLAT_NAV.SECTION.BILLS && !isBillsSectionVisible) {
            return undefined;
        }
        return sectionID;
    };
}

export default useNativeFlatNavSearchSection;
