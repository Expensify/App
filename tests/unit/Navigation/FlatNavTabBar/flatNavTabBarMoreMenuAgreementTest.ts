import TAB_SCREENS from '@libs/Navigation/AppNavigator/Navigators/TAB_SCREENS';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {FLAT_NAV_SECTION_DEFINITIONS, getActiveFlatNavItem} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSavedSearchItem, FlatNavSection, FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import FLAT_NAV_TAB_BAR_SLOT from '@libs/Navigation/FlatNavTabBar/FLAT_NAV_TAB_BAR_SLOT';
import getFlatNavTabBarSlot from '@libs/Navigation/FlatNavTabBar/getFlatNavTabBarSlot';
import getMoreMenuItems from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import getMoreTabItemID from '@libs/Navigation/MoreMenu/getMoreTabItemID';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';

/** The More menu lists a section only when it has a search to open, and any item that can be opened will do here. */
function createSavedSearchItem(overrides: Partial<FlatNavSavedSearchItem> = {}): FlatNavSavedSearchItem {
    return {
        type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
        key: savedSearchIDToSearchKey('1'),
        sectionID: FLAT_NAV.SECTION.SAVED,
        savedSearchID: '1',
        name: 'Saved 1',
        title: 'Saved 1',
        query: 'type:expense',
        iconName: 'Bookmark',
        isDisabled: false,
        ...overrides,
    };
}

function createSections(hiddenIDs: FlatNavSectionID[]): FlatNavSection[] {
    return FLAT_NAV_SECTION_DEFINITIONS.filter((definition) => !hiddenIDs.includes(definition.id)).map(({id, translationPath, iconName}) => ({
        id,
        translationPath,
        iconName,
        items: [createSavedSearchItem()],
    }));
}

const VISIBILITY_CASES: Array<[string, FlatNavSection[]]> = [
    ['every section visible', createSections([])],
    ['Saved hidden', createSections([FLAT_NAV.SECTION.SAVED])],
    ['Accounting hidden', createSections([FLAT_NAV.SECTION.ACCOUNTING])],
    ['Bills hidden', createSections([FLAT_NAV.SECTION.BILLS])],
    ['Invoices hidden', createSections([FLAT_NAV.SECTION.INVOICES])],
    ['Accounting and Saved hidden', createSections([FLAT_NAV.SECTION.ACCOUNTING, FLAT_NAV.SECTION.SAVED])],
];

const SEARCH_KEYS: Array<SearchKey | undefined> = [...Object.values(CONST.SEARCH.SEARCH_KEYS), savedSearchIDToSearchKey('123'), undefined];

const FOCUSED_ROUTES: Array<string | undefined> = [...TAB_SCREENS, undefined];

describe('flat nav tab bar slot and More menu', () => {
    it.each(VISIBILITY_CASES)('should highlight More exactly when one More entry is active, with %s', (_description, sections) => {
        // Given every focused tab and every search the Search page can hold, with the section read from the visible sections
        const cases = FOCUSED_ROUTES.flatMap((focusedTabRouteName) =>
            SEARCH_KEYS.map((searchKey) => {
                const isSearchFocused = focusedTabRouteName === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR;
                return {focusedTabRouteName, searchKey, activeFlatNavSectionID: isSearchFocused ? getActiveFlatNavItem(sections, searchKey)?.sectionID : undefined};
            }),
        );

        // When the slot and the More entries are built from the same focus
        const mismatches = cases.filter((focus) => {
            const isMoreHighlighted = getFlatNavTabBarSlot(focus) === FLAT_NAV_TAB_BAR_SLOT.MORE;
            const activeItemCount = getMoreMenuItems({...focus, sections}).filter((item) => item.isActive).length;
            return activeItemCount > 1 || isMoreHighlighted !== (activeItemCount === 1);
        });

        // Then More is highlighted only with exactly one active entry when both are given the section of a visible search, so
        // a saved search while the Saved section is hidden never highlights More with nothing active in its menu
        expect(mismatches).toEqual([]);
    });

    it.each(VISIBILITY_CASES)('should show a More entry in the More item exactly while More is highlighted, with %s', (_description, sections) => {
        // Given every focused tab and every search the Search page can hold, with the section read from the visible sections
        const cases = FOCUSED_ROUTES.flatMap((focusedTabRouteName) =>
            SEARCH_KEYS.map((searchKey) => {
                const isSearchFocused = focusedTabRouteName === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR;
                return {focusedTabRouteName, searchKey, activeFlatNavSectionID: isSearchFocused ? getActiveFlatNavItem(sections, searchKey)?.sectionID : undefined};
            }),
        );

        // When the slot and the More item are built from the same focus
        const mismatches = cases.filter((focus) => (getFlatNavTabBarSlot(focus) === FLAT_NAV_TAB_BAR_SLOT.MORE) !== !!getMoreTabItemID(focus));

        // Then the More item shows an entry's glyph only while it is highlighted, so it never keeps a glyph after the user
        // leaves for an item of its own, and never shows the plain chevron while highlighted
        expect(mismatches).toEqual([]);
    });

    it('should highlight More with no active entry for an Accounting search the user cannot see', () => {
        // Given a user without the Accounting section on an Accounting search, with the section read from the search key
        // alone, because checking whether Accounting is visible needs the settings of every workspace
        const sections = createSections([FLAT_NAV.SECTION.ACCOUNTING]);
        const focus = {focusedTabRouteName: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, activeFlatNavSectionID: FLAT_NAV.SECTION.ACCOUNTING};

        // When the slot and the More entries are built
        const slot = getFlatNavTabBarSlot(focus);
        const activeItems = getMoreMenuItems({...focus, sections}).filter((item) => item.isActive);

        // Then More is highlighted and shows the Accounting glyph, which tells where the user is, while its menu has no
        // active entry, since the menu does not list Accounting
        expect(slot).toBe(FLAT_NAV_TAB_BAR_SLOT.MORE);
        expect(getMoreTabItemID(focus)).toBe(MORE_MENU.ITEM.ACCOUNTING);
        expect(activeItems).toEqual([]);
    });

    it('should highlight More with no active entry for a saved search while every saved search is pending delete', () => {
        // Given an offline user on a saved search whose saved searches are all pending delete, so the Saved section is
        // still visible but has no search to open
        const sections = createSections([]).map((section) => (section.id === FLAT_NAV.SECTION.SAVED ? {...section, items: [createSavedSearchItem({isDisabled: true})]} : section));
        const focus = {
            focusedTabRouteName: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
            activeFlatNavSectionID: getActiveFlatNavItem(sections, savedSearchIDToSearchKey('1'))?.sectionID,
        };

        // When the slot and the More entries are built
        const slot = getFlatNavTabBarSlot(focus);
        const activeItems = getMoreMenuItems({...focus, sections}).filter((item) => item.isActive);

        // Then More is highlighted and shows the Saved glyph, while its menu has no active entry, since the menu leaves out a
        // Saved row that would open nothing
        expect(slot).toBe(FLAT_NAV_TAB_BAR_SLOT.MORE);
        expect(getMoreTabItemID(focus)).toBe(MORE_MENU.ITEM.SAVED);
        expect(activeItems).toEqual([]);
    });
});
