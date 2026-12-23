import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {FLAT_NAV_SECTION_DEFINITIONS} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSavedSearchItem, FlatNavSection, FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import getMoreMenuItems from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import type {GetMoreMenuItemsParams} from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';

import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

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

function createSections(ids: FlatNavSectionID[]): FlatNavSection[] {
    return FLAT_NAV_SECTION_DEFINITIONS.filter((definition) => ids.includes(definition.id)).map(({id, translationPath, iconName}) => ({
        id,
        translationPath,
        iconName,
        items: [createSavedSearchItem()],
    }));
}

const ALL_SECTIONS = createSections([
    FLAT_NAV.SECTION.EXPENSES,
    FLAT_NAV.SECTION.REPORTS,
    FLAT_NAV.SECTION.BILLS,
    FLAT_NAV.SECTION.INVOICES,
    FLAT_NAV.SECTION.ACCOUNTING,
    FLAT_NAV.SECTION.SAVED,
]);

function getSection(id: FlatNavSectionID): FlatNavSection {
    const section = ALL_SECTIONS.find((visibleSection) => visibleSection.id === id);
    if (!section) {
        throw new Error(`No ${id} section`);
    }
    return section;
}

function getItems(overrides: Partial<GetMoreMenuItemsParams> = {}) {
    return getMoreMenuItems({sections: ALL_SECTIONS, focusedTabRouteName: SCREENS.HOME, activeFlatNavSectionID: undefined, ...overrides});
}

function getActiveItemIDs(overrides: Partial<GetMoreMenuItemsParams>) {
    return getItems(overrides)
        .filter((item) => item.isActive)
        .map((item) => item.id);
}

function getWorkspacesItem(overrides: Partial<GetMoreMenuItemsParams>) {
    return getItems(overrides).find((item) => item.id === MORE_MENU.ITEM.WORKSPACES);
}

describe('getMoreMenuItems', () => {
    it('should list Bills, Invoices, Saved, Accounting, Insights and Workspaces in order', () => {
        // Given a user who can see every More destination
        // When the More entries are built
        const items = getItems();

        // Then they come in the order of the flat nav sections followed by the tabs, labelled and drawn like them, so
        // Bills and Invoices, which have no tab bar slot of their own, can be opened from More
        expect(items.map((item) => item.id)).toEqual([
            MORE_MENU.ITEM.BILLS,
            MORE_MENU.ITEM.INVOICES,
            MORE_MENU.ITEM.SAVED,
            MORE_MENU.ITEM.ACCOUNTING,
            MORE_MENU.ITEM.INSIGHTS,
            MORE_MENU.ITEM.WORKSPACES,
        ]);
        expect(items.at(0)).toMatchObject({translationPath: 'workspace.common.bills', iconName: 'InvoiceGeneric'});
        expect(items.at(1)).toMatchObject({translationPath: 'search.tabs.invoices', iconName: 'InvoiceGeneric'});
        expect(items.at(2)).toMatchObject({translationPath: 'search.savedSearchesMenuItemTitle', iconName: 'Bookmark'});
        expect(items.at(3)).toMatchObject({translationPath: 'search.tabs.accounting', iconName: 'Book'});
        expect(items.at(4)).toMatchObject({translationPath: 'common.insights', iconName: 'PieChart'});
        expect(items.at(5)).toMatchObject({translationPath: 'common.workspacesTabTitle', iconName: 'Buildings'});
    });

    it('should carry the section and its badge on the section entries', () => {
        // Given an Accounting section with a todo count and a Saved section without one
        const accountingSection: FlatNavSection = {...getSection(FLAT_NAV.SECTION.ACCOUNTING), badgeText: '3'};
        const savedSection = getSection(FLAT_NAV.SECTION.SAVED);

        // When the More entries are built
        const items = getItems({sections: [accountingSection, savedSection]});

        // Then each section entry holds the section it opens and copies its badge, so the menu can navigate and show the count without looking the section up again
        expect(items.at(0)).toMatchObject({id: MORE_MENU.ITEM.SAVED, section: savedSection, badgeText: undefined});
        expect(items.at(1)).toMatchObject({id: MORE_MENU.ITEM.ACCOUNTING, section: accountingSection, badgeText: '3'});
    });

    it('should drop Invoices, Accounting and Saved when their sections are not visible', () => {
        // Given a user without invoices, workspaces or saved searches, so the flat nav model has none of these sections
        // When the More entries are built
        const items = getItems({sections: createSections([FLAT_NAV.SECTION.EXPENSES, FLAT_NAV.SECTION.REPORTS])});

        // Then only the destinations that always exist are listed, so More never offers an empty section
        expect(items.map((item) => item.id)).toEqual([MORE_MENU.ITEM.INSIGHTS, MORE_MENU.ITEM.WORKSPACES]);
    });

    it('should drop Saved when it opens neither a saved search nor its empty state', () => {
        // Given a Saved section whose only row is disabled and which has no empty state, so a press on it could open nothing
        const savedSection: FlatNavSection = {...getSection(FLAT_NAV.SECTION.SAVED), items: [createSavedSearchItem({isDisabled: true})]};

        // When the More entries are built
        const items = getItems({sections: [getSection(FLAT_NAV.SECTION.ACCOUNTING), savedSection]});

        // Then Saved is left out, because the entry would have no search to open and a press on it would do nothing
        expect(items.map((item) => item.id)).toEqual([MORE_MENU.ITEM.ACCOUNTING, MORE_MENU.ITEM.INSIGHTS, MORE_MENU.ITEM.WORKSPACES]);
    });

    it('should keep Saved while every saved search is pending delete', () => {
        // Given an offline user who deleted their only saved search, so its row is disabled and the Saved row opens the empty state
        const savedSection: FlatNavSection = {...getSection(FLAT_NAV.SECTION.SAVED), items: [createSavedSearchItem({isDisabled: true})], emptyStateRoute: ROUTES.SEARCH_SAVED};

        // When the More entries are built
        const items = getItems({sections: [getSection(FLAT_NAV.SECTION.ACCOUNTING), savedSection]});

        // Then Saved stays listed, so the tab bar never highlights More with no entry marked while the empty state is on screen
        expect(items.map((item) => item.id)).toEqual([MORE_MENU.ITEM.SAVED, MORE_MENU.ITEM.ACCOUNTING, MORE_MENU.ITEM.INSIGHTS, MORE_MENU.ITEM.WORKSPACES]);
    });

    it('should keep Saved when the user has no saved searches', () => {
        // Given a user without saved searches, so the Saved section is listed with no items and opens its empty state
        const savedSection: FlatNavSection = {...getSection(FLAT_NAV.SECTION.SAVED), items: [], emptyStateRoute: ROUTES.SEARCH_SAVED};

        // When the More entries are built
        const items = getItems({sections: [getSection(FLAT_NAV.SECTION.ACCOUNTING), savedSection]});

        // Then Saved stays listed, because a press on it opens its empty state
        expect(items.map((item) => item.id)).toEqual([MORE_MENU.ITEM.SAVED, MORE_MENU.ITEM.ACCOUNTING, MORE_MENU.ITEM.INSIGHTS, MORE_MENU.ITEM.WORKSPACES]);
    });

    it('should keep Saved while one saved search can still be opened', () => {
        // Given an offline user who deleted one of two saved searches, so the Saved section has a disabled row followed by a live one
        const savedSection: FlatNavSection = {
            ...getSection(FLAT_NAV.SECTION.SAVED),
            items: [createSavedSearchItem({isDisabled: true}), createSavedSearchItem({key: savedSearchIDToSearchKey('2'), savedSearchID: '2'})],
        };

        // When the More entries are built
        const items = getItems({sections: [getSection(FLAT_NAV.SECTION.ACCOUNTING), savedSection]});

        // Then Saved stays listed, because a press on it still opens the live saved search
        expect(items.map((item) => item.id)).toEqual([MORE_MENU.ITEM.SAVED, MORE_MENU.ITEM.ACCOUNTING, MORE_MENU.ITEM.INSIGHTS, MORE_MENU.ITEM.WORKSPACES]);
    });

    it('should draw the Workspaces dot with the color the tab bar uses', () => {
        // Given the Workspaces dot color the tab bar draws, and no dot at all
        // When the Workspaces entry is built for each
        const withDot = getWorkspacesItem({workspacesDotColor: 'red'});
        const withoutDot = getWorkspacesItem({});

        // Then the entry repeats the tab bar dot, so moving Workspaces under More keeps its status visible
        expect(withDot?.indicatorColor).toBe('red');
        expect(withoutDot?.indicatorColor).toBeUndefined();
    });

    it.each([
        [SCREENS.INSIGHTS, MORE_MENU.ITEM.INSIGHTS],
        [NAVIGATORS.WORKSPACE_NAVIGATOR, MORE_MENU.ITEM.WORKSPACES],
    ])('should mark %s as active while its tab is focused', (focusedTabRouteName, itemID) => {
        // Given the tab of a More destination is focused, with an Accounting section left over in Search
        // When the More entries are built
        const activeItemIDs = getActiveItemIDs({focusedTabRouteName, activeFlatNavSectionID: FLAT_NAV.SECTION.ACCOUNTING});

        // Then only the focused destination is active, since the leftover search is not on screen
        expect(activeItemIDs).toEqual([itemID]);
    });

    it.each([
        [FLAT_NAV.SECTION.BILLS, MORE_MENU.ITEM.BILLS],
        [FLAT_NAV.SECTION.INVOICES, MORE_MENU.ITEM.INVOICES],
        [FLAT_NAV.SECTION.ACCOUNTING, MORE_MENU.ITEM.ACCOUNTING],
        [FLAT_NAV.SECTION.SAVED, MORE_MENU.ITEM.SAVED],
    ])('should mark the %s section as active while Search shows it', (activeFlatNavSectionID, itemID) => {
        // Given Search is focused on a search of a section that lives behind More
        // When the More entries are built
        const activeItemIDs = getActiveItemIDs({focusedTabRouteName: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, activeFlatNavSectionID});

        // Then that section is active, so the menu shows which of its entries put More in the highlighted slot
        expect(activeItemIDs).toEqual([itemID]);
    });

    it.each([
        ['Search on Expenses', NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, FLAT_NAV.SECTION.EXPENSES],
        ['Search outside every visible section', NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, undefined],
        ['Home', SCREENS.HOME, undefined],
        ['Account', NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR, undefined],
        ['no focused route', undefined, FLAT_NAV.SECTION.SAVED],
    ] as const)('should mark nothing as active on %s', (_description, focusedTabRouteName, activeFlatNavSectionID) => {
        // Given a screen that has its own slot in the bar, or none at all
        // When the More entries are built
        const activeItemIDs = getActiveItemIDs({focusedTabRouteName, activeFlatNavSectionID});

        // Then no More entry is active, because More is not the highlighted slot there
        expect(activeItemIDs).toEqual([]);
    });
});
