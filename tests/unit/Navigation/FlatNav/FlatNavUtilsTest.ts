import type {TodoCounts} from '@hooks/useTodoCounts';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {BuildFlatNavSectionsParams} from '@libs/Navigation/FlatNav/FlatNavUtils';
import {
    buildAccountingSubtabs,
    buildFlatNavSections,
    canOpenFlatNavSection,
    doesRouteOpenPreloadedSearch,
    FLAT_NAV_SECTION_DEFINITIONS,
    getAccountingSubtabDefinition,
    getActiveFlatNavItem,
    getFlatNavNarrowTabs,
    getFlatNavSectionBadgeText,
    getFlatNavSectionDefinitionForSearchKey,
    getFlatNavSectionIDForEmptyStateScreen,
    getFlatNavSectionItemToOpen,
    getFlatNavSectionIDForSearchKey,
    getFlatNavSubnavContent,
    getFlatNavSubnavMarkerTop,
    hasFlatNavSectionTodoSearch,
    isSavedSearchOpenable,
    shouldShowFlatNavSectionSubnav,
} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSavedSearchItem, FlatNavSection} from '@libs/Navigation/FlatNav/types';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';
import type {SearchTypeMenuSection} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

const {SEARCH_KEYS} = CONST.SEARCH;
const ACCOUNT_ID = 1;
const SAVED_SEARCHES_TRANSLATION_PATH = 'search.savedSearchesMenuItemTitle';
const suggestedSearches = getSuggestedSearches(ACCOUNT_ID);

const createTodoCounts = (overrides: Partial<TodoCounts> = {}): TodoCounts => ({
    [SEARCH_KEYS.SUBMIT]: 0,
    [SEARCH_KEYS.APPROVE]: 0,
    [SEARCH_KEYS.PAY]: 0,
    [SEARCH_KEYS.EXPORT]: 0,
    ...overrides,
});

/**
 * Mirrors what the Spend menu hands over with the flatNav beta: one section per group, holding only the searches the user
 * can see. My reports follows Reports, since the menu lists it wherever it lists Reports.
 */
function createTypeMenuSections(keys: SearchKey[], {hasSavedSearchesSection = false}: {hasSavedSearchesSection?: boolean} = {}): SearchTypeMenuSection[] {
    const sections: SearchTypeMenuSection[] = [
        {
            translationPath: 'search.tabs.expenseReports',
            menuItems: keys.flatMap((key) => (key === SEARCH_KEYS.REPORTS ? [SEARCH_KEYS.REPORTS, SEARCH_KEYS.MY_REPORTS] : [key])).map((key) => suggestedSearches[key]),
        },
    ];
    if (hasSavedSearchesSection) {
        sections.push({
            translationPath: SAVED_SEARCHES_TRANSLATION_PATH,
            menuItems: [],
        });
    }
    return sections;
}

function createSavedSearchItem(savedSearchID: string, overrides: Partial<FlatNavSavedSearchItem> = {}): FlatNavSavedSearchItem {
    return {
        type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
        key: savedSearchIDToSearchKey(savedSearchID),
        sectionID: FLAT_NAV.SECTION.SAVED,
        savedSearchID,
        name: `Saved ${savedSearchID}`,
        title: `Saved ${savedSearchID}`,
        query: 'type:expense',
        iconName: 'Bookmark',
        isDisabled: false,
        ...overrides,
    };
}

function getSection(sections: FlatNavSection[], id: FlatNavSection['id']) {
    return sections.find((section) => section.id === id);
}

function getRequiredSection(sections: FlatNavSection[], id: FlatNavSection['id']): FlatNavSection {
    const section = getSection(sections, id);
    if (!section) {
        throw new Error(`Expected the ${id} section to be visible`);
    }
    return section;
}

describe('FlatNavUtils', () => {
    describe('FLAT_NAV_SECTION_DEFINITIONS', () => {
        it('should list the sections in render order', () => {
            // Given the section definitions
            // When we read their ids
            const ids = FLAT_NAV_SECTION_DEFINITIONS.map((definition) => definition.id);

            // Then the order is the one the bars render: Invoices follows Reports, and Accounting comes last, directly above Insights
            expect(ids).toEqual([
                FLAT_NAV.SECTION.EXPENSES,
                FLAT_NAV.SECTION.REPORTS,
                FLAT_NAV.SECTION.INVOICES,
                FLAT_NAV.SECTION.TRAVEL,
                FLAT_NAV.SECTION.SAVED,
                FLAT_NAV.SECTION.ACCOUNTING,
            ]);
        });

        it('should not list a search key under two sections', () => {
            // Given the search keys of every section
            const allKeys = FLAT_NAV_SECTION_DEFINITIONS.flatMap((definition) => definition.searchKeys);

            // When we look for repeated keys
            const repeatedKeys = allKeys.filter((key, index) => allKeys.indexOf(key) !== index);

            // Then there are none, otherwise a search would highlight two sections
            expect(repeatedKeys).toEqual([]);
        });

        it('should not list the Insights searches', () => {
            // Given the search keys of every section
            const allKeys = FLAT_NAV_SECTION_DEFINITIONS.flatMap((definition) => definition.searchKeys);

            // When we check the Insights keys
            // Then none of them has a section, since flat nav leaves Insights to its own page
            expect(allKeys).not.toContain(SEARCH_KEYS.SPEND_OVER_TIME);
            expect(allKeys).not.toContain(SEARCH_KEYS.TOP_SPENDERS);
            expect(allKeys).not.toContain(SEARCH_KEYS.TOP_CATEGORIES);
            expect(allKeys).not.toContain(SEARCH_KEYS.TOP_MERCHANTS);
            expect(allKeys).not.toContain(SEARCH_KEYS.TOP_TAGS);
            expect(allKeys).not.toContain(SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER);
        });

        it('should cover every canned search key except Insights', () => {
            // Given all canned search keys defined in SEARCH_KEYS and the Insights keys handled outside flat nav
            const allCannedKeys = Object.values(SEARCH_KEYS);
            const insightKeys = new Set<SearchKey>([
                SEARCH_KEYS.SPEND_OVER_TIME,
                SEARCH_KEYS.TOP_SPENDERS,
                SEARCH_KEYS.TOP_CATEGORIES,
                SEARCH_KEYS.TOP_MERCHANTS,
                SEARCH_KEYS.TOP_TAGS,
                SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER,
            ]);
            const expectedKeys = allCannedKeys.filter((key) => !insightKeys.has(key)).sort();

            // When we collect all keys configured across the section definitions, including the searches section rows open
            const configuredKeys = FLAT_NAV_SECTION_DEFINITIONS.flatMap((definition) =>
                definition.rowSearchKey ? [definition.rowSearchKey, ...definition.searchKeys] : definition.searchKeys,
            ).sort();

            // Then every non-Insight canned search key belongs to exactly one section
            expect(configuredKeys).toEqual(expectedKeys);
        });
    });

    describe('getFlatNavSectionIDForSearchKey', () => {
        it.each([
            [SEARCH_KEYS.EXPENSES, FLAT_NAV.SECTION.EXPENSES],
            [SEARCH_KEYS.MY_EXPENSES, FLAT_NAV.SECTION.EXPENSES],
            [SEARCH_KEYS.REPORTS, FLAT_NAV.SECTION.REPORTS],
            [SEARCH_KEYS.SUBMIT, FLAT_NAV.SECTION.REPORTS],
            [SEARCH_KEYS.APPROVE, FLAT_NAV.SECTION.REPORTS],
            [SEARCH_KEYS.PAY, FLAT_NAV.SECTION.REPORTS],
            [SEARCH_KEYS.INVOICES, FLAT_NAV.SECTION.INVOICES],
            [SEARCH_KEYS.EXPORT, FLAT_NAV.SECTION.ACCOUNTING],
            [SEARCH_KEYS.UNAPPROVED_CASH, FLAT_NAV.SECTION.ACCOUNTING],
            [SEARCH_KEYS.UNAPPROVED_CARD, FLAT_NAV.SECTION.ACCOUNTING],
            [SEARCH_KEYS.STATEMENTS, FLAT_NAV.SECTION.ACCOUNTING],
            [SEARCH_KEYS.RECONCILIATION, FLAT_NAV.SECTION.ACCOUNTING],
            [SEARCH_KEYS.MISSING_RECEIPT, FLAT_NAV.SECTION.ACCOUNTING],
            [SEARCH_KEYS.OUT_OF_POLICY, FLAT_NAV.SECTION.ACCOUNTING],
            [SEARCH_KEYS.TRIPS, FLAT_NAV.SECTION.TRAVEL],
        ])('should map %s to the %s section', (searchKey, expectedSectionID) => {
            // Given a canned search key
            // When we resolve its section
            // Then it is the section that lists it, whether or not that section is visible
            expect(getFlatNavSectionIDForSearchKey(searchKey)).toBe(expectedSectionID);
        });

        it('should map a saved search key to the Saved section', () => {
            // Given the key of a saved search
            const searchKey = savedSearchIDToSearchKey('123');

            // When we resolve its section
            // Then it is Saved, even though no section definition lists saved search keys
            expect(getFlatNavSectionIDForSearchKey(searchKey)).toBe(FLAT_NAV.SECTION.SAVED);
        });

        it('should return undefined for an Insights key and for no key', () => {
            // Given a key flat nav has no section for, and no key at all
            // When we resolve their sections
            // Then neither has one, because Insights is handled outside flat nav and undefined is not a search key
            expect(getFlatNavSectionIDForSearchKey(SEARCH_KEYS.TOP_SPENDERS)).toBeUndefined();
            expect(getFlatNavSectionIDForSearchKey(undefined)).toBeUndefined();
        });
    });

    describe('buildFlatNavSections', () => {
        it('should show only Expenses and Reports to a user without workspaces', () => {
            // Given the Spend menu of a user who only sees the searches every user has
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS]);

            // When we build the sections
            const params: BuildFlatNavSectionsParams = {
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            };
            const sections = buildFlatNavSections(params);

            // Then Accounting and Travel are left out, Saved stays to open its empty state, and Reports lists only My reports while its row opens all reports
            expect(sections.map((section) => section.id)).toEqual([FLAT_NAV.SECTION.EXPENSES, FLAT_NAV.SECTION.REPORTS, FLAT_NAV.SECTION.SAVED]);
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.MY_REPORTS]);
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.rowItem?.key).toBe(SEARCH_KEYS.REPORTS);
        });

        it('should show only submit under Reports for a submitter without approval rights', () => {
            // Given the Spend menu of a user who only submits reports
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.SUBMIT]);

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts({[SEARCH_KEYS.SUBMIT]: 3}),
            });

            // Then Reports contains only My reports and Drafts (submit), with the badge counting only drafts
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.MY_REPORTS, SEARCH_KEYS.SUBMIT]);
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.badgeText).toBe('3');
        });

        it('should order the items by section definition rather than by the order of the Spend menu', () => {
            // Given a Spend menu that lists the todo searches before the others
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.PAY, SEARCH_KEYS.APPROVE, SEARCH_KEYS.SUBMIT, SEARCH_KEYS.REPORTS, SEARCH_KEYS.EXPENSES]);

            // When we build the sections
            const params: BuildFlatNavSectionsParams = {
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            };
            const sections = buildFlatNavSections(params);

            // Then the Reports items follow the definition so every bar renders the same order
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.MY_REPORTS, SEARCH_KEYS.SUBMIT, SEARCH_KEYS.APPROVE, SEARCH_KEYS.PAY]);
        });

        it('should list all the Accounting searches for an admin with an integration and cards', () => {
            // Given the Spend menu of an admin who sees every Accounting search
            const typeMenuSections = createTypeMenuSections([
                SEARCH_KEYS.EXPENSES,
                SEARCH_KEYS.REPORTS,
                SEARCH_KEYS.EXPORT,
                SEARCH_KEYS.UNAPPROVED_CASH,
                SEARCH_KEYS.UNAPPROVED_CARD,
                SEARCH_KEYS.STATEMENTS,
                SEARCH_KEYS.RECONCILIATION,
            ]);

            // When we build the sections
            const params: BuildFlatNavSectionsParams = {
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            };
            const sections = buildFlatNavSections(params);

            // Then Accounting holds all five, in the order of its definition
            expect(getSection(sections, FLAT_NAV.SECTION.ACCOUNTING)?.items.map((item) => item.key)).toEqual([
                SEARCH_KEYS.EXPORT,
                SEARCH_KEYS.UNAPPROVED_CASH,
                SEARCH_KEYS.UNAPPROVED_CARD,
                SEARCH_KEYS.STATEMENTS,
                SEARCH_KEYS.RECONCILIATION,
            ]);
        });

        it('should drop the workflow searches when the Spend menu does not show them', () => {
            // Given the Spend menu of a track-intent user with workflows disabled
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.STATEMENTS]);

            // When we build the sections
            const params: BuildFlatNavSectionsParams = {
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            };
            const sections = buildFlatNavSections(params);

            // Then flat nav does not add them back, and Accounting keeps only what the menu showed
            const itemKeys = sections.flatMap((section) => section.items.map((item) => item.key));
            expect(itemKeys).not.toContain(SEARCH_KEYS.SUBMIT);
            expect(itemKeys).not.toContain(SEARCH_KEYS.APPROVE);
            expect(itemKeys).not.toContain(SEARCH_KEYS.PAY);
            expect(itemKeys).not.toContain(SEARCH_KEYS.EXPORT);
            expect(getSection(sections, FLAT_NAV.SECTION.ACCOUNTING)?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.STATEMENTS]);
        });

        it('should show Travel only when the Spend menu lists trips', () => {
            // Given the Spend menu with and without trips, which it lists only under the travel approval beta
            const withTrips = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.TRIPS]);
            const withoutTrips = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS]);

            // When we build the sections for both
            const sectionsWithTrips = buildFlatNavSections({
                typeMenuSections: withTrips,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            });
            const sectionsWithoutTrips = buildFlatNavSections({
                typeMenuSections: withoutTrips,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            });

            // Then Travel follows the menu
            expect(getSection(sectionsWithTrips, FLAT_NAV.SECTION.TRAVEL)?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.TRIPS]);
            expect(getSection(sectionsWithoutTrips, FLAT_NAV.SECTION.TRAVEL)).toBeUndefined();
        });

        it('should show Invoices only when the Spend menu lists invoices', () => {
            // Given the Spend menu with and without invoices, which it lists only for a user who can send or has received invoices
            const withInvoices = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.INVOICES]);
            const withoutInvoices = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS]);

            // When we build the sections for both
            const sectionsWithInvoices = buildFlatNavSections({typeMenuSections: withInvoices, savedSearchItems: []});
            const sectionsWithoutInvoices = buildFlatNavSections({typeMenuSections: withoutInvoices, savedSearchItems: []});

            // Then Invoices follows the menu, so a user who neither sends nor receives invoices gets no empty section
            expect(getSection(sectionsWithInvoices, FLAT_NAV.SECTION.INVOICES)?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.INVOICES]);
            expect(getSection(sectionsWithoutInvoices, FLAT_NAV.SECTION.INVOICES)).toBeUndefined();
        });

        it('should show the Saved section when the Spend menu has it and there are saved searches', () => {
            // Given the Spend menu with its Saved section and two saved searches
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS], {hasSavedSearchesSection: true});
            const savedSearchItems = [createSavedSearchItem('1'), createSavedSearchItem('2')];

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems,
                todoCounts: createTodoCounts(),
            });

            // Then Saved is last and holds the saved searches in the order given
            expect(sections.at(-1)?.id).toBe(FLAT_NAV.SECTION.SAVED);
            expect(getSection(sections, FLAT_NAV.SECTION.SAVED)?.items).toEqual(savedSearchItems);
        });

        it('should keep the Saved section empty when the Spend menu does not have it', () => {
            // Given saved searches that are all pending delete while online, so the Spend menu leaves its Saved section out
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS]);
            const savedSearchItems = [createSavedSearchItem('1', {isDisabled: true})];

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems,
                todoCounts: createTodoCounts(),
            });

            // Then flat nav hides them too, but keeps Saved so it opens its empty state
            expect(getSection(sections, FLAT_NAV.SECTION.SAVED)?.items).toEqual([]);
        });

        it('should keep an empty Saved section when there are no saved searches', () => {
            // Given the Spend menu with its Saved section but no saved search to list
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS], {hasSavedSearchesSection: true});

            // When we build the sections
            const params: BuildFlatNavSectionsParams = {
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            };
            const sections = buildFlatNavSections(params);

            // Then Saved is still listed with no items and points to its empty state, so the user can find out how to save a search
            const savedSection = getSection(sections, FLAT_NAV.SECTION.SAVED);
            expect(savedSection?.items).toEqual([]);
            expect(savedSection?.emptyStateRoute).toBe(ROUTES.SEARCH_SAVED);
        });

        it('should open the Saved empty state while every saved search it lists is pending delete', () => {
            // Given saved searches that are all pending delete while offline, so the Saved list still shows them but none can be opened
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS], {hasSavedSearchesSection: true});

            // When we build the sections
            const sections = buildFlatNavSections({typeMenuSections, savedSearchItems: [createSavedSearchItem('1', {isDisabled: true})], todoCounts: createTodoCounts()});

            // Then the Saved row opens its empty state, the page deleting the last saved search lands on, so the row is never a dead press
            expect(getSection(sections, FLAT_NAV.SECTION.SAVED)?.emptyStateRoute).toBe(ROUTES.SEARCH_SAVED);
        });

        it('should give Saved no empty state while it lists a saved search that can be opened', () => {
            // Given one saved search pending delete and one that can still be opened
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS], {hasSavedSearchesSection: true});

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems: [createSavedSearchItem('1', {isDisabled: true}), createSavedSearchItem('2')],
                todoCounts: createTodoCounts(),
            });

            // Then Saved has no empty state, because its row opens the saved search that is left
            expect(getSection(sections, FLAT_NAV.SECTION.SAVED)?.emptyStateRoute).toBeUndefined();
        });

        it('should list My reports as the reports the user submitted while the Reports row opens all reports', () => {
            // Given the Spend menu of an approver, which lists My reports right after all reports
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.APPROVE]);

            // When we build the sections
            const params: BuildFlatNavSectionsParams = {
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            };
            const reportsSection = getRequiredSection(buildFlatNavSections(params), FLAT_NAV.SECTION.REPORTS);

            // Then My reports leads the list, followed by the to-do search, and keeps only the reports from the user
            expect(reportsSection.items.map((item) => item.key)).toEqual([SEARCH_KEYS.MY_REPORTS, SEARCH_KEYS.APPROVE]);
            const myReports = reportsSection.items.at(0);
            expect(myReports?.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH && myReports.translationPath).toBe('search.tabs.myReports');
            expect(myReports?.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH && myReports.searchQuery).toBe(suggestedSearches[SEARCH_KEYS.MY_REPORTS].searchQuery);
            expect(myReports?.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH && buildSearchQueryJSON(myReports.searchQuery)?.flatFilters).toEqual(
                expect.arrayContaining([expect.objectContaining({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, filters: [expect.objectContaining({value: `${ACCOUNT_ID}`})]})]),
            );
            // And the row opens all reports, which no item lists, so landing on Reports highlights no item
            expect(reportsSection.rowItem?.searchQuery).toBe(suggestedSearches[SEARCH_KEYS.REPORTS].searchQuery);
            expect(reportsSection.items.map((item) => item.key)).not.toContain(SEARCH_KEYS.REPORTS);
        });

        it('should leave out My reports when the Spend menu does not show all reports', () => {
            // Given a Spend menu without the reports search, which then has no My reports either
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.SUBMIT]);

            // When we build the sections
            const sections = buildFlatNavSections({typeMenuSections, savedSearchItems: []});

            // Then no search is added that the Spend menu does not show, and the row has no search of its own to open
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.SUBMIT]);
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.rowItem).toBeUndefined();
        });

        it('should list only "My expenses" under Expenses while the Expenses row opens all expenses', () => {
            // Given the Spend menu of a user who both submits and approves
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES, SEARCH_KEYS.REPORTS]);

            // When we build the sections
            const sections = buildFlatNavSections({typeMenuSections, savedSearchItems: [], todoCounts: createTodoCounts()});

            // Then Expenses lists only My expenses, and its row opens all expenses, so no "All expenses" item repeats the row
            const expenses = getRequiredSection(sections, FLAT_NAV.SECTION.EXPENSES);
            expect(expenses.items.map((item) => item.key)).toEqual([SEARCH_KEYS.MY_EXPENSES]);
            expect(expenses.items.map((item) => (item.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH ? item.translationPath : undefined))).toEqual(['search.tabs.myExpenses']);
            expect(expenses.rowItem?.key).toBe(SEARCH_KEYS.EXPENSES);
            expect(shouldShowFlatNavSectionSubnav(expenses)).toBe(true);
        });

        it('should keep the Expenses row without items for a user the Spend menu has no "My expenses" for', () => {
            // Given the Spend menu of a user without the dual role
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS]);

            // When we build the sections
            const sections = buildFlatNavSections({typeMenuSections, savedSearchItems: [], todoCounts: createTodoCounts()});

            // Then Expenses still shows, its row opens all expenses, and it has no subnav since it lists nothing
            const expenses = getRequiredSection(sections, FLAT_NAV.SECTION.EXPENSES);
            expect(expenses.items).toEqual([]);
            expect(expenses.rowItem?.key).toBe(SEARCH_KEYS.EXPENSES);
            expect(getFlatNavSectionItemToOpen(expenses)?.key).toBe(SEARCH_KEYS.EXPENSES);
            expect(shouldShowFlatNavSectionSubnav(expenses)).toBe(false);
        });

        it('should carry the default query and icon of each search', () => {
            // Given the Spend menu with the expenses search
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS]);

            // When we build the sections
            const params: BuildFlatNavSectionsParams = {
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            };
            const sections = buildFlatNavSections(params);

            // Then the row item keeps what navigation needs to open it
            const expensesItem = getSection(sections, FLAT_NAV.SECTION.EXPENSES)?.rowItem;
            expect(expensesItem).toMatchObject({
                type: FLAT_NAV.ITEM_TYPE.CANNED_SEARCH,
                key: SEARCH_KEYS.EXPENSES,
                sectionID: FLAT_NAV.SECTION.EXPENSES,
                translationPath: suggestedSearches[SEARCH_KEYS.EXPENSES].translationPath,
                searchQuery: suggestedSearches[SEARCH_KEYS.EXPENSES].searchQuery,
                iconName: suggestedSearches[SEARCH_KEYS.EXPENSES].icon,
            });
        });
    });

    describe('badges', () => {
        const typeMenuSections = createTypeMenuSections([
            SEARCH_KEYS.EXPENSES,
            SEARCH_KEYS.REPORTS,
            SEARCH_KEYS.SUBMIT,
            SEARCH_KEYS.APPROVE,
            SEARCH_KEYS.PAY,
            SEARCH_KEYS.EXPORT,
            SEARCH_KEYS.STATEMENTS,
        ]);

        it('should give each todo search its own count', () => {
            // Given todo counts
            const todoCounts = {
                [SEARCH_KEYS.SUBMIT]: 2,
                [SEARCH_KEYS.APPROVE]: 0,
                [SEARCH_KEYS.PAY]: 7,
                [SEARCH_KEYS.EXPORT]: 1,
            };

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems: [],
                todoCounts,
            });

            // Then every todo search shows its count, and none is shown for a zero count or a search without a todo
            const badgeTextByKey = Object.fromEntries(
                sections.flatMap((section) => section.items.map((item) => [item.key, item.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH ? item.badgeText : undefined])),
            );
            expect(badgeTextByKey[SEARCH_KEYS.SUBMIT]).toBe('2');
            expect(badgeTextByKey[SEARCH_KEYS.APPROVE]).toBeUndefined();
            expect(badgeTextByKey[SEARCH_KEYS.PAY]).toBe('7');
            expect(badgeTextByKey[SEARCH_KEYS.EXPORT]).toBe('1');
            expect(badgeTextByKey[SEARCH_KEYS.STATEMENTS]).toBeUndefined();
        });

        it('should cap a count above the maximum', () => {
            // Given a count above the badge maximum
            const todoCounts = createTodoCounts({
                [SEARCH_KEYS.SUBMIT]: CONST.SEARCH.TODO_BADGE_MAX_COUNT + 1,
            });

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems: [],
                todoCounts,
            });

            // Then the badge reads "<max>+"
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.items.find((item) => item.key === SEARCH_KEYS.SUBMIT)).toMatchObject({badgeText: `${CONST.SEARCH.TODO_BADGE_MAX_COUNT}+`});
        });

        it('should sum the submit, approve and pay counts for the Reports section', () => {
            // Given todo counts
            const todoCounts = createTodoCounts({
                [SEARCH_KEYS.SUBMIT]: 2,
                [SEARCH_KEYS.APPROVE]: 3,
                [SEARCH_KEYS.PAY]: 4,
                [SEARCH_KEYS.EXPORT]: 9,
            });

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems: [],
                todoCounts,
            });

            // Then Reports shows their total, without the export count that belongs to Accounting
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.badgeText).toBe('9');
        });

        it('should show the export count on the Accounting section', () => {
            // Given an export count
            const todoCounts = createTodoCounts({[SEARCH_KEYS.EXPORT]: 5});

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems: [],
                todoCounts,
            });

            // Then Accounting shows it
            expect(getSection(sections, FLAT_NAV.SECTION.ACCOUNTING)?.badgeText).toBe('5');
        });

        it('should show no section badge for a section without todo searches or without a count', () => {
            // Given a pending todo count and a saved search
            const savedTypeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.SUBMIT], {hasSavedSearchesSection: true});

            // When we build the sections with no count for the todo searches
            const sections = buildFlatNavSections({
                typeMenuSections: savedTypeMenuSections,
                savedSearchItems: [createSavedSearchItem('1')],
                todoCounts: createTodoCounts(),
            });

            // Then no section has a badge: Expenses and Saved have no todo searches, and Reports has a zero count
            expect(sections.map((section) => section.badgeText)).toEqual([undefined, undefined, undefined]);
        });

        it('should not count a todo search the user cannot see', () => {
            // Given a count for approve, but a Spend menu that does not show it
            const menuWithoutApprove = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.SUBMIT]);
            const todoCounts = createTodoCounts({
                [SEARCH_KEYS.SUBMIT]: 1,
                [SEARCH_KEYS.APPROVE]: 10,
            });

            // When we build the sections
            const sections = buildFlatNavSections({
                typeMenuSections: menuWithoutApprove,
                savedSearchItems: [],
                todoCounts,
            });

            // Then the Reports badge counts only the search that is shown
            expect(getSection(sections, FLAT_NAV.SECTION.REPORTS)?.badgeText).toBe('1');
        });

        it('should count reports to approve that the rows do not list', () => {
            // Given a Spend menu built while approvals are not watched, which leaves out Needs approval
            const menuWithoutApprove = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.SUBMIT]);
            const sections = buildFlatNavSections({typeMenuSections: menuWithoutApprove, savedSearchItems: []});
            const reportsSection = getSection(sections, FLAT_NAV.SECTION.REPORTS);
            if (!reportsSection) {
                throw new Error('No Reports section');
            }

            // When a bar row sums its to-dos while the user has reports to approve
            const badgeText = getFlatNavSectionBadgeText(reportsSection, createTodoCounts({[SEARCH_KEYS.SUBMIT]: 2, [SEARCH_KEYS.APPROVE]: 1}), true);

            // Then the reports to approve count, since having them is what lists Needs approval on Search
            expect(badgeText).toBe('3');
        });

        it('should not count reports to approve in Accounting', () => {
            // Given an Accounting section and reports to approve and export
            const sections = buildFlatNavSections({typeMenuSections, savedSearchItems: []});
            const accountingSection = getSection(sections, FLAT_NAV.SECTION.ACCOUNTING);
            if (!accountingSection) {
                throw new Error('No Accounting section');
            }

            // When a bar row sums its to-dos
            const badgeText = getFlatNavSectionBadgeText(accountingSection, createTodoCounts({[SEARCH_KEYS.APPROVE]: 4, [SEARCH_KEYS.EXPORT]: 1}), true);

            // Then only the reports to export count, since Needs approval belongs to Reports
            expect(badgeText).toBe('1');
        });

        it('should cap the section badge at the todo badge limit', () => {
            // Given a Reports section and more to-dos than a badge shows
            const sections = buildFlatNavSections({typeMenuSections, savedSearchItems: []});
            const reportsSection = getSection(sections, FLAT_NAV.SECTION.REPORTS);
            if (!reportsSection) {
                throw new Error('No Reports section');
            }

            // When we sum its to-dos
            const badgeText = getFlatNavSectionBadgeText(reportsSection, createTodoCounts({[SEARCH_KEYS.SUBMIT]: CONST.SEARCH.TODO_BADGE_MAX_COUNT, [SEARCH_KEYS.PAY]: 1}));

            // Then the badge shows the limit, as the item badges do
            expect(badgeText).toBe(`${CONST.SEARCH.TODO_BADGE_MAX_COUNT}+`);
        });

        it('should tell which sections hold a todo search', () => {
            // Given every section the bar can list
            // When we ask which can carry a to-do badge
            // Then only Reports and Accounting can, since only they hold submit, approve, pay or export
            expect(FLAT_NAV_SECTION_DEFINITIONS.filter((definition) => hasFlatNavSectionTodoSearch(definition.id)).map((definition) => definition.id)).toEqual([
                FLAT_NAV.SECTION.REPORTS,
                FLAT_NAV.SECTION.ACCOUNTING,
            ]);
        });

        it('should return undefined from getFlatNavSectionBadgeText for items without a todo search', () => {
            // Given the Expenses section of a user who has My expenses, so it lists an item
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.SUBMIT]),
                savedSearchItems: [],
                todoCounts: createTodoCounts({[SEARCH_KEYS.SUBMIT]: 3}),
            });
            const expensesSection = getSection(sections, FLAT_NAV.SECTION.EXPENSES);
            if (!expensesSection) {
                throw new Error('No Expenses section');
            }

            // When we compute their badge
            // Then there is none, since Expenses contains no todo searches like approve or submit
            expect(getFlatNavSectionBadgeText(expensesSection, createTodoCounts({[SEARCH_KEYS.SUBMIT]: 3, [SEARCH_KEYS.APPROVE]: 2}))).toBeUndefined();
        });
    });

    describe('getActiveFlatNavItem', () => {
        const savedSearchKey = savedSearchIDToSearchKey('1');
        const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.SUBMIT, SEARCH_KEYS.STATEMENTS], {hasSavedSearchesSection: true});
        const sections = buildFlatNavSections({
            typeMenuSections,
            savedSearchItems: [createSavedSearchItem('1')],
            todoCounts: createTodoCounts(),
        });

        it('should find the section and item of a visible canned search', () => {
            // Given the search key of a visible canned search
            // When we resolve the active item
            // Then both its section and its item are found
            expect(getActiveFlatNavItem(sections, SEARCH_KEYS.SUBMIT)).toEqual({
                sectionID: FLAT_NAV.SECTION.REPORTS,
                itemKey: SEARCH_KEYS.SUBMIT,
            });
        });

        it('should highlight only the Reports row while all reports are open', () => {
            // Given the search the Reports row opens, which no item lists
            // When we resolve the active item
            const activeItem = getActiveFlatNavItem(sections, SEARCH_KEYS.REPORTS);

            // Then Reports is active and its key marks no listed row, so pressing the row again does not reopen it
            expect(activeItem).toEqual({sectionID: FLAT_NAV.SECTION.REPORTS, itemKey: SEARCH_KEYS.REPORTS});
            expect(getFlatNavSubnavMarkerTop(getRequiredSection(sections, FLAT_NAV.SECTION.REPORTS).items, activeItem?.itemKey, {item: 36, marker: 16})).toBeUndefined();
        });

        it('should find the Expenses item of "My expenses" when the user has it', () => {
            // Given the sections of a user who has "My expenses"
            const sectionsWithMyExpenses = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES, SEARCH_KEYS.REPORTS]),
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            });

            // When we resolve the active item of its key
            // Then its own item is active in the Expenses section
            expect(getActiveFlatNavItem(sectionsWithMyExpenses, SEARCH_KEYS.MY_EXPENSES)).toEqual({
                sectionID: FLAT_NAV.SECTION.EXPENSES,
                itemKey: SEARCH_KEYS.MY_EXPENSES,
            });
        });

        it('should highlight only the Expenses row while all expenses are open', () => {
            // Given the sections of a user who has "My expenses", and the search the Expenses row opens, which no item lists
            const sectionsWithMyExpenses = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES, SEARCH_KEYS.REPORTS]),
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            });

            // When we resolve the active item
            const activeItem = getActiveFlatNavItem(sectionsWithMyExpenses, SEARCH_KEYS.EXPENSES);

            // Then Expenses is active and its key marks no listed row, so My expenses is not highlighted
            expect(activeItem).toEqual({sectionID: FLAT_NAV.SECTION.EXPENSES, itemKey: SEARCH_KEYS.EXPENSES});
            expect(getFlatNavSubnavMarkerTop(getRequiredSection(sectionsWithMyExpenses, FLAT_NAV.SECTION.EXPENSES).items, activeItem?.itemKey, {item: 36, marker: 16})).toBeUndefined();
        });

        it('should find the section and item of a visible saved search', () => {
            // Given the key of a saved search that has a row
            // When we resolve the active item
            // Then it sits in Saved
            expect(getActiveFlatNavItem(sections, savedSearchKey)).toEqual({
                sectionID: FLAT_NAV.SECTION.SAVED,
                itemKey: savedSearchKey,
            });
        });

        it('should keep the section highlighted for a saved search that has no row', () => {
            // Given the key of a saved search that was deleted
            const deletedSearchKey = savedSearchIDToSearchKey('deleted');

            // When we resolve the active item
            // Then Saved is active without an item
            expect(getActiveFlatNavItem(sections, deletedSearchKey)).toEqual({
                sectionID: FLAT_NAV.SECTION.SAVED,
                itemKey: undefined,
            });
        });

        it('should keep the section highlighted for a search the user cannot see', () => {
            // Given a deep link to Approve, which the Spend menu does not show this user, under a section they can see
            // When we resolve the active item
            // Then Reports is active without an item
            expect(getActiveFlatNavItem(sections, SEARCH_KEYS.APPROVE)).toEqual({
                sectionID: FLAT_NAV.SECTION.REPORTS,
                itemKey: undefined,
            });
        });

        it('should return undefined when the section is not visible', () => {
            // Given a search key of a section the user does not see, because trips is hidden
            // When we resolve the active item
            // Then nothing is active
            expect(getActiveFlatNavItem(sections, SEARCH_KEYS.TRIPS)).toBeUndefined();
        });

        it('should return undefined for a search without a section', () => {
            // Given an Insights key, and no key at all, as when a chat or task search is open
            // When we resolve the active item
            // Then nothing is active
            expect(getActiveFlatNavItem(sections, SEARCH_KEYS.TOP_SPENDERS)).toBeUndefined();
            expect(getActiveFlatNavItem(sections, undefined)).toBeUndefined();
        });
    });

    describe('getFlatNavSectionDefinitionForSearchKey', () => {
        it.each([
            ['an item of a section', SEARCH_KEYS.MY_EXPENSES, 'search.tabs.expenses'],
            ['the search a section row opens', SEARCH_KEYS.REPORTS, 'common.reports'],
            ['an Accounting search', SEARCH_KEYS.STATEMENTS, 'search.tabs.accounting'],
            ['a saved search', savedSearchIDToSearchKey('1'), SAVED_SEARCHES_TRANSLATION_PATH],
        ] as const)('should give the label of the section for %s', (_, searchKey, translationPath) => {
            // Given a search key, which is all the narrow header reads to name the page
            // When we look up the section it belongs to
            // Then the section's label is the one the header shows
            expect(getFlatNavSectionDefinitionForSearchKey(searchKey)?.translationPath).toBe(translationPath);
        });

        it('should return undefined for a search without a section', () => {
            // Given an Insights key, and no key at all, as when a chat or task search is open
            // When we look up the section
            // Then there is none, so the header keeps its default title
            expect(getFlatNavSectionDefinitionForSearchKey(SEARCH_KEYS.TOP_SPENDERS)).toBeUndefined();
            expect(getFlatNavSectionDefinitionForSearchKey(undefined)).toBeUndefined();
        });
    });

    describe('getFlatNavNarrowTabs', () => {
        const savedSearchKey = savedSearchIDToSearchKey('1');
        const pendingDeleteSearchKey = savedSearchIDToSearchKey('2');
        const sections = buildFlatNavSections({
            typeMenuSections: createTypeMenuSections(
                [SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.SUBMIT, SEARCH_KEYS.INVOICES, SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.STATEMENTS],
                {hasSavedSearchesSection: true},
            ),
            savedSearchItems: [createSavedSearchItem('1'), createSavedSearchItem('2', {isDisabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE})],
        });
        const getTabKeys = (searchKey: SearchKey | undefined, isOffline = false) => getFlatNavNarrowTabs({sections, searchKey, isOffline})?.items.map((item) => item.key);

        it('should list only the searches of the Expenses section, with the search the Expenses row opens first', () => {
            // Given a user on "My expenses" who also sees reports, invoices, accounting and saved searches
            // When we scope the narrow tabs
            const tabs = getFlatNavNarrowTabs({sections, searchKey: SEARCH_KEYS.MY_EXPENSES, isOffline: false});

            // Then only the two Expenses searches are tabs, and all expenses comes first because narrow layouts have no row to open it from
            expect(tabs?.sectionID).toBe(FLAT_NAV.SECTION.EXPENSES);
            expect(tabs?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES]);
        });

        it('should put the search the Reports row opens before the Reports items', () => {
            // Given a user on all reports, which the wide bar opens from the section row and lists under no item
            // When we scope the narrow tabs
            // Then all reports is the first tab, because narrow layouts have no row to open it from, so it would otherwise have no tab to select
            expect(getTabKeys(SEARCH_KEYS.REPORTS)).toEqual([SEARCH_KEYS.REPORTS, SEARCH_KEYS.MY_REPORTS, SEARCH_KEYS.SUBMIT]);
            expect(getTabKeys(SEARCH_KEYS.SUBMIT)).toEqual([SEARCH_KEYS.REPORTS, SEARCH_KEYS.MY_REPORTS, SEARCH_KEYS.SUBMIT]);
        });

        it('should keep a single tab for a section with one search', () => {
            // Given a user on Invoices, the only search of its section
            // When we scope the narrow tabs
            // Then the one tab stays, since the narrow header has a fixed height that includes the tab row
            expect(getTabKeys(SEARCH_KEYS.INVOICES)).toEqual([SEARCH_KEYS.INVOICES]);
        });

        it('should list the whole Accounting section without a subtab and only the subtab searches with one', () => {
            // Given a user on Card statements who sees two Month end close searches
            // When we scope the narrow tabs with and without the subtab of the page
            const subtabDefinition = getAccountingSubtabDefinition(SEARCH_KEYS.STATEMENTS);
            const subtabTabs = getFlatNavNarrowTabs({sections, searchKey: SEARCH_KEYS.STATEMENTS, isOffline: false, accountingSubtabDefinition: subtabDefinition});

            // Then both list the visible accounting searches, as Month end close is the only subtab so far
            expect(getTabKeys(SEARCH_KEYS.STATEMENTS)).toEqual([SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.STATEMENTS]);
            expect(subtabTabs?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.STATEMENTS]);
        });

        it('should leave the subtab out of another section', () => {
            // Given a subtab definition that outlived a switch to the Expenses section
            const subtabDefinition = getAccountingSubtabDefinition(SEARCH_KEYS.STATEMENTS);

            // When we scope the narrow tabs of an Expenses search
            const tabs = getFlatNavNarrowTabs({sections, searchKey: SEARCH_KEYS.EXPENSES, isOffline: false, accountingSubtabDefinition: subtabDefinition});

            // Then the subtab does not filter the Expenses tabs away
            expect(tabs?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES]);
        });

        it('should hide a saved search pending delete while online and keep it while offline', () => {
            // Given a user on a saved search while another one is pending delete
            // When we scope the narrow tabs online and offline
            // Then the deleted one has a tab only offline, where it is shown greyed out until the delete syncs
            expect(getTabKeys(savedSearchKey)).toEqual([savedSearchKey]);
            expect(getTabKeys(savedSearchKey, true)).toEqual([savedSearchKey, pendingDeleteSearchKey]);
        });

        it('should not scope the tabs to Saved for a saved search that is hidden', () => {
            // Given a user still on a saved search they deleted while online, and on one that no longer exists
            // When we scope the narrow tabs
            // Then nothing is scoped, because none of the Saved tabs could be selected
            expect(getTabKeys(pendingDeleteSearchKey)).toBeUndefined();
            expect(getTabKeys(savedSearchIDToSearchKey('deleted'))).toBeUndefined();
        });

        it('should not scope the tabs when the Saved section is not visible', () => {
            // Given a saved search link opened by a user the Spend menu shows no saved searches
            const sectionsWithoutSaved = buildFlatNavSections({typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES]), savedSearchItems: []});

            // When we scope the narrow tabs
            // Then nothing is scoped and the page keeps every search as a tab
            expect(getFlatNavNarrowTabs({sections: sectionsWithoutSaved, searchKey: savedSearchKey, isOffline: false})).toBeUndefined();
        });

        it('should not scope the tabs for a search the user cannot see or one without a section', () => {
            // Given links to Approve, hidden in a visible section, and to Trips, whose section is hidden, plus an Insights key and no key
            // When we scope the narrow tabs
            // Then nothing is scoped, because the section's tabs would have none selected
            expect(getTabKeys(SEARCH_KEYS.APPROVE)).toBeUndefined();
            expect(getTabKeys(SEARCH_KEYS.TRIPS)).toBeUndefined();
            expect(getTabKeys(SEARCH_KEYS.TOP_SPENDERS)).toBeUndefined();
            expect(getTabKeys(undefined)).toBeUndefined();
        });
    });

    describe('getFlatNavSectionItemToOpen', () => {
        it('should return the first item of a section whose row has no search of its own', () => {
            // Given the Accounting section of an admin
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.EXPORT, SEARCH_KEYS.STATEMENTS]),
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            });

            // When we resolve what the section opens
            const defaultItem = getFlatNavSectionItemToOpen(getRequiredSection(sections, FLAT_NAV.SECTION.ACCOUNTING));

            // Then it is the first item
            expect(defaultItem?.key).toBe(SEARCH_KEYS.EXPORT);
        });

        it('should return all reports for the Reports section rather than its first item', () => {
            // Given the Reports section of an approver, which lists My reports first
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.APPROVE]),
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            });

            // When we resolve what the section opens
            const defaultItem = getFlatNavSectionItemToOpen(getRequiredSection(sections, FLAT_NAV.SECTION.REPORTS));

            // Then it is all reports, so landing on Reports shows every report before the user narrows it
            expect(defaultItem?.key).toBe(SEARCH_KEYS.REPORTS);
        });

        it('should open all expenses from the Expenses section even when "My expenses" is listed', () => {
            // Given the Expenses section of a user who has "My expenses"
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES, SEARCH_KEYS.REPORTS]),
                savedSearchItems: [],
                todoCounts: createTodoCounts(),
            });

            // When we resolve what the section opens
            const defaultItem = getFlatNavSectionItemToOpen(getRequiredSection(sections, FLAT_NAV.SECTION.EXPENSES));

            // Then it is all expenses, as before "My expenses" existed
            expect(defaultItem?.key).toBe(SEARCH_KEYS.EXPENSES);
        });

        it('should skip a saved search that is pending delete', () => {
            // Given a Saved section whose first saved search is pending delete
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS], {hasSavedSearchesSection: true}),
                savedSearchItems: [createSavedSearchItem('1', {isDisabled: true}), createSavedSearchItem('2')],
                todoCounts: createTodoCounts(),
            });

            // When we resolve what the section opens
            const defaultItem = getFlatNavSectionItemToOpen(getRequiredSection(sections, FLAT_NAV.SECTION.SAVED));

            // Then it is the first saved search that can be opened
            expect(defaultItem?.key).toBe(savedSearchIDToSearchKey('2'));
        });

        it('should return undefined when no item can be opened', () => {
            // Given a section with only a saved search that is pending delete
            const section: FlatNavSection = {
                id: FLAT_NAV.SECTION.SAVED,
                translationPath: SAVED_SEARCHES_TRANSLATION_PATH,
                iconName: 'Bookmark',
                items: [createSavedSearchItem('1', {isDisabled: true})],
            };

            // When we resolve what the section opens
            // Then there is nothing to open because pending delete items cannot be opened
            expect(getFlatNavSectionItemToOpen(section)).toBeUndefined();
        });

        it('should return the item the user last had open in the section', () => {
            // Given the Reports section of an approver who last had Needs approval open
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.APPROVE]),
                savedSearchItems: [],
            });

            // When we resolve what the section opens
            const defaultItem = getFlatNavSectionItemToOpen(getRequiredSection(sections, FLAT_NAV.SECTION.REPORTS), SEARCH_KEYS.APPROVE);

            // Then the user lands back on Needs approval instead of all reports
            expect(defaultItem?.key).toBe(SEARCH_KEYS.APPROVE);
        });

        it.each([
            ['no longer listed in the section', SEARCH_KEYS.PAY, [createSavedSearchItem('1')], SEARCH_KEYS.REPORTS],
            ['a saved search pending delete', savedSearchIDToSearchKey('2'), [createSavedSearchItem('1'), createSavedSearchItem('2', {isDisabled: true})], savedSearchIDToSearchKey('1')],
        ] as const)('should fall back to what the section opens by default when the last item is %s', (_, lastItemKey, savedSearchItems, expectedKey) => {
            // Given a section whose remembered item cannot be opened anymore
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.APPROVE], {hasSavedSearchesSection: true}),
                savedSearchItems: [...savedSearchItems],
            });
            const sectionID = lastItemKey === SEARCH_KEYS.PAY ? FLAT_NAV.SECTION.REPORTS : FLAT_NAV.SECTION.SAVED;

            // When we resolve what the section opens
            const defaultItem = getFlatNavSectionItemToOpen(getRequiredSection(sections, sectionID), lastItemKey);

            // Then it is the row's own search or the first item, as if nothing was remembered
            expect(defaultItem?.key).toBe(expectedKey);
        });

        it('should return the row search of the section on screen instead of the remembered item', () => {
            // Given the Reports section of an approver who last had My reports open
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.APPROVE]),
                savedSearchItems: [],
            });
            const reportsSection = getRequiredSection(sections, FLAT_NAV.SECTION.REPORTS);

            // When we resolve what the row opens with the section on screen and off screen
            // Then on screen it is all reports, which no subnav item lists, and off screen the user returns to My reports
            expect(getFlatNavSectionItemToOpen(reportsSection, SEARCH_KEYS.MY_REPORTS, true)?.key).toBe(SEARCH_KEYS.REPORTS);
            expect(getFlatNavSectionItemToOpen(reportsSection, SEARCH_KEYS.MY_REPORTS, false)?.key).toBe(SEARCH_KEYS.MY_REPORTS);
        });

        it('should return the remembered item of the section on screen when its row has no search of its own', () => {
            // Given the Accounting section, whose row has no search of its own, with Statements remembered
            const sections = buildFlatNavSections({
                typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.EXPORT, SEARCH_KEYS.STATEMENTS]),
                savedSearchItems: [],
            });

            // When we resolve what the row opens with the section on screen
            const defaultItem = getFlatNavSectionItemToOpen(getRequiredSection(sections, FLAT_NAV.SECTION.ACCOUNTING), SEARCH_KEYS.STATEMENTS, true);

            // Then it stays on Statements, since only a row search is out of the subnav's reach
            expect(defaultItem?.key).toBe(SEARCH_KEYS.STATEMENTS);
        });
    });

    describe('buildFlatNavSections without todo counts', () => {
        it('should build the same sections and items, with no badges', () => {
            // Given a Spend menu with a todo search that has a count
            const typeMenuSections = createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.SUBMIT, SEARCH_KEYS.APPROVE]);
            const withCounts = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems: [],
                todoCounts: createTodoCounts({[SEARCH_KEYS.SUBMIT]: 4}),
            });

            // When the sections are built without counts, as the always mounted section rows build them
            const withoutCounts = buildFlatNavSections({
                typeMenuSections,
                savedSearchItems: [],
            });

            // Then only the badges differ, so the rows open the same items the subnav lists
            const getKeys = (sections: FlatNavSection[]) => sections.map((section) => [section.id, section.items.map((item) => item.key)]);
            expect(getKeys(withoutCounts)).toEqual(getKeys(withCounts));
            expect(withoutCounts.every((section) => section.badgeText === undefined)).toBe(true);
            expect(withoutCounts.flatMap((section) => section.items).every((item) => item.type === FLAT_NAV.ITEM_TYPE.SAVED_SEARCH || item.badgeText === undefined)).toBe(true);
        });
    });

    describe('getFlatNavSubnavMarkerTop', () => {
        // Arbitrary heights, so the test checks the arithmetic and not the current design values
        const rowHeights = {item: 36, marker: 16};
        const items = [createSavedSearchItem('1'), createSavedSearchItem('2'), createSavedSearchItem('3')];

        it('should centre the marker on the active row', () => {
            // Given three rows of a fixed height
            // When the third row is active
            const top = getFlatNavSubnavMarkerTop(items, savedSearchIDToSearchKey('3'), rowHeights);

            // Then the marker sits below the two rows above it, centred in its own row, since rows are never measured
            expect(top).toBe(2 * rowHeights.item + (rowHeights.item - rowHeights.marker) / 2);
        });

        it('should place no marker when no listed row is active', () => {
            // Given the same rows
            // When there is no active search, or the active one has no row, such as a deleted saved search
            // Then there is nothing to mark, which fades the marker out
            expect(getFlatNavSubnavMarkerTop(items, undefined, rowHeights)).toBeUndefined();
            expect(getFlatNavSubnavMarkerTop(items, savedSearchIDToSearchKey('404'), rowHeights)).toBeUndefined();
        });
    });

    describe('canOpenFlatNavSection', () => {
        const savedSection: FlatNavSection = {id: FLAT_NAV.SECTION.SAVED, translationPath: 'search.savedSearchesMenuItemTitle', iconName: 'Bookmark', items: []};

        it.each([
            ['opens its empty state when it has no items', {...savedSection, emptyStateRoute: ROUTES.SEARCH_SAVED}, true],
            ['opens nothing when every item is disabled and it has no empty state', {...savedSection, items: [createSavedSearchItem('1', {isDisabled: true})]}, false],
        ])('should decide whether a section that %s can be opened', (_, section, expected) => {
            // Given a section with no item that can be opened
            // When we check whether its row opens anything
            // Then only an empty state route makes it openable, so the More menu does not list a row that does nothing
            expect(canOpenFlatNavSection(section)).toBe(expected);
        });
    });

    describe('getFlatNavSectionIDForEmptyStateScreen', () => {
        it.each([
            [SCREENS.SEARCH.SAVED_EMPTY, FLAT_NAV.SECTION.SAVED],
            [SCREENS.SEARCH.ROOT, undefined],
            [undefined, undefined],
        ])('should map %s to the section %s', (screenName, expectedSectionID) => {
            // Given the screen focused in the Search tab
            // When we look up the section whose empty state it is
            // Then only an empty state screen maps to a section, a search screen is resolved from its search key instead
            expect(getFlatNavSectionIDForEmptyStateScreen(screenName)).toBe(expectedSectionID);
        });
    });

    describe('shouldShowFlatNavSectionSubnav', () => {
        const sections = buildFlatNavSections({
            typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.APPROVE, SEARCH_KEYS.TRIPS], {hasSavedSearchesSection: true}),
            savedSearchItems: [createSavedSearchItem('1')],
        });

        it.each([
            ['a section with a single search, whose list would only repeat the row', FLAT_NAV.SECTION.TRAVEL, false],
            ['a section with several searches', FLAT_NAV.SECTION.REPORTS, true],
            ['the Saved section with a single search, whose row holds its menu', FLAT_NAV.SECTION.SAVED, true],
        ] as const)('should decide the subnav of %s', (_, sectionID, expected) => {
            // Given one of the visible sections
            const section = getRequiredSection(sections, sectionID);

            // When the bar decides whether to list its searches under its row
            const shouldShow = shouldShowFlatNavSectionSubnav(section);

            // Then only a list that adds something to the row is shown
            expect(shouldShow).toBe(expected);
        });

        it('should list nothing for a section with no items', () => {
            // Given the Saved section of a user without saved searches, whose row opens its empty state
            const savedSection: FlatNavSection = {
                id: FLAT_NAV.SECTION.SAVED,
                translationPath: 'search.savedSearchesMenuItemTitle',
                iconName: 'Bookmark',
                items: [],
                emptyStateRoute: ROUTES.SEARCH_SAVED,
            };

            // When the bar decides whether to list its searches under its row
            // Then there is no subnav, even though Saved always lists its items, because there is nothing to list
            expect(shouldShowFlatNavSectionSubnav(savedSection)).toBe(false);
        });

        it('should list a single item when the row opens another search', () => {
            // Given the Reports section of a user who sees no to-do searches, so My reports is its only item
            const reportsSection = getRequiredSection(
                buildFlatNavSections({typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.REPORTS]), savedSearchItems: []}),
                FLAT_NAV.SECTION.REPORTS,
            );

            // When the bar decides whether to list its searches under its row
            // Then it lists My reports, which the row, opening all reports, does not reach
            expect(shouldShowFlatNavSectionSubnav(reportsSection)).toBe(true);
        });

        it('should list nothing under a row that opens its own search when the section has no items', () => {
            // Given a Reports section whose row opens all reports and which lists no item
            const reportsSection = getRequiredSection(sections, FLAT_NAV.SECTION.REPORTS);
            const rowOnlySection: FlatNavSection = {...reportsSection, items: []};

            // When the bar decides whether to list its searches under its row
            // Then no empty subnav is shown, since the row already opens the only search
            expect(rowOnlySection.rowItem?.key).toBe(SEARCH_KEYS.REPORTS);
            expect(shouldShowFlatNavSectionSubnav(rowOnlySection)).toBe(false);
        });

        it('should list the Accounting subtabs even when there is only one', () => {
            // Given an Accounting section whose searches all belong to Month end close
            const accountingSection = getRequiredSection(
                buildFlatNavSections({typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPORT, SEARCH_KEYS.STATEMENTS]), savedSearchItems: []}),
                FLAT_NAV.SECTION.ACCOUNTING,
            );
            const accountingSubnav = getFlatNavSubnavContent(accountingSection, undefined, true).section;

            // When the bar decides whether to list the subtabs under the row
            const shouldShow = shouldShowFlatNavSectionSubnav(accountingSubnav, true);

            // Then the single subtab is listed, because it names a page instead of repeating what the row opens
            expect(accountingSubnav.items).toHaveLength(1);
            expect(shouldShow).toBe(true);
        });
    });

    describe('Accounting subtabs', () => {
        function buildAccountingSection(keys: SearchKey[]): FlatNavSection {
            return getRequiredSection(buildFlatNavSections({typeMenuSections: createTypeMenuSections(keys), savedSearchItems: []}), FLAT_NAV.SECTION.ACCOUNTING);
        }

        it('should map each accounting search to Month end close', () => {
            // Given the five accounting searches
            const accountingKeys = [SEARCH_KEYS.EXPORT, SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.UNAPPROVED_CARD, SEARCH_KEYS.STATEMENTS, SEARCH_KEYS.RECONCILIATION];

            // When each one is looked up
            const subtabIDs = accountingKeys.map((key) => getAccountingSubtabDefinition(key)?.id);

            // Then a link to any of them opens Month end close, and a search outside Accounting has no subtab
            expect(subtabIDs).toEqual(Array(accountingKeys.length).fill(FLAT_NAV.ACCOUNTING_SUBTAB.MONTH_END_CLOSE));
            expect(getAccountingSubtabDefinition(SEARCH_KEYS.EXPENSES)).toBeUndefined();
        });

        it.each([
            [SEARCH_KEYS.MISSING_RECEIPT, FLAT_NAV.ACCOUNTING_SUBTAB.EXCEPTIONS],
            [SEARCH_KEYS.OUT_OF_POLICY, FLAT_NAV.ACCOUNTING_SUBTAB.AUDIT],
        ])('should map %s to the %s subtab', (searchKey, expectedSubtabID) => {
            // Given a search of the Exceptions or Audit subtab
            // When it is looked up
            const subtabID = getAccountingSubtabDefinition(searchKey)?.id;

            // Then a link to it opens its subtab
            expect(subtabID).toBe(expectedSubtabID);
        });

        it('should keep the Accounting section searches in subtab order', () => {
            // Given the Accounting section definition, which takes its searches from the subtabs
            const accountingDefinition = FLAT_NAV_SECTION_DEFINITIONS.find((definition) => definition.id === FLAT_NAV.SECTION.ACCOUNTING);

            // When its searches are read
            const searchKeys = accountingDefinition?.searchKeys;

            // Then they follow the subtab and tab order, so the section opens on Awaiting export
            expect(searchKeys).toEqual([
                SEARCH_KEYS.EXPORT,
                SEARCH_KEYS.UNAPPROVED_CASH,
                SEARCH_KEYS.UNAPPROVED_CARD,
                SEARCH_KEYS.STATEMENTS,
                SEARCH_KEYS.RECONCILIATION,
                SEARCH_KEYS.MISSING_RECEIPT,
                SEARCH_KEYS.OUT_OF_POLICY,
            ]);
        });

        it('should list only the searches the user can see, in tab order', () => {
            // Given a user who cannot see Awaiting export or Card accruals
            const accountingSection = buildAccountingSection([SEARCH_KEYS.RECONCILIATION, SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.STATEMENTS]);

            // When the subtabs are built
            const subtabs = buildAccountingSubtabs(accountingSection);

            // Then Month end close lists the visible searches in the spec order, whatever order the menu gave them in
            expect(subtabs).toHaveLength(1);
            expect(subtabs.at(0)?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.STATEMENTS, SEARCH_KEYS.RECONCILIATION]);
        });

        it('should have no subtabs when the Accounting section is hidden', () => {
            // Given a user who sees no accounting search, so the section is not built
            const accountingSection = getSection(buildFlatNavSections({typeMenuSections: createTypeMenuSections([SEARCH_KEYS.EXPENSES]), savedSearchItems: []}), FLAT_NAV.SECTION.ACCOUNTING);

            // When the subtabs are built
            const subtabs = buildAccountingSubtabs(accountingSection);

            // Then there is nothing to list, the same as the hidden Accounting row
            expect(subtabs).toEqual([]);
        });

        it.each([
            ['Awaiting export when the user can see it', [SEARCH_KEYS.EXPORT, SEARCH_KEYS.UNAPPROVED_CASH], SEARCH_KEYS.EXPORT],
            ['the first visible search when Awaiting export is hidden', [SEARCH_KEYS.STATEMENTS, SEARCH_KEYS.UNAPPROVED_CARD], SEARCH_KEYS.UNAPPROVED_CARD],
        ] as const)('should open Month end close on %s', (_, visibleKeys, expectedKey) => {
            // Given an Accounting section with some of its searches visible
            const accountingSection = buildAccountingSection([...visibleKeys]);

            // When the subnav is built with subtabs
            const {section} = getFlatNavSubnavContent(accountingSection, undefined, true);

            // Then the one Month end close row is labelled after the subtab and opens its first visible search
            expect(section.items).toHaveLength(1);
            expect(section.items.at(0)).toMatchObject({key: expectedKey, translationPath: 'search.tabs.monthEndClose'});
        });

        it('should highlight Month end close for any of its searches', () => {
            // Given a user on Card statements, which is not the first tab
            const accountingSection = buildAccountingSection([SEARCH_KEYS.EXPORT, SEARCH_KEYS.STATEMENTS]);

            // When the subnav works out its active row
            const {activeItemKey} = getFlatNavSubnavContent(accountingSection, SEARCH_KEYS.STATEMENTS, true);

            // Then the Month end close row, keyed by its first search, is the active one
            expect(activeItemKey).toBe(SEARCH_KEYS.EXPORT);
        });

        it('should list Exceptions and Audit below Month end close and highlight Audit on Out of policy', () => {
            // Given a user who sees Awaiting export, Missing receipt and Out of policy, and is on Out of policy
            const accountingSection = buildAccountingSection([SEARCH_KEYS.OUT_OF_POLICY, SEARCH_KEYS.MISSING_RECEIPT, SEARCH_KEYS.EXPORT]);

            // When the subnav is built with subtabs
            const {section, activeItemKey} = getFlatNavSubnavContent(accountingSection, SEARCH_KEYS.OUT_OF_POLICY, true);

            // Then the subtabs follow the spec order, each opens its first search, and Audit is the active row
            expect(section.items).toHaveLength(3);
            expect(section.items.at(0)).toMatchObject({key: SEARCH_KEYS.EXPORT, translationPath: 'search.tabs.monthEndClose'});
            expect(section.items.at(1)).toMatchObject({key: SEARCH_KEYS.MISSING_RECEIPT, translationPath: 'search.tabs.exceptions'});
            expect(section.items.at(2)).toMatchObject({key: SEARCH_KEYS.OUT_OF_POLICY, translationPath: 'search.tabs.audit'});
            expect(activeItemKey).toBe(SEARCH_KEYS.OUT_OF_POLICY);
        });

        it('should leave the subnav unchanged without the beta', () => {
            // Given the Accounting section and the subtabs beta off
            const accountingSection = buildAccountingSection([SEARCH_KEYS.EXPORT, SEARCH_KEYS.STATEMENTS]);

            // When the subnav is built
            const content = getFlatNavSubnavContent(accountingSection, SEARCH_KEYS.STATEMENTS, false);

            // Then it lists the searches themselves and highlights the current one
            expect(content.section).toBe(accountingSection);
            expect(content.activeItemKey).toBe(SEARCH_KEYS.STATEMENTS);
        });
    });

    describe('doesRouteOpenPreloadedSearch', () => {
        const EXPENSES_QUERY = suggestedSearches[SEARCH_KEYS.EXPENSES].searchQuery;

        it('should match the same query whatever searchKey and name the row carries', () => {
            // Given the preloaded query and a row that opens the same search with non-query params of its own
            const sectionRoute = ROUTES.SEARCH_ROOT.getRoute({
                query: EXPENSES_QUERY,
                name: 'Expenses',
                searchKey: SEARCH_KEYS.EXPENSES,
            });

            // When they are compared
            const result = doesRouteOpenPreloadedSearch(sectionRoute, EXPENSES_QUERY);

            // Then they match, since the screen already holds the results of that query
            expect(result).toBe(true);
        });

        it('should match the same query written with a different filter order', () => {
            // Given two spellings of one search
            const preloaded = 'type:expense sortBy:date sortOrder:desc';
            const sectionRoute = ROUTES.SEARCH_ROOT.getRoute({
                query: 'sortOrder:desc sortBy:date type:expense',
            });

            // When they are compared
            const result = doesRouteOpenPreloadedSearch(sectionRoute, preloaded);

            // Then the normalized queries are equal, so the click reveals the preloaded screen
            expect(result).toBe(true);
        });

        it.each([
            [
                'a row that opens another search',
                ROUTES.SEARCH_ROOT.getRoute({
                    query: suggestedSearches[SEARCH_KEYS.REPORTS].searchQuery,
                }),
                EXPENSES_QUERY,
            ],
            ['a section with nothing to open', undefined, EXPENSES_QUERY],
            ['no idle preload, as on native or once the Search tab was opened', ROUTES.SEARCH_ROOT.getRoute({query: EXPENSES_QUERY}), undefined],
        ] as const)('should not match for %s', (_, sectionRoute, preloaded) => {
            // Given a row and a preload that do not hold the same search
            // When they are compared
            const result = doesRouteOpenPreloadedSearch(sectionRoute, preloaded);

            // Then the click would not reveal the preloaded screen as-is, so it must stay frozen
            expect(result).toBe(false);
        });
    });
    describe('isSavedSearchOpenable', () => {
        it('should treat only a saved search that exists and is not pending delete as openable', () => {
            // Given a missing saved search, one waiting to be deleted and an ordinary one
            const pendingDelete = {name: 'Old', query: 'type:expense', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
            const ordinary = {name: 'Mine', query: 'type:expense'};

            // When each is checked
            // Then only the ordinary one counts, since the Saved row, the empty state and the delete redirect must agree on it
            expect(isSavedSearchOpenable(undefined)).toBe(false);
            expect(isSavedSearchOpenable(pendingDelete)).toBe(false);
            expect(isSavedSearchOpenable(ordinary)).toBe(true);
        });
    });
});
