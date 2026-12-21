import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type * as SearchContext from '@components/Search/SearchContext';
import SearchPageHeaderNarrow from '@components/Search/SearchPageHeader/SearchPageHeaderNarrow';
import type {SearchQueryContextValue} from '@components/Search/types';

import useNetwork from '@hooks/useNetwork';
import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';

import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchUIUtils';
import type {SearchTypeMenuSection} from '@libs/SearchUIUtils';

import StaticSearchTypeMenu from '@pages/Search/SearchPageNarrow/StaticSearchTypeMenu';
import SearchTypeMenuNarrow from '@pages/Search/SearchTypeMenuNarrow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const {SEARCH_KEYS} = CONST.SEARCH;

jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useTodoCounts', () => ({
    __esModule: true,
    default: jest.fn(() => ({counts: {}})),
}));
jest.mock('@hooks/useSearchTypeMenuSections', () => ({
    __esModule: true,
    default: jest.fn(),
    useSearchTypeMenuSectionsForNavigation: jest.fn(),
}));
const mockNavigationDispatch = jest.fn();
jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');
    return {
        ...actualNavigation,
        useNavigation: jest.fn(() => ({dispatch: mockNavigationDispatch})),
        useIsFocused: jest.fn(() => true),
    };
});
jest.mock('@components/Search/SearchContext', () => {
    const actualSearchContext: typeof SearchContext = jest.requireActual('@components/Search/SearchContext');
    return {
        __esModule: true,
        ...actualSearchContext,
        useSearchQueryContext: jest.fn(),
    };
});
jest.mock('@components/Navigation/TopBar', () => {
    // The factory is hoisted above the imports, so it loads what it renders itself.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
    const {Text: MockText} = require('react-native');
    const renderChildren = ({children}: {children?: React.ReactNode}) => children;
    return {
        __esModule: true,
        default: {
            Root: renderChildren,
            Breadcrumb: renderChildren,
            Title: ({children}: {children?: string}) => <MockText>{`title:${children}`}</MockText>,
            Actions: () => null,
        },
    };
});
jest.mock(
    '@components/CollapsibleHeaderOnKeyboard/GroupMember',
    () =>
        ({children}: {children?: React.ReactNode}) =>
            children,
);
jest.mock('@pages/Search/SearchSelectedNarrow', () => () => null);

const suggestedSearches = getSuggestedSearches();
const SAVED_SEARCH_ID = '101';
const PENDING_DELETE_SAVED_SEARCH_ID = '102';
const SAVED_SEARCH_NAME = 'Lunches';
const PENDING_DELETE_SAVED_SEARCH_NAME = 'Old trips';

const defaultSearchContext: SearchQueryContextValue = {
    currentSearchHash: -1,
    currentSimilarSearchHash: -1,
    currentSearchKey: undefined,
    currentSearchQueryJSON: undefined,
    currentDefaultSearchQueryJSON: undefined,
    currentDefaultSearchQueryFilterKeys: new Set(),
    suggestedSearches,
    shouldResetSearchQuery: false,
};

/** Mirrors the Spend menu: the searches the user can see, in the order it lists them, followed by the saved searches. */
function mockVisibleSearches(keys: SearchKey[], hasSavedSearchesSection = true) {
    const sections: SearchTypeMenuSection[] = [{translationPath: 'search.tabs.expenseReports', menuItems: keys.map((key) => suggestedSearches[key])}];
    if (hasSavedSearchesSection) {
        sections.push({translationPath: 'search.savedSearchesMenuItemTitle', menuItems: []});
    }
    jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue(sections);
}

function mockCurrentSearch(searchKey: SearchKey | undefined) {
    jest.mocked(useSearchQueryContext).mockReturnValue({...defaultSearchContext, currentSearchKey: searchKey});
}

async function enableFlatNav() {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.FLAT_NAV]);
    });
}

async function addSavedSearches() {
    await act(async () => {
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {
            [SAVED_SEARCH_ID]: {name: SAVED_SEARCH_NAME, query: 'type:expense merchant:lunch'},
            [PENDING_DELETE_SAVED_SEARCH_ID]: {name: PENDING_DELETE_SAVED_SEARCH_NAME, query: 'type:trip', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        });
    });
}

function getQueryJSON(searchKey: SearchKey) {
    const queryJSON = buildSearchQueryJSON(suggestedSearches[searchKey].searchQuery);
    if (!queryJSON) {
        throw new Error(`Expected the ${searchKey} query to parse`);
    }
    return queryJSON;
}

async function renderWithProviders(element: React.ReactElement) {
    render(
        <OnyxListItemProvider>
            <LocaleContextProvider>{element}</LocaleContextProvider>
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

function getTabNames() {
    return screen.getAllByRole(CONST.ROLE.TAB).map((tab) => {
        const accessibilityLabel: unknown = tab.props.accessibilityLabel;
        return typeof accessibilityLabel === 'string' ? accessibilityLabel : undefined;
    });
}

const label = (key: SearchKey) => translateLocal(suggestedSearches[key].translationPath);
const VISIBLE_SEARCHES = [SEARCH_KEYS.EXPENSES, SEARCH_KEYS.MY_EXPENSES, SEARCH_KEYS.REPORTS, SEARCH_KEYS.MY_REPORTS, SEARCH_KEYS.SUBMIT, SEARCH_KEYS.INVOICES, SEARCH_KEYS.STATEMENTS];

describe('Narrow Search section tabs with flat nav', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        jest.clearAllMocks();
    });

    describe('interactive tab row', () => {
        it('should keep every search as a tab without the beta', async () => {
            // Given a user without flatNav on Expenses who has a saved search
            mockVisibleSearches(VISIBLE_SEARCHES);
            mockCurrentSearch(SEARCH_KEYS.EXPENSES);
            await addSavedSearches();

            // When the tab row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then nothing is scoped: every search and the saved search are tabs under their Spend labels
            expect(getTabNames()).toEqual([...VISIBLE_SEARCHES.map(label), SAVED_SEARCH_NAME]);
        });

        it('should list only the Expenses searches on an Expenses page', async () => {
            // Given a flatNav user on "My expenses" who also sees reports, invoices, accounting and a saved search
            await enableFlatNav();
            mockVisibleSearches(VISIBLE_SEARCHES);
            mockCurrentSearch(SEARCH_KEYS.MY_EXPENSES);
            await addSavedSearches();

            // When the tab row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then only the Expenses section is listed, with all expenses first
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.EXPENSES), label(SEARCH_KEYS.MY_EXPENSES)]);
            expect(screen.getByRole(CONST.ROLE.TAB, {name: label(SEARCH_KEYS.MY_EXPENSES), selected: true})).toBeOnTheScreen();
        });

        it('should open another search of the section on the mounted Search page', async () => {
            // Given a flatNav user on "My expenses"
            await enableFlatNav();
            mockVisibleSearches(VISIBLE_SEARCHES);
            mockCurrentSearch(SEARCH_KEYS.MY_EXPENSES);
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // When the "Expenses" tab is pressed
            fireEvent.press(screen.getByRole(CONST.ROLE.TAB, {name: label(SEARCH_KEYS.EXPENSES)}));

            // Then the scoped tab still opens its search, which shows its query map entry survived the scoping
            await waitFor(() =>
                expect(mockNavigationDispatch).toHaveBeenCalledWith(
                    expect.objectContaining({type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: expect.objectContaining({searchKey: SEARCH_KEYS.EXPENSES})}}),
                ),
            );
        });

        it('should list all reports first on a Reports page', async () => {
            // Given a flatNav user on Submit
            await enableFlatNav();
            mockVisibleSearches(VISIBLE_SEARCHES);
            mockCurrentSearch(SEARCH_KEYS.SUBMIT);

            // When the tab row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then the search the Reports tab of the bar opens leads the Reports searches, so it has a tab to select
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.REPORTS), label(SEARCH_KEYS.MY_REPORTS), label(SEARCH_KEYS.SUBMIT)]);
        });

        it('should keep one tab for a section with a single search', async () => {
            // Given a flatNav user on Invoices, the only search of its section
            await enableFlatNav();
            mockVisibleSearches(VISIBLE_SEARCHES);
            mockCurrentSearch(SEARCH_KEYS.INVOICES);

            // When the tab row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then the row stays with its one tab, since the header height the list is offset by includes the row
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.INVOICES)]);
        });

        it('should list only the saved searches on a saved search page and hide one pending delete while online', async () => {
            // Given a flatNav user on a saved search while another one is pending delete
            await enableFlatNav();
            mockVisibleSearches(VISIBLE_SEARCHES);
            mockCurrentSearch(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
            await addSavedSearches();

            // When the tab row renders online
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then only the saved search that still exists is a tab
            expect(getTabNames()).toEqual([SAVED_SEARCH_NAME]);
        });

        it('should keep a saved search pending delete as a tab while offline', async () => {
            // Given an offline flatNav user on a saved search while another one is pending delete
            jest.mocked(useNetwork).mockReturnValue({isOffline: true});
            await enableFlatNav();
            mockVisibleSearches(VISIBLE_SEARCHES);
            mockCurrentSearch(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
            await addSavedSearches();

            // When the tab row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then the deleted one stays listed until the delete syncs, like in the Spend menu
            expect(getTabNames()).toEqual([SAVED_SEARCH_NAME, PENDING_DELETE_SAVED_SEARCH_NAME]);
        });

        it('should keep every search as a tab for a search the user cannot see', async () => {
            // Given a link that opened Needs approval for a flatNav user with nothing to approve
            await enableFlatNav();
            mockVisibleSearches(VISIBLE_SEARCHES);
            mockCurrentSearch(SEARCH_KEYS.APPROVE);
            await addSavedSearches();

            // When the tab row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then the full row stays, since none of the Reports tabs could be selected
            expect(getTabNames()).toEqual([...VISIBLE_SEARCHES.map(label), SAVED_SEARCH_NAME]);
        });

        it('should keep every search as a tab for a saved search link when the user has no saved searches', async () => {
            // Given a flatNav user without saved searches whose page holds a saved search key
            await enableFlatNav();
            mockVisibleSearches(VISIBLE_SEARCHES, false);
            mockCurrentSearch(savedSearchIDToSearchKey(SAVED_SEARCH_ID));

            // When the tab row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then the row is not left empty by scoping it to a Saved section that does not exist
            expect(getTabNames()).toEqual(VISIBLE_SEARCHES.map(label));
        });
    });

    describe('static tab row', () => {
        it('should keep the Spend placeholders without the beta', async () => {
            // Given a user without flatNav on Expenses
            mockCurrentSearch(SEARCH_KEYS.EXPENSES);

            // When the static row renders
            await renderWithProviders(<StaticSearchTypeMenu queryJSON={getQueryJSON(SEARCH_KEYS.EXPENSES)} />);

            // Then it lists the searches every user has, as before
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.REPORTS), label(SEARCH_KEYS.EXPENSES)]);
        });

        it('should show only the Expenses searches it knows the user has on an Expenses page', async () => {
            // Given a flatNav user on Expenses before the interactive row has read the policies
            await enableFlatNav();
            mockCurrentSearch(SEARCH_KEYS.EXPENSES);

            // When the static row renders
            await renderWithProviders(<StaticSearchTypeMenu queryJSON={getQueryJSON(SEARCH_KEYS.EXPENSES)} />);

            // Then it shows "Expenses" alone, labelled like the interactive row that replaces it, and no Reports placeholder
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.EXPENSES)]);
            expect(screen.getByRole(CONST.ROLE.TAB, {name: label(SEARCH_KEYS.EXPENSES), selected: true})).toBeOnTheScreen();
        });

        it('should show the Reports searches every user has and the open one on a Reports page', async () => {
            // Given a flatNav user on Needs approval, which the static row only knows about because it is open
            await enableFlatNav();
            mockCurrentSearch(SEARCH_KEYS.APPROVE);

            // When the static row renders
            await renderWithProviders(<StaticSearchTypeMenu queryJSON={getQueryJSON(SEARCH_KEYS.APPROVE)} />);

            // Then all reports and My reports come first, in the order the interactive row lists them, and the open search is selected
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.REPORTS), label(SEARCH_KEYS.MY_REPORTS), label(SEARCH_KEYS.APPROVE)]);
            expect(screen.getByRole(CONST.ROLE.TAB, {name: label(SEARCH_KEYS.APPROVE), selected: true})).toBeOnTheScreen();
        });

        it('should show only the open saved search on a saved search page', async () => {
            // Given a flatNav user on a saved search
            await enableFlatNav();
            mockCurrentSearch(savedSearchIDToSearchKey(SAVED_SEARCH_ID));
            await addSavedSearches();

            // When the static row renders
            await renderWithProviders(<StaticSearchTypeMenu queryJSON={getQueryJSON(SEARCH_KEYS.EXPENSES)} />);

            // Then the Spend placeholders are gone and the saved search is the only tab
            expect(getTabNames()).toEqual([SAVED_SEARCH_NAME]);
        });

        it('should keep the Spend placeholders for a search without a section', async () => {
            // Given a flatNav user on a chat search, which has no search key
            await enableFlatNav();
            mockCurrentSearch(undefined);

            // When the static row renders
            await renderWithProviders(<StaticSearchTypeMenu queryJSON={getQueryJSON(SEARCH_KEYS.EXPENSES)} />);

            // Then it falls back to the full placeholder row, like the interactive row does
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.REPORTS), label(SEARCH_KEYS.EXPENSES)]);
        });
    });

    describe('header', () => {
        const renderHeader = (searchKey: SearchKey | undefined) => {
            mockCurrentSearch(searchKey);
            return renderWithProviders(
                <SearchPageHeaderNarrow
                    queryJSON={getQueryJSON(SEARCH_KEYS.EXPENSES)}
                    shouldShowLoadingBar={false}
                    isMobileSelectionModeEnabled={false}
                />,
            );
        };

        it('should stay "Spend" without the beta', async () => {
            // Given a user without flatNav on Submit
            // When the narrow header renders
            await renderHeader(SEARCH_KEYS.SUBMIT);

            // Then the title is the static Spend title
            expect(screen.getByText(`title:${translateLocal('common.spend')}`)).toBeOnTheScreen();
        });

        it.each([
            ['Expenses', SEARCH_KEYS.MY_EXPENSES, 'search.tabs.expenses'],
            ['Reports', SEARCH_KEYS.SUBMIT, 'common.reports'],
            ['Accounting', SEARCH_KEYS.STATEMENTS, 'search.tabs.accounting'],
            ['Saved', savedSearchIDToSearchKey(SAVED_SEARCH_ID), 'search.savedSearchesMenuItemTitle'],
        ] as const)('should name the %s section with the beta', async (_, searchKey, translationPath) => {
            // Given a flatNav user on a search of the section
            await enableFlatNav();

            // When the narrow header renders
            await renderHeader(searchKey);

            // Then the title names the section, since the tabs under it only list that section
            expect(screen.getByText(`title:${translateLocal(translationPath)}`)).toBeOnTheScreen();
        });

        it('should stay "Spend" for a search without a section', async () => {
            // Given a flatNav user on a chat search, which has no search key
            await enableFlatNav();

            // When the narrow header renders
            await renderHeader(undefined);

            // Then no section can name the page, so the title stays Spend
            expect(screen.getByText(`title:${translateLocal('common.spend')}`)).toBeOnTheScreen();
        });
    });
});
