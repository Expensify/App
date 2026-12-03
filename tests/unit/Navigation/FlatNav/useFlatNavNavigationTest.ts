import {renderHook} from '@testing-library/react-native';

import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useOnyx from '@hooks/useOnyx';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {FlatNavCannedSearchItem, FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import {getFlatNavItemRoute, navigateToFlatNavItem} from '@libs/SearchNavigationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FlatNavLastItemKeys} from '@src/types/onyx';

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
let mockLastItemKeys: FlatNavLastItemKeys | undefined;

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

const myReports = createReportsItem(CONST.SEARCH.SEARCH_KEYS.REPORTS);
const needsApproval = createReportsItem(CONST.SEARCH.SEARCH_KEYS.APPROVE);

const reportsSection: FlatNavSection = {
    id: FLAT_NAV.SECTION.REPORTS,
    translationPath: 'common.reports',
    iconName: 'Document',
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
        jest.mocked(useOnyx).mockImplementation((key) => [key === ONYXKEYS.FLAT_NAV_LAST_ITEM_KEYS ? mockLastItemKeys : undefined, {status: 'loaded'}]);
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

        // When the Reports row asks for its link and is then pressed
        const route = result.current.getSectionRoute(reportsSection);
        result.current.navigateToSection(reportsSection);

        // Then both point at Needs approval instead of My reports
        expect(getFlatNavItemRoute).toHaveBeenCalledWith(needsApproval, undefined);
        expect(route).toBe(`search/${CONST.SEARCH.SEARCH_KEYS.APPROVE}`);
        expect(navigateToFlatNavItem).toHaveBeenCalledWith(needsApproval, undefined, mockClearSelectedTransactions);
    });

    it('should open the first item of a section the user has not opened yet', () => {
        // Given nothing is remembered for Reports
        const {result} = renderHook(() => useFlatNavNavigation());

        // When the Reports row is pressed
        result.current.navigateToSection(reportsSection);

        // Then My reports opens
        expect(navigateToFlatNavItem).toHaveBeenCalledWith(myReports, undefined, mockClearSelectedTransactions);
    });

    it('should do nothing for a section with no item', () => {
        // Given an empty section
        const {result} = renderHook(() => useFlatNavNavigation());

        // When its row asks for its link and is pressed
        const route = result.current.getSectionRoute(emptySection);
        result.current.navigateToSection(emptySection);

        // Then there is no link and no navigation, so the row is not a link to nowhere
        expect(route).toBeUndefined();
        expect(navigateToFlatNavItem).not.toHaveBeenCalled();
    });
});
