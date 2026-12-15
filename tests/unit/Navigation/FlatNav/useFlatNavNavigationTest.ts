import {renderHook} from '@testing-library/react-native';

import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useOnyx from '@hooks/useOnyx';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {FlatNavCannedSearchItem, FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import {getFlatNavItemRoute, navigateToFlatNavItem} from '@libs/SearchNavigationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FlatNavLastSearchKeyBySection} from '@src/types/onyx';

import createMock from '../../../utils/createMock';

jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionActions: jest.fn(),
}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@libs/SearchNavigationUtils', () => ({
    navigateToFlatNavItem: jest.fn(),
    getFlatNavItemRoute: jest.fn((item: {key: string}) => `search/${item.key}`),
}));

const mockClearSelectedTransactions = jest.fn();
let mockLastItemKeys: FlatNavLastSearchKeyBySection | undefined;

function createReportsItem(key: FlatNavCannedSearchItem['key']): FlatNavCannedSearchItem {
    return {
        type: FLAT_NAV.ITEM_TYPE.CANNED_SEARCH,
        key,
        sectionID: FLAT_NAV.SECTION.REPORTS,
        translationPath: 'common.reports',
        iconName: 'Document',
        searchQuery: 'type:expense-report',
    };
}

const allReports = createReportsItem(CONST.SEARCH.SEARCH_KEYS.REPORTS);
const myReports = createReportsItem(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);
const needsApproval = createReportsItem(CONST.SEARCH.SEARCH_KEYS.APPROVE);

const reportsSection: FlatNavSection = {
    id: FLAT_NAV.SECTION.REPORTS,
    translationPath: 'common.reports',
    iconName: 'Document',
    rowItem: allReports,
    items: [myReports, needsApproval],
};

const emptySection: FlatNavSection = {id: FLAT_NAV.SECTION.EXPENSES, translationPath: 'search.tabs.expenses', iconName: 'Receipt', items: []};

describe('useFlatNavNavigation', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockLastItemKeys = undefined;
        jest.mocked(useSearchSelectionActions).mockReturnValue(
            createMock<ReturnType<typeof useSearchSelectionActions>>({
                clearSelectedTransactions: mockClearSelectedTransactions,
            }),
        );
        jest.mocked(useOnyx).mockImplementation((key) => [key === ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION ? mockLastItemKeys : undefined, {status: 'loaded'}]);
    });

    it('should delegate navigateToItem to navigateToFlatNavItem', () => {
        // Given the hook rendered
        const {result} = renderHook(() => useFlatNavNavigation());

        // When navigateToItem is called
        result.current.navigateToItem(myReports);

        // Then it passes the item, search filters, and clearSelectedTransactions
        expect(navigateToFlatNavItem).toHaveBeenCalledWith(myReports, undefined, mockClearSelectedTransactions);
    });

    it('should open the item the user last had open in the section, and link the section row to it', () => {
        // Given the user last had Needs approval open in Reports, which is not the first search of Reports
        mockLastItemKeys = {[FLAT_NAV.SECTION.REPORTS]: CONST.SEARCH.SEARCH_KEYS.APPROVE};
        const {result} = renderHook(() => useFlatNavNavigation());

        // When the Reports row asks for the item it opens and its link
        const itemToOpen = result.current.getSectionItemToOpen(reportsSection);
        const route = itemToOpen ? result.current.getItemRoute(itemToOpen) : undefined;

        // Then both point at Needs approval instead of all reports
        expect(itemToOpen).toBe(needsApproval);
        expect(getFlatNavItemRoute).toHaveBeenCalledWith(needsApproval, undefined);
        expect(route).toBe(`search/${CONST.SEARCH.SEARCH_KEYS.APPROVE}`);
    });

    it('should open the row search of a section the user has not opened yet', () => {
        // Given nothing is remembered for Reports
        const {result} = renderHook(() => useFlatNavNavigation());

        // When the Reports row asks for the item it opens
        // Then it is all reports, the search of the row itself
        expect(result.current.getSectionItemToOpen(reportsSection)).toBe(allReports);
    });

    it('should open the row search of the section on screen even when another item is remembered', () => {
        // Given the user is on My reports, which Reports remembers
        mockLastItemKeys = {[FLAT_NAV.SECTION.REPORTS]: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS};
        const {result} = renderHook(() => useFlatNavNavigation());

        // When the Reports row of the section on screen asks for the item it opens
        // Then it is all reports, which no subnav item lists, so the row is how the user gets back to them
        expect(result.current.getSectionItemToOpen(reportsSection, true)).toBe(allReports);
        expect(result.current.getSectionItemToOpen(reportsSection, false)).toBe(myReports);
    });

    it('should give no item for a section with no item', () => {
        // Given an empty section
        const {result} = renderHook(() => useFlatNavNavigation());

        // When its row asks for the item it opens
        // Then there is none, so the row neither opens nor links anything
        expect(result.current.getSectionItemToOpen(emptySection)).toBeUndefined();
    });
});
