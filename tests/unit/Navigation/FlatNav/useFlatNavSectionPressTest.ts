import {renderHook} from '@testing-library/react-native';

import useFlatNavSectionPress from '@components/Navigation/FlatNavigationBar/useFlatNavSectionPress';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {ActiveFlatNavItem, FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined]));
jest.mock('@libs/Navigation/FlatNav/useFlatNavNavigation', () => jest.fn());
jest.mock('@libs/interceptAnonymousUser', () => jest.fn((callback: () => void) => callback()));
jest.mock('@libs/clearSelectedText/clearSelectedText', () => jest.fn());
jest.mock('@libs/telemetry/startTabNavigationSpans', () => ({startNavigateToReportsTabSpans: jest.fn()}));

const DELETED_SAVED_SEARCH_ID = '123';
const deletedSavedSearchKey = savedSearchIDToSearchKey(DELETED_SAVED_SEARCH_ID);

/** Saved with only a saved search pending delete, so it has no item to open and its row opens the empty state. */
const savedSection: FlatNavSection = {
    id: FLAT_NAV.SECTION.SAVED,
    translationPath: 'search.savedSearchesMenuItemTitle',
    iconName: 'Bookmark',
    emptyStateRoute: ROUTES.SEARCH_SAVED,
    items: [
        {
            type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
            key: deletedSavedSearchKey,
            sectionID: FLAT_NAV.SECTION.SAVED,
            savedSearchID: DELETED_SAVED_SEARCH_ID,
            name: 'Deleted',
            title: 'Deleted',
            query: 'type:expense',
            iconName: 'Bookmark',
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            isDisabled: true,
        },
    ],
};

const navigateToSection = jest.fn();

function pressSaved(activeItem: ActiveFlatNavItem | undefined) {
    const {result} = renderHook(() => useFlatNavSectionPress({isSearchSelected: true, activeItem}));
    result.current(savedSection);
}

describe('useFlatNavSectionPress', () => {
    beforeEach(() => {
        navigateToSection.mockClear();
        jest.mocked(useFlatNavNavigation).mockReturnValue({
            navigateToItem: jest.fn(),
            navigateToSection,
            getItemRoute: jest.fn(() => ROUTES.SEARCH_SAVED),
            getSectionItemToOpen: () => undefined,
            getSectionRoute: (section: FlatNavSection) => section.emptyStateRoute,
        });
    });

    it('should open the Saved empty state from the results of a saved search deleted offline', () => {
        // Given the results of a saved search pending delete on screen, e.g. reached with Back after deleting it offline
        const activeItem: ActiveFlatNavItem = {sectionID: FLAT_NAV.SECTION.SAVED, itemKey: deletedSavedSearchKey};

        // When the user presses Saved
        pressSaved(activeItem);

        // Then the empty state opens, because the user is looking at a search, not at the empty state
        expect(navigateToSection).toHaveBeenCalledWith(savedSection, true);
    });

    it('should open the Saved empty state from the results of a saved search that is gone', () => {
        // Given the results of a saved search deleted online, reached with Back, so Saved lists no row for it
        const activeItem: ActiveFlatNavItem = {sectionID: FLAT_NAV.SECTION.SAVED, itemKey: undefined};

        // When the user presses Saved
        pressSaved(activeItem);

        // Then the empty state opens
        expect(navigateToSection).toHaveBeenCalledWith(savedSection, true);
    });

    it('should do nothing when the Saved empty state is already on screen', () => {
        // Given the Saved empty state on screen
        const activeItem: ActiveFlatNavItem = {sectionID: FLAT_NAV.SECTION.SAVED, itemKey: undefined, isEmptyState: true};

        // When the user presses Saved
        pressSaved(activeItem);

        // Then nothing happens, as the user already sees what the row opens
        expect(navigateToSection).not.toHaveBeenCalled();
    });
});
