/**
 * Pure builders for the flat nav sections: which Spend searches sit under which section, which of them the user can
 * see, their badges, and which section and item a search key belongs to. Hooks in this folder feed it Onyx data.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {TodoCounts} from '@hooks/useTodoCounts';

import {savedSearchIDToSearchKey, searchKeyToSavedSearchID} from '@libs/SearchKeyUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, buildSearchQueryString} from '@libs/SearchQueryUtils';
import type {SearchTypeMenuItem} from '@libs/SearchSuggestionUtils';
import {formatBadgeText, getItemBadgeText, isTodoSearchKey, SAVED_SEARCH_FALLBACK_ICON_NAME} from '@libs/SearchUIUtils';
import type {SearchTypeMenuSection} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {isUnnamedSavedSearch} from '@src/selectors/SavedSearches';
import type {SaveSearch} from '@src/types/onyx';
import type {SaveSearchItem} from '@src/types/onyx/SaveSearch';

import type {OnyxEntry} from 'react-native-onyx';

import type {
    AccountingSubtab,
    AccountingSubtabDefinition,
    ActiveFlatNavItem,
    FlatNavCannedSearchItem,
    FlatNavCannedSearchKey,
    FlatNavItem,
    FlatNavSavedSearchIconName,
    FlatNavSavedSearchItem,
    FlatNavSection,
    FlatNavSectionDefinition,
    FlatNavSectionID,
    FlatNavSubnavRowHeights,
} from './types';

import FLAT_NAV from './FLAT_NAV';

const SAVED_SEARCHES_TRANSLATION_PATH = 'search.savedSearchesMenuItemTitle' satisfies TranslationPaths;

/** The Accounting subtabs in render order. The Accounting section lists their searches in the same order. */
const ACCOUNTING_SUBTAB_DEFINITIONS: readonly AccountingSubtabDefinition[] = [
    {
        id: FLAT_NAV.ACCOUNTING_SUBTAB.MONTH_END_CLOSE,
        translationPath: 'search.tabs.monthEndClose',
        iconName: 'Calendar',
        searchKeys: [
            CONST.SEARCH.SEARCH_KEYS.EXPORT,
            CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH,
            CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD,
            CONST.SEARCH.SEARCH_KEYS.STATEMENTS,
            CONST.SEARCH.SEARCH_KEYS.RECONCILIATION,
        ],
    },
    {
        id: FLAT_NAV.ACCOUNTING_SUBTAB.EXCEPTIONS,
        translationPath: 'search.tabs.exceptions',
        iconName: 'Exclamation',
        searchKeys: [CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT],
    },
    {
        id: FLAT_NAV.ACCOUNTING_SUBTAB.AUDIT,
        translationPath: 'search.tabs.audit',
        iconName: 'MagnifyingGlass',
        searchKeys: [CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY],
    },
];

/**
 * The flat nav sections in render order. Insights has no section: only users without the Insights page reach those
 * charts as searches, and Spend navigation already hides them.
 */
const FLAT_NAV_SECTION_DEFINITIONS: readonly FlatNavSectionDefinition[] = [
    {
        id: FLAT_NAV.SECTION.EXPENSES,
        translationPath: 'search.tabs.expenses',
        iconName: 'ReceiptMultiple',
        searchKeys: [CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES],
        rowSearchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
    },
    {
        id: FLAT_NAV.SECTION.REPORTS,
        translationPath: 'common.reports',
        iconName: 'Document',
        searchKeys: [
            CONST.SEARCH.SEARCH_KEYS.MY_REPORTS,
            CONST.SEARCH.SEARCH_KEYS.SUBMIT,
            CONST.SEARCH.SEARCH_KEYS.APPROVE,
            CONST.SEARCH.SEARCH_KEYS.PAY,
            CONST.SEARCH.SEARCH_KEYS.REJECTED,
            CONST.SEARCH.SEARCH_KEYS.HELD,
        ],
        rowSearchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS,
    },
    {
        id: FLAT_NAV.SECTION.INVOICES,
        translationPath: 'search.tabs.invoices',
        iconName: 'InvoiceGeneric',
        searchKeys: [CONST.SEARCH.SEARCH_KEYS.INVOICES],
    },
    {
        id: FLAT_NAV.SECTION.TRAVEL,
        translationPath: 'search.tabs.travel',
        iconName: 'LuggageWithLines',
        searchKeys: [CONST.SEARCH.SEARCH_KEYS.TRIPS],
    },
    {
        id: FLAT_NAV.SECTION.SAVED,
        translationPath: SAVED_SEARCHES_TRANSLATION_PATH,
        iconName: 'Bookmark',
        searchKeys: [],
        emptyState: {route: ROUTES.SEARCH_SAVED, screenName: SCREENS.SEARCH.SAVED_EMPTY},
    },
    {
        id: FLAT_NAV.SECTION.ACCOUNTING,
        translationPath: 'search.tabs.accounting',
        iconName: 'Book',
        searchKeys: ACCOUNTING_SUBTAB_DEFINITIONS.flatMap((definition) => definition.searchKeys),
    },
];

type BuildFlatNavSectionsParams = {
    /** The Spend sections with insights omitted and travel gated by the travelApproval beta, ensuring all Spend visibility rules apply */
    typeMenuSections: SearchTypeMenuSection[];

    /** Already sorted */
    savedSearchItems: FlatNavSavedSearchItem[];

    /** Left out by consumers that do not show badges */
    todoCounts?: TodoCounts;
};

type BuildFlatNavSavedSearchItemsParams = {
    savedSearches: OnyxEntry<SaveSearch>;
    localeCompare: LocaleContextProps['localeCompare'];

    /** Resolved titles by query, used only for saved searches that were never renamed */
    titlesByQuery?: ReadonlyMap<string, string>;

    /** Icon names by query, falling back to the generic saved search icon */
    iconNamesByQuery?: ReadonlyMap<string, FlatNavSavedSearchIconName>;
};

/**
 * The definition of the section a search key belongs to, whether or not the section is visible to the user.
 */
function getFlatNavSectionDefinitionForSearchKey(searchKey: SearchKey | undefined): FlatNavSectionDefinition | undefined {
    if (!searchKey) {
        return undefined;
    }
    if (searchKeyToSavedSearchID(searchKey)) {
        return FLAT_NAV_SECTION_DEFINITIONS.find((definition) => definition.id === FLAT_NAV.SECTION.SAVED);
    }
    return FLAT_NAV_SECTION_DEFINITIONS.find((definition) => definition.rowSearchKey === searchKey || definition.searchKeys.some((key) => key === searchKey));
}

/**
 * The section a search key belongs to, whether or not the section is visible to the user.
 */
function getFlatNavSectionIDForSearchKey(searchKey: SearchKey | undefined): FlatNavSectionID | undefined {
    return getFlatNavSectionDefinitionForSearchKey(searchKey)?.id;
}

/**
 * Sums the to-dos of the searches the section lists. The bar rows stop watching approvals off Search, which leaves Needs
 * approval out of their Reports section while the user still has reports to approve, so they pass
 * `shouldCountUnlistedApprovals` to count those too. The watcher skips report actions, so for a report whose expenses
 * the approver put on hold, the row can count an approval that Search does not list.
 */
function getFlatNavSectionBadgeText(section: FlatNavSection, todoCounts: TodoCounts, shouldCountUnlistedApprovals = false): string | undefined {
    const todoSearchKeys = new Set(section.items.map((item) => item.key).filter(isTodoSearchKey));
    if (
        shouldCountUnlistedApprovals &&
        todoCounts[CONST.SEARCH.SEARCH_KEYS.APPROVE] > 0 &&
        FLAT_NAV_SECTION_DEFINITIONS.find(({id}) => id === section.id)?.searchKeys.includes(CONST.SEARCH.SEARCH_KEYS.APPROVE)
    ) {
        todoSearchKeys.add(CONST.SEARCH.SEARCH_KEYS.APPROVE);
    }
    let total = 0;
    for (const searchKey of todoSearchKeys) {
        total += todoCounts[searchKey];
    }
    return formatBadgeText(total) || undefined;
}

/** Whether the section holds a to-do search, so its row can carry a to-do badge. */
function hasFlatNavSectionTodoSearch(sectionID: FlatNavSectionID): boolean {
    return !!FLAT_NAV_SECTION_DEFINITIONS.find((definition) => definition.id === sectionID)?.searchKeys.some(isTodoSearchKey);
}

function buildCannedSearchItem(searchKey: FlatNavCannedSearchKey, menuItem: SearchTypeMenuItem, sectionID: FlatNavSectionID): FlatNavCannedSearchItem {
    return {
        type: FLAT_NAV.ITEM_TYPE.CANNED_SEARCH,
        key: searchKey,
        sectionID,
        translationPath: menuItem.translationPath,
        iconName: menuItem.icon,
        searchQuery: menuItem.searchQuery,
    };
}

/**
 * Builds the sections the user can see. Visibility is not decided here: a search is shown when the Spend menu shows
 * it, so flat nav never disagrees with it. The sections carry no badges unless `todoCounts` is given, in which case
 * `applyFlatNavTodoCounts` adds them.
 */
function buildFlatNavSections({typeMenuSections, savedSearchItems, todoCounts}: BuildFlatNavSectionsParams): FlatNavSection[] {
    const menuItemsByKey = new Map<SearchKey, SearchTypeMenuItem>();
    let hasSavedSearchesSection = false;
    for (const typeMenuSection of typeMenuSections) {
        hasSavedSearchesSection ||= typeMenuSection.translationPath === SAVED_SEARCHES_TRANSLATION_PATH;
        for (const menuItem of typeMenuSection.menuItems) {
            menuItemsByKey.set(menuItem.key, menuItem);
        }
    }

    const sections: FlatNavSection[] = [];
    for (const definition of FLAT_NAV_SECTION_DEFINITIONS) {
        let items: FlatNavItem[];
        if (definition.id === FLAT_NAV.SECTION.SAVED) {
            // The Spend menu drops the Saved section when every saved search is pending delete and the user is online.
            items = hasSavedSearchesSection ? savedSearchItems : [];
        } else {
            items = definition.searchKeys.flatMap((searchKey) => {
                const menuItem = menuItemsByKey.get(searchKey);
                return menuItem ? [buildCannedSearchItem(searchKey, menuItem, definition.id)] : [];
            });
        }

        const rowMenuItem = definition.rowSearchKey ? menuItemsByKey.get(definition.rowSearchKey) : undefined;
        const rowItem = definition.rowSearchKey && rowMenuItem ? buildCannedSearchItem(definition.rowSearchKey, rowMenuItem, definition.id) : undefined;

        if (items.length === 0 && !rowItem && !definition.emptyState) {
            continue;
        }
        const section: FlatNavSection = {
            id: definition.id,
            translationPath: definition.translationPath,
            iconName: definition.iconName,
            items,
            rowItem,
        };
        // Offline, Saved can list only saved searches pending delete. None of them can be opened, so the row opens the
        // empty state, the same page deleting the last saved search lands on.
        if (definition.emptyState && !getFlatNavSectionItemToOpen(section)) {
            section.emptyStateRoute = definition.emptyState.route;
        }
        sections.push(section);
    }
    return todoCounts ? sections.map((section) => applyFlatNavTodoCounts(section, todoCounts)) : sections;
}

/**
 * Finds where a search key sits in the visible sections. A search that belongs to a visible section but has no row,
 * such as a deleted saved search, still highlights the section. A chat or task search is listed by no section,
 * so it has no active item. The web bar then highlights no section, since any of them would point to the wrong search.
 */
function getActiveFlatNavItem(sections: FlatNavSection[], searchKey: SearchKey | undefined): ActiveFlatNavItem | undefined {
    const sectionID = getFlatNavSectionIDForSearchKey(searchKey);
    const section = sections.find((visibleSection) => visibleSection.id === sectionID);
    if (!searchKey || !section) {
        return undefined;
    }
    const isOpenedFromSection = section.rowItem?.key === searchKey || section.items.some((item) => item.key === searchKey);
    return {sectionID: section.id, itemKey: isOpenedFromSection ? searchKey : undefined};
}

/** Whether a row can open the item: a saved search pending delete cannot be opened. */
function canOpenFlatNavItem(item: FlatNavItem): boolean {
    return item.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH || !item.isDisabled;
}

/**
 * The item a section opens when its row is pressed: the one the user last had open in it, otherwise the row's own
 * search, otherwise the first item that can be opened. A remembered item that is gone or pending delete is skipped.
 * The row of the section already on screen opens its own search, which no subnav item lists, so it stays reachable.
 */
function getFlatNavSectionItemToOpen(section: FlatNavSection, lastItemKey?: SearchKey, isSectionOnScreen = false): FlatNavItem | undefined {
    if (isSectionOnScreen && section.rowItem) {
        return section.rowItem;
    }
    const lastItem = lastItemKey ? [section.rowItem, ...section.items].find((item) => item?.key === lastItemKey) : undefined;
    if (lastItem && canOpenFlatNavItem(lastItem)) {
        return lastItem;
    }
    return section.rowItem ?? section.items.find(canOpenFlatNavItem);
}

/** Whether a saved search can be opened: one waiting to be deleted is shown greyed out, but leads nowhere. */
function isSavedSearchOpenable(savedSearch: SaveSearchItem | undefined): boolean {
    return !!savedSearch && savedSearch.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

/**
 * Sorted by title, like the Spend menu. Titles and icons are optional because resolving them reads a wide slice of Onyx.
 */
function buildFlatNavSavedSearchItems({savedSearches, localeCompare, titlesByQuery, iconNamesByQuery}: BuildFlatNavSavedSearchItemsParams): FlatNavSavedSearchItem[] {
    return Object.entries(savedSearches ?? {})
        .map(([savedSearchID, item]): FlatNavSavedSearchItem => {
            return {
                type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
                key: savedSearchIDToSearchKey(savedSearchID),
                sectionID: FLAT_NAV.SECTION.SAVED,
                savedSearchID,
                name: item.name,
                title: isUnnamedSavedSearch(item) ? (titlesByQuery?.get(item.query) ?? item.name) : item.name,
                query: item.query,
                iconName: iconNamesByQuery?.get(item.query) ?? SAVED_SEARCH_FALLBACK_ICON_NAME,
                pendingAction: item.pendingAction,
                isDisabled: !isSavedSearchOpenable(item),
            };
        })
        .sort((a, b) => localeCompare(a.title, b.title));
}

/** Saved search items have no todo badge, so they pass through unchanged. */
function applyFlatNavTodoCounts(section: FlatNavSection, todoCounts: TodoCounts): FlatNavSection {
    const items = section.items.map((item): FlatNavItem => {
        if (item.type === FLAT_NAV.ITEM_TYPE.SAVED_SEARCH) {
            return item;
        }
        return {
            ...item,
            badgeText: getItemBadgeText(item.key, todoCounts) || undefined,
        };
    });
    return {
        ...section,
        items,
        badgeText: getFlatNavSectionBadgeText(section, todoCounts),
    };
}

/** Whether a press on the section row opens a search or the section's empty state. */
function canOpenFlatNavSection(section: FlatNavSection): boolean {
    return !!getFlatNavSectionItemToOpen(section) || !!section.emptyStateRoute;
}

/** The section whose empty state the screen is, if any. */
function getFlatNavSectionIDForEmptyStateScreen(screenName: string | undefined): FlatNavSectionID | undefined {
    if (!screenName) {
        return undefined;
    }
    return FLAT_NAV_SECTION_DEFINITIONS.find((definition) => definition.emptyState?.screenName === screenName)?.id;
}

/**
 * Lists the items only when they add something to what the row opens: one item is enough when the row opens a search of
 * its own, otherwise a single item would only repeat the row. The Saved section always lists its items, because each
 * saved search row has a menu to rename, share or delete it. With subtabs, Accounting lists them even when there is only
 * one, because a subtab names a page rather than repeating the row. A section with no items lists nothing, its row opens
 * its empty state.
 */
function shouldShowFlatNavSectionSubnav(section: FlatNavSection, isAccountingSubtabsEnabled = false): boolean {
    if (section.items.length === 0) {
        return false;
    }
    const minItemCount = section.rowItem ? 1 : 2;
    return section.id === FLAT_NAV.SECTION.SAVED || (isAccountingSubtabsEnabled && section.id === FLAT_NAV.SECTION.ACCOUNTING) || section.items.length >= minItemCount;
}

/** The subtab a search key belongs to, whether or not the user can see it. */
function getAccountingSubtabDefinition(searchKey: SearchKey | undefined): AccountingSubtabDefinition | undefined {
    if (!searchKey) {
        return undefined;
    }
    return ACCOUNTING_SUBTAB_DEFINITIONS.find((definition) => definition.searchKeys.some((key) => key === searchKey));
}

/** The Accounting subtabs the user can see. A subtab is left out when none of its searches is visible. */
function buildAccountingSubtabs(accountingSection: FlatNavSection | undefined): AccountingSubtab[] {
    if (!accountingSection) {
        return [];
    }
    return ACCOUNTING_SUBTAB_DEFINITIONS.flatMap((definition) => {
        const items = definition.searchKeys.flatMap((searchKey) => {
            const item = accountingSection.items.find((sectionItem) => sectionItem.key === searchKey);
            return item?.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH ? [item] : [];
        });
        return items.length > 0 ? [{definition, items}] : [];
    });
}

function getActiveAccountingSubtab(subtabs: AccountingSubtab[], searchKey: SearchKey | undefined): AccountingSubtab | undefined {
    if (!searchKey) {
        return undefined;
    }
    return subtabs.find((subtab) => subtab.items.some((item) => item.key === searchKey));
}

/**
 * One subnav row per subtab. Each row opens the first search of its subtab, so it takes that search's key, which also
 * gives it that search's todo badge.
 */
function getAccountingSubtabSubnavItems(subtabs: AccountingSubtab[]): FlatNavCannedSearchItem[] {
    return subtabs.flatMap(({definition, items}) => {
        const firstItem = items.at(0);
        return firstItem ? [{...firstItem, translationPath: definition.translationPath}] : [];
    });
}

type FlatNavSubnavContent = {
    section: FlatNavSection;
    activeItemKey: SearchKey | undefined;
};

/** With subtabs, the Accounting subnav lists its subtabs instead of its searches, and the subtab of the current search is the active row. */
function getFlatNavSubnavContent(section: FlatNavSection, activeItemKey: SearchKey | undefined, isAccountingSubtabsEnabled: boolean): FlatNavSubnavContent {
    if (!isAccountingSubtabsEnabled || section.id !== FLAT_NAV.SECTION.ACCOUNTING) {
        return {section, activeItemKey};
    }
    const subtabs = buildAccountingSubtabs(section);
    return {
        section: {...section, items: getAccountingSubtabSubnavItems(subtabs)},
        activeItemKey: getActiveAccountingSubtab(subtabs, activeItemKey)?.items.at(0)?.key,
    };
}

/**
 * Online, a saved search pending delete hides its row, so it is left out here for the marker to count only visible rows.
 */
function getFlatNavSubnavItems(items: FlatNavItem[], isOffline: boolean): FlatNavItem[] {
    return items.filter((item) => item.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH || isOffline || !item.isDisabled);
}

type FlatNavNarrowTabs = {
    sectionID: FlatNavSectionID;

    /** In tab order */
    items: FlatNavItem[];
};

type GetFlatNavNarrowTabsParams = {
    sections: FlatNavSection[];
    searchKey: SearchKey | undefined;
    isOffline: boolean;

    /** Set on an Accounting subtab page, which lists the searches of that subtab instead of the whole section */
    accountingSubtabDefinition?: AccountingSubtabDefinition;
};

/**
 * The tabs of the narrow Search page: the searches of the section the current search belongs to. The search the section
 * row opens comes first, because narrow layouts have no row to open it from. Undefined when the current search is none of
 * the tabs, e.g. a link to a search the user cannot see or a chat search. The page then keeps every search as a tab, since
 * a section's tabs would have none selected.
 */
function getFlatNavNarrowTabs({sections, searchKey, isOffline, accountingSubtabDefinition}: GetFlatNavNarrowTabsParams): FlatNavNarrowTabs | undefined {
    const sectionID = getFlatNavSectionIDForSearchKey(searchKey);
    const section = sections.find((visibleSection) => visibleSection.id === sectionID);
    if (!section) {
        return undefined;
    }
    let items = getFlatNavSubnavItems(section.rowItem ? [section.rowItem, ...section.items] : section.items, isOffline);
    if (accountingSubtabDefinition && section.id === FLAT_NAV.SECTION.ACCOUNTING) {
        const subtabSearchKeys = new Set<SearchKey>(accountingSubtabDefinition.searchKeys);
        items = items.filter((item) => subtabSearchKeys.has(item.key));
    }
    return items.some((item) => item.key === searchKey) ? {sectionID: section.id, items} : undefined;
}

/**
 * Where the marker of the active row starts, counted from the top of the subnav. Undefined when no row is active.
 * Rows have fixed heights, so this is a sum rather than a measurement.
 */
function getFlatNavSubnavMarkerTop(items: ReadonlyArray<{key: string}>, activeItemKey: string | undefined, rowHeights: FlatNavSubnavRowHeights): number | undefined {
    const activeIndex = activeItemKey ? items.findIndex((item) => item.key === activeItemKey) : -1;
    if (activeIndex === -1) {
        return undefined;
    }
    return activeIndex * rowHeights.item + (rowHeights.item - rowHeights.marker) / 2;
}

/** Normalizes a query, so the same search written two ways compares equal. */
function getNormalizedQuery(query: string | null | undefined): string | undefined {
    const queryJSON = query ? buildSearchQueryJSON(query) : undefined;
    return queryJSON ? buildSearchQueryString(queryJSON) : undefined;
}

/**
 * Whether opening the section route would only reveal the preloaded Search screen. Only the query is compared: it is what
 * the screen loads its data from. searchKey and name come from different builders for the preload and the rows, and a
 * difference in them only updates labels on a screen that already holds the same results. The preloaded query is the one
 * the preload was built with, not the stored last search, which can change while the preloaded screen stays as it was.
 */
function doesRouteOpenPreloadedSearch(sectionRoute: string | undefined, preloadedQuery: string | undefined): boolean {
    if (!sectionRoute || !preloadedQuery) {
        return false;
    }
    const sectionQuery = getNormalizedQuery(new URLSearchParams(sectionRoute.split('?').at(1)).get('q'));
    return !!sectionQuery && sectionQuery === getNormalizedQuery(preloadedQuery);
}

export {
    ACCOUNTING_SUBTAB_DEFINITIONS,
    applyFlatNavTodoCounts,
    buildAccountingSubtabs,
    buildFlatNavSavedSearchItems,
    buildFlatNavSections,
    canOpenFlatNavSection,
    doesRouteOpenPreloadedSearch,
    FLAT_NAV_SECTION_DEFINITIONS,
    getAccountingSubtabDefinition,
    getActiveAccountingSubtab,
    getActiveFlatNavItem,
    getFlatNavSectionBadgeText,
    getFlatNavNarrowTabs,
    getFlatNavSectionDefinitionForSearchKey,
    getFlatNavSectionIDForEmptyStateScreen,
    getFlatNavSectionItemToOpen,
    getFlatNavSectionIDForSearchKey,
    getFlatNavSubnavContent,
    getFlatNavSubnavItems,
    getFlatNavSubnavMarkerTop,
    hasFlatNavSectionTodoSearch,
    isSavedSearchOpenable,
    shouldShowFlatNavSectionSubnav,
};
export type {BuildFlatNavSectionsParams, FlatNavNarrowTabs};
