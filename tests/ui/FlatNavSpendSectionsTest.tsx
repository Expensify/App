import {cleanup, fireEvent, render, screen, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import FlatNavSpendSections from '@components/Navigation/FlatNavigationBar/FlatNavSpendSections';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import useDeferredTodoCounts from '@hooks/useDeferredTodoCounts';
import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';
import useTodoCounts from '@hooks/useTodoCounts';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {FlatNavSavedSearchItem} from '@libs/Navigation/FlatNav/types';
import useFlatNavSavedSearchItems from '@libs/Navigation/FlatNav/useFlatNavSavedSearchItems';
import {clearIdlePreloadedSearchTabRoute, getIsSearchTabHovered, setIdlePreloadedSearchTabRoute, setIsSearchTabHovered} from '@libs/Navigation/helpers/searchTabPreloadStore';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {navigateToFlatNavItem, navigateToFlatNavRoute} from '@libs/SearchNavigationUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';
import type {SearchTypeMenuSection} from '@libs/SearchUIUtils';
import {startNavigateToReportsTabSpans} from '@libs/telemetry/startTabNavigationSpans';

import colors from '@styles/theme/colors';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {TupleToUnion} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const {SEARCH_KEYS} = CONST.SEARCH;
const suggestedSearches = getSuggestedSearches(1);

let mockCurrentSearchKey: SearchKey | undefined;
let mockShouldUseAccountingSubtabs = false;

jest.mock('@components/Search/SearchContext', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/Search/SearchContext'),
    useSearchQueryContext: () => ({currentSearchKey: mockCurrentSearchKey}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
}));
jest.mock('@hooks/useSearchTypeMenuSections', () => ({
    __esModule: true,
    default: jest.fn(),
    useSearchTypeMenuSectionsForNavigation: jest.fn(),
}));
jest.mock('@libs/Navigation/FlatNav/useShouldUseAccountingSubtabs', () => () => mockShouldUseAccountingSubtabs);
jest.mock('@hooks/useTodoCounts', () => jest.fn());
jest.mock('@hooks/useDeferredTodoCounts', () => jest.fn());
jest.mock('@libs/Navigation/FlatNav/useFlatNavSavedSearchItems', () => jest.fn());
jest.mock('@libs/SearchNavigationUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/SearchNavigationUtils'),
    navigateToFlatNavItem: jest.fn(),
    navigateToFlatNavRoute: jest.fn(),
}));
jest.mock('@libs/interceptAnonymousUser', () => jest.fn((callback: () => void) => callback()));
jest.mock('@libs/telemetry/startTabNavigationSpans', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/telemetry/startTabNavigationSpans'),
    startNavigateToReportsTabSpans: jest.fn(),
}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useDeleteSavedSearch', () => () => ({
    showDeleteModal: jest.fn(),
}));
jest.mock('@hooks/useShareSavedSearch', () => () => ({
    copiedID: null,
    handleShare: jest.fn(),
}));
jest.mock('@pages/Search/SavedSearchItemThreeDotMenu', () => {
    // The factory is hoisted above the imports, so it loads what it renders itself.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
    const {Text: MockText} = require('react-native');
    return ({menuItems}: {menuItems: PopoverMenuItem[]}) => menuItems.map((menuItem) => <MockText key={menuItem.text}>{`menu:${menuItem.text}`}</MockText>);
});

const SAVED_ITEM: FlatNavSavedSearchItem = {
    type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
    key: savedSearchIDToSearchKey('1'),
    sectionID: FLAT_NAV.SECTION.SAVED,
    savedSearchID: '1',
    name: 'Coffee',
    title: 'Coffee',
    query: 'type:expense',
    iconName: 'Bookmark',
    isDisabled: false,
};

const ALL_KEYS = [
    SEARCH_KEYS.EXPENSES,
    SEARCH_KEYS.REPORTS,
    SEARCH_KEYS.MY_REPORTS,
    SEARCH_KEYS.SUBMIT,
    SEARCH_KEYS.APPROVE,
    SEARCH_KEYS.PAY,
    SEARCH_KEYS.EXPORT,
    SEARCH_KEYS.STATEMENTS,
    SEARCH_KEYS.TRIPS,
] as const;

type TestSearchKey = TupleToUnion<typeof ALL_KEYS>;

const TYPE_MENU_SECTIONS: SearchTypeMenuSection[] = [
    {
        translationPath: 'search.tabs.expenseReports',
        menuItems: ALL_KEYS.map((key) => suggestedSearches[key]),
    },
    {translationPath: 'search.savedSearchesMenuItemTitle', menuItems: []},
];

type BarProps = {
    isSearchSelected?: boolean;
    isVisuallyCollapsed?: boolean;
};

function Sections({isSearchSelected = true, isVisuallyCollapsed = false}: BarProps) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
            <FlatNavSpendSections
                isSearchSelected={isSearchSelected}
                isVisuallyCollapsed={isVisuallyCollapsed}
            />
        </ComposeProviders>
    );
}

async function renderSections(props: BarProps = {}) {
    const result = render(<Sections {...props} />);
    await waitForBatchedUpdatesWithAct();
    return result;
}

function getAccessibilityLabel(props: unknown): string | undefined {
    if (typeof props === 'object' && props !== null && 'accessibilityLabel' in props && typeof props.accessibilityLabel === 'string') {
        return props.accessibilityLabel;
    }
    return undefined;
}

function getRowLabels() {
    return screen.getAllByRole(CONST.ROLE.TAB).map((row) => getAccessibilityLabel(row.props));
}

function getRow(name: string) {
    return screen.getByRole(CONST.ROLE.TAB, {name});
}

function querySubnav() {
    return screen.queryByTestId('FlatNavSubnav', {includeHiddenElements: true});
}

function getOpenedSection() {
    const [item] = jest.mocked(navigateToFlatNavItem).mock.calls.at(0) ?? [];
    return item ? {id: item.sectionID} : undefined;
}

function getItemLabel(key: TestSearchKey) {
    return translateLocal(suggestedSearches[key].translationPath);
}

const EXPENSES = () => translateLocal('search.tabs.expenses');
const REPORTS = () => translateLocal('common.reports');
const MY_REPORTS = () => translateLocal('search.tabs.myReports');
const ACCOUNTING = () => translateLocal('search.tabs.accounting');
const TRAVEL = () => translateLocal('search.tabs.travel');
const SAVED = () => translateLocal('search.savedSearchesMenuItemTitle');

describe('FlatNavSpendSections', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockCurrentSearchKey = undefined;
        mockShouldUseAccountingSubtabs = false;
        setIsSearchTabHovered(false);
        setIdlePreloadedSearchTabRoute('search-1', suggestedSearches[SEARCH_KEYS.EXPENSES].searchQuery);
        jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue(TYPE_MENU_SECTIONS);
        jest.mocked(useTodoCounts).mockReturnValue({
            counts: {
                [SEARCH_KEYS.SUBMIT]: 0,
                [SEARCH_KEYS.APPROVE]: 2,
                [SEARCH_KEYS.PAY]: 0,
                [SEARCH_KEYS.EXPORT]: 0,
                [SEARCH_KEYS.BILLS_APPROVE]: 0,
                [SEARCH_KEYS.BILLS_PAY]: 0,
            },
            reportIDs: {
                [SEARCH_KEYS.SUBMIT]: [],
                [SEARCH_KEYS.APPROVE]: [],
                [SEARCH_KEYS.PAY]: [],
                [SEARCH_KEYS.EXPORT]: [],
                [SEARCH_KEYS.BILLS_APPROVE]: [],
                [SEARCH_KEYS.BILLS_PAY]: [],
            },
        });
        jest.mocked(useDeferredTodoCounts).mockReturnValue(undefined);
        jest.mocked(useFlatNavSavedSearchItems).mockReturnValue([SAVED_ITEM]);
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, null);
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {
            [SAVED_ITEM.savedSearchID]: {
                name: SAVED_ITEM.name,
                query: SAVED_ITEM.query,
            },
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        cleanup();
        clearIdlePreloadedSearchTabRoute();
        await Onyx.clear();
    });

    describe('Accounting subtabs', () => {
        const MONTH_END_CLOSE = () => translateLocal('search.tabs.monthEndClose');

        beforeEach(() => {
            mockShouldUseAccountingSubtabs = true;
        });

        it('should list Month end close instead of the accounting searches and select it for any of them', async () => {
            // Given the subtabs beta and the user on Card statements, which is not the first accounting search
            mockCurrentSearchKey = SEARCH_KEYS.STATEMENTS;

            // When the rows render on the Search page
            await renderSections();

            // Then Accounting lists its one subtab, selected, and not the searches inside it
            expect(getRow(ACCOUNTING())).toBeSelected();
            expect(getRow(MONTH_END_CLOSE())).toBeSelected();
            expect(screen.queryByRole(CONST.ROLE.TAB, {name: getItemLabel(SEARCH_KEYS.STATEMENTS)})).toBeNull();
        });

        it('should open the first tab of Month end close from its row', async () => {
            // Given the user on Card statements
            mockCurrentSearchKey = SEARCH_KEYS.STATEMENTS;
            await renderSections();

            // When the Month end close row is pressed
            fireEvent.press(getRow(MONTH_END_CLOSE()));

            // Then Awaiting export opens, since the page always opens on its first tab
            expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
            expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: SEARCH_KEYS.EXPORT});
        });
    });

    describe('rows', () => {
        it('should list the sections in the order of the bar', async () => {
            // Given a user who sees every section
            // When the rows render
            await renderSections({isSearchSelected: false});

            // Then each section has its own row, with Accounting last so it sits directly above Insights
            expect(getRowLabels()).toEqual([EXPENSES(), REPORTS(), TRAVEL(), SAVED(), ACCOUNTING()]);
        });

        it('should select Travel while a trips search is open', async () => {
            // Given the current search is trips, the only search of the Travel section
            mockCurrentSearchKey = SEARCH_KEYS.TRIPS;

            // When the rows render on the Search page
            await renderSections();

            // Then Travel is selected instead of Expenses, and no subnav opens for its single search
            expect(getRow(TRAVEL())).toBeSelected();
            expect(getRow(EXPENSES())).not.toBeSelected();
            expect(querySubnav()).toBeNull();
        });

        it('should select no section while a search no section lists is open', async () => {
            // Given the current search has no search key, such as a search whose Type filter was changed to Chat
            mockCurrentSearchKey = undefined;

            // When the rows render on the Search page
            await renderSections();

            // Then no row is selected, since Expenses would claim a search that lists no expenses, and no subnav opens
            expect(screen.queryAllByRole(CONST.ROLE.TAB, {selected: true})).toHaveLength(0);
            expect(querySubnav()).toBeNull();
        });

        it('should open Expenses from its row while a search no section lists is open', async () => {
            // Given the current search is listed by no section, so no row is selected
            mockCurrentSearchKey = undefined;
            await renderSections();

            // When the Expenses row is pressed
            fireEvent.press(getRow(EXPENSES()));

            // Then Expenses opens, since the user is not on it yet
            expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
            expect(getOpenedSection()).toMatchObject({id: FLAT_NAV.SECTION.EXPENSES});
        });

        it('should move the selection and the subnav as the URL moves between sections', async () => {
            // Given the current search is Needs approval
            mockCurrentSearchKey = SEARCH_KEYS.APPROVE;
            const {rerender} = await renderSections();

            // When a deep link or the back button moves to Awaiting export
            mockCurrentSearchKey = SEARCH_KEYS.EXPORT;
            rerender(<Sections />);

            // Then only Accounting is listed, since the bar keeps no selection of its own
            expect(getRow(ACCOUNTING())).toBeSelected();
            expect(getRow(REPORTS())).not.toBeSelected();
            expect(getRow(getItemLabel(SEARCH_KEYS.EXPORT))).toBeSelected();
            expect(getRow(getItemLabel(SEARCH_KEYS.STATEMENTS))).toBeOnTheScreen();
            expect(
                screen.queryByRole(CONST.ROLE.TAB, {
                    name: getItemLabel(SEARCH_KEYS.APPROVE),
                }),
            ).toBeNull();
        });

        it('should select only the Reports row while all reports are open', async () => {
            // Given the current search is all reports, which the Reports row opens and no item lists
            mockCurrentSearchKey = SEARCH_KEYS.REPORTS;

            // When the rows render on the Search page
            await renderSections();

            // Then Reports is the only selected row, and its subnav offers My reports without selecting it
            expect(screen.getAllByRole(CONST.ROLE.TAB, {selected: true}).map((row) => getAccessibilityLabel(row.props))).toEqual([REPORTS()]);
            expect(getRow(MY_REPORTS())).not.toBeSelected();
        });

        it('should select My reports under Reports while the reports of the user are open', async () => {
            // Given the current search is My reports, the first item of Reports
            mockCurrentSearchKey = SEARCH_KEYS.MY_REPORTS;
            await renderSections();

            // When the Reports row is pressed
            fireEvent.press(getRow(REPORTS()));

            // Then both rows were selected, and the press opens all reports, since the Reports row leads there
            expect(getRow(REPORTS())).toBeSelected();
            expect(getRow(MY_REPORTS())).toBeSelected();
            expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
            expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: SEARCH_KEYS.REPORTS, sectionID: FLAT_NAV.SECTION.REPORTS});
        });

        it('should list only My expenses under Expenses and mark it while it is open', async () => {
            // Given a user who has My expenses, with that search open
            jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue([
                {
                    translationPath: 'search.tabs.expenseReports',
                    menuItems: [suggestedSearches[SEARCH_KEYS.EXPENSES], suggestedSearches[SEARCH_KEYS.MY_EXPENSES], suggestedSearches[SEARCH_KEYS.REPORTS]],
                },
            ]);
            mockCurrentSearchKey = SEARCH_KEYS.MY_EXPENSES;

            // When the bar renders
            await renderSections();

            // Then Expenses is the selected section, its subnav lists only My expenses, selected, and no All expenses item
            expect(getRow(EXPENSES())).toBeSelected();
            expect(getRow(translateLocal('search.tabs.myExpenses'))).toBeSelected();
            expect(screen.getAllByRole(CONST.ROLE.TAB, {selected: true}).map((row) => getAccessibilityLabel(row.props))).toEqual([EXPENSES(), translateLocal('search.tabs.myExpenses')]);
        });

        it('should select only the Expenses row while all expenses are open', async () => {
            // Given a user who has My expenses, on all expenses, which the Expenses row opens and no item lists
            jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue([
                {
                    translationPath: 'search.tabs.expenseReports',
                    menuItems: [suggestedSearches[SEARCH_KEYS.EXPENSES], suggestedSearches[SEARCH_KEYS.MY_EXPENSES], suggestedSearches[SEARCH_KEYS.REPORTS]],
                },
            ]);
            mockCurrentSearchKey = SEARCH_KEYS.EXPENSES;

            // When the bar renders
            await renderSections();

            // Then Expenses is the only selected row, and its subnav offers My expenses without selecting it
            expect(screen.getAllByRole(CONST.ROLE.TAB, {selected: true}).map((row) => getAccessibilityLabel(row.props))).toEqual([EXPENSES()]);
            expect(getRow(translateLocal('search.tabs.myExpenses'))).not.toBeSelected();
        });

        it('should list no subnav under Expenses for a user without My expenses', async () => {
            // Given a user without My expenses, on all expenses
            jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue([
                {translationPath: 'search.tabs.expenseReports', menuItems: [suggestedSearches[SEARCH_KEYS.EXPENSES], suggestedSearches[SEARCH_KEYS.REPORTS]]},
            ]);
            mockCurrentSearchKey = SEARCH_KEYS.EXPENSES;

            // When the bar renders
            await renderSections();

            // Then Expenses lists no search, since its row already opens all expenses
            expect(getRow(EXPENSES())).toBeSelected();
            expect(querySubnav()).toBeNull();
        });

        it('should select Saved and its search for a saved search', async () => {
            // Given the current search is a saved search
            mockCurrentSearchKey = SAVED_ITEM.key;

            // When the rows render on the Search page
            await renderSections();

            // Then the Saved row and the saved search are selected
            expect(getRow(SAVED())).toBeSelected();
            expect(getRow(SAVED_ITEM.title)).toBeSelected();
        });

        it('should select only the Saved row for a saved search that no longer exists', async () => {
            // Given the current search is a saved search that was deleted
            mockCurrentSearchKey = savedSearchIDToSearchKey('gone');

            // When the rows render on the Search page
            await renderSections();

            // Then the user still sees which section they are in, but no item is selected
            expect(getRow(SAVED())).toBeSelected();
            expect(getRow(SAVED_ITEM.title)).not.toBeSelected();
        });

        it('should select nothing and read no expensive data while another tab is on screen', async () => {
            // Given a stale search key, as the key outlives the Search page
            mockCurrentSearchKey = SEARCH_KEYS.APPROVE;

            // When the rows render while another tab is selected
            await renderSections({isSearchSelected: false});

            // Then nothing is highlighted and no subnav data is read, since the rows are mounted on every tab
            expect(screen.queryAllByRole(CONST.ROLE.TAB, {selected: true})).toHaveLength(0);
            expect(querySubnav()).toBeNull();
            expect(useTodoCounts).not.toHaveBeenCalled();
            expect(useFlatNavSavedSearchItems).not.toHaveBeenCalled();
        });

        it('should ask for the approvals to be watched while another tab is on screen only when Reports reopens Needs approval', async () => {
            // Given another tab on screen, with nothing remembered in Reports
            await renderSections({isSearchSelected: false});

            // Then the approvals stay idle, and bills stay frozen after mount once initial app load is done
            expect(useSearchTypeMenuSectionsForNavigation).toHaveBeenLastCalledWith(false, true, false, false, false);

            // When the Reports section remembers Needs approval, which only a watched approval check keeps listed for a
            // manually assigned approver
            await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.APPROVE});
            await waitForBatchedUpdatesWithAct();

            // Then the approvals are asked for without reporting Search as focused, so the Reports row does not fall back
            // to all reports and the draft transactions stay unwatched
            expect(useSearchTypeMenuSectionsForNavigation).toHaveBeenLastCalledWith(false, true, true, false, false);
        });

        it.each([SEARCH_KEYS.REJECTED, SEARCH_KEYS.HELD])('should ask for %s to be watched while another tab is on screen only when Expenses reopens it', async (searchKey) => {
            // Given another tab on screen, with nothing remembered in Expenses
            await renderSections({isSearchSelected: false});

            // Then Rejected and Held stay unwatched, since no row depends on them
            expect(useSearchTypeMenuSectionsForNavigation).toHaveBeenLastCalledWith(false, true, false, false, false);

            // When the Expenses section remembers the search, which is listed only while a watched check finds a matching expense
            await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.EXPENSES]: searchKey});
            await waitForBatchedUpdatesWithAct();

            // Then it is watched without reporting Search as focused, so the Expenses row does not fall back to all expenses
            expect(useSearchTypeMenuSectionsForNavigation).toHaveBeenLastCalledWith(false, true, false, true, false);
        });

        it('should badge the to-dos of the listed searches', async () => {
            // Given two reports awaiting the user's approval
            mockCurrentSearchKey = SEARCH_KEYS.REPORTS;

            // When the Reports subnav is listed
            await renderSections();

            // Then Needs approval carries its count, which only the subnav reads, so the always mounted rows stay cheap
            expect(screen.getByText('2')).toBeOnTheScreen();
            expect(useTodoCounts).toHaveBeenCalled();
        });

        it('should close the subnav while the bar is a rail, and open it again on a peek', async () => {
            // Given a section that lists its searches on a bar drawn as a rail
            mockCurrentSearchKey = SEARCH_KEYS.APPROVE;
            const {rerender} = await renderSections({isVisuallyCollapsed: true});
            expect(querySubnav()?.props.accessibilityElementsHidden).toBe(true);
            expect(getRow(REPORTS())).toBeOnTheScreen();

            // When the bar peeks and shows its labels
            rerender(<Sections isVisuallyCollapsed={false} />);

            // Then the subnav opens without remounting, which lets it animate
            expect(querySubnav()?.props.accessibilityElementsHidden).toBe(false);
        });

        it('should announce the row as expanded while its subnav is listed under it', async () => {
            // Given the current search is Needs approval, which lists the Reports subnav
            mockCurrentSearchKey = SEARCH_KEYS.APPROVE;

            // When the rows render on an expanded bar
            await renderSections();

            // Then a screen reader hears that the selected tab opened a list below it, and not that it opens a popup
            expect(getRow(REPORTS()).props.accessibilityState).toMatchObject({selected: true, expanded: true});
            expect(getRow(REPORTS()).props['aria-haspopup']).toBeUndefined();
            expect(getRow(EXPENSES()).props.accessibilityState).toMatchObject({selected: false, expanded: undefined});
        });

        it.each([
            ['a row with a single search', SEARCH_KEYS.EXPENSES, EXPENSES, false],
            ['a row whose subnav is hidden on the rail', SEARCH_KEYS.APPROVE, REPORTS, true],
        ] as const)('should not announce %s as collapsed', async (_, searchKey, getSectionLabel, isVisuallyCollapsed) => {
            // Given a selected row that lists no subnav, either because it has one search or because the bar is a rail
            mockCurrentSearchKey = searchKey;

            // When the rows render
            await renderSections({isVisuallyCollapsed});

            // Then the row has no expanded state, since pressing it would not list anything
            expect(getRow(getSectionLabel()).props.accessibilityState).toMatchObject({selected: true, expanded: undefined});
        });
    });

    describe('section to-do badge', () => {
        const SECTION_TODO_COUNTS = {
            [SEARCH_KEYS.SUBMIT]: 2,
            [SEARCH_KEYS.APPROVE]: 1,
            [SEARCH_KEYS.PAY]: 0,
            [SEARCH_KEYS.EXPORT]: 0,
            [SEARCH_KEYS.BILLS_APPROVE]: 0,
            [SEARCH_KEYS.BILLS_PAY]: 0,
        };
        const REPORTS_WITH_REVIEW = () => `${REPORTS()}. ${translateLocal('common.yourReviewIsRequired')}`;

        beforeEach(() => {
            jest.mocked(useDeferredTodoCounts).mockReturnValue(SECTION_TODO_COUNTS);
        });

        it('should sum the to-dos of Reports on its row while another tab is on screen', async () => {
            // Given reports to submit and approve, and Inbox on screen
            // When the rows render
            await renderSections({isSearchSelected: false});

            // Then the Reports row carries their sum and asks for review, since none of its searches are listed
            expect(getRow(REPORTS_WITH_REVIEW())).toBeOnTheScreen();
            expect(screen.getByText('3')).toBeOnTheScreen();
            expect(screen.queryByTestId('FlatNavItemStatusIndicator')).toBeNull();
        });

        it('should sum the to-dos of Reports on its row while another section is selected', async () => {
            // Given reports to submit and approve, while the user is on Awaiting export
            mockCurrentSearchKey = SEARCH_KEYS.EXPORT;

            // When the rows render on the Search page
            await renderSections();

            // Then the Reports row carries their sum, since its searches are not listed
            expect(getRow(REPORTS_WITH_REVIEW())).not.toBeSelected();
            expect(screen.getByText('3')).toBeOnTheScreen();
        });

        it('should leave the sum off the row while its searches are listed under it', async () => {
            // Given reports to submit and approve, while the user is on Reports
            mockCurrentSearchKey = SEARCH_KEYS.SUBMIT;

            // When the rows render on the Search page
            await renderSections();

            // Then the row has no sum, since each listed search shows its own count
            expect(getRow(REPORTS())).toBeSelected();
            expect(screen.queryByText('3')).toBeNull();
        });

        it.each([
            ['an unselected', false],
            ['the selected', true],
        ] as const)('should draw a dot instead of the sum on %s section of the rail', async (_, isReportsSelected) => {
            // Given reports to submit and approve, on a bar drawn as a rail
            mockCurrentSearchKey = isReportsSelected ? SEARCH_KEYS.SUBMIT : undefined;

            // When the rows render
            await renderSections({isSearchSelected: isReportsSelected, isVisuallyCollapsed: true});

            // Then Reports shows a green dot and its sum is faded out, since the rail has no room for the badge and never lists the subnav
            const reportsRow = getRow(REPORTS_WITH_REVIEW());
            expect(within(reportsRow).getByTestId('FlatNavItemStatusIndicator')).toHaveStyle({backgroundColor: colors.green400});
            expect(screen.getAllByTestId('FlatNavItemStatusIndicator')).toHaveLength(1);
            expect(within(reportsRow).getByText('3')).not.toBeVisible();
        });

        it('should bring the sum back in place of the dot when the rail peeks, and the dot back when the peek ends', async () => {
            // Given reports to submit and approve, on a rail that shows a dot on Reports while another section is selected
            mockCurrentSearchKey = SEARCH_KEYS.EXPORT;
            const {rerender} = await renderSections({isVisuallyCollapsed: true});
            expect(screen.getByTestId('FlatNavItemStatusIndicator')).toBeOnTheScreen();

            // When the bar peeks and shows its labels
            rerender(<Sections isVisuallyCollapsed={false} />);

            // Then Reports carries the sum again and drops the dot, since a peeking bar has room for the badge like an expanded one
            expect(within(getRow(REPORTS_WITH_REVIEW())).getByText('3')).toBeVisible();
            expect(screen.queryByTestId('FlatNavItemStatusIndicator')).toBeNull();

            // When the pointer leaves and the bar narrows back to the rail
            rerender(<Sections isVisuallyCollapsed />);

            // Then Reports swaps the sum for the dot again, since the rail has no room for the badge
            expect(screen.getByTestId('FlatNavItemStatusIndicator')).toBeOnTheScreen();
            expect(within(getRow(REPORTS_WITH_REVIEW())).getByText('3')).not.toBeVisible();
        });

        it('should hand the count back to the listed searches when the rail peeks on the selected section', async () => {
            // Given reports to submit and approve, on a rail that shows a dot on the selected Reports section
            mockCurrentSearchKey = SEARCH_KEYS.SUBMIT;
            const {rerender} = await renderSections({isVisuallyCollapsed: true});
            expect(screen.getByTestId('FlatNavItemStatusIndicator')).toBeOnTheScreen();

            // When the bar peeks and lists the Reports subnav again
            rerender(<Sections isVisuallyCollapsed={false} />);

            // Then the row has neither a dot nor a sum, since the listed Needs approval search shows its own count
            expect(getRow(REPORTS())).toBeSelected();
            expect(screen.queryByTestId('FlatNavItemStatusIndicator')).toBeNull();
            expect(screen.queryByText('3')).toBeNull();
            expect(querySubnav()?.props.accessibilityElementsHidden).toBe(false);
            expect(within(getRow(getItemLabel(SEARCH_KEYS.APPROVE))).getByText('2')).toBeOnTheScreen();
        });

        it.each([
            ['before the first count', undefined],
            [
                'without to-dos',
                {[SEARCH_KEYS.SUBMIT]: 0, [SEARCH_KEYS.APPROVE]: 0, [SEARCH_KEYS.PAY]: 0, [SEARCH_KEYS.EXPORT]: 0, [SEARCH_KEYS.BILLS_APPROVE]: 0, [SEARCH_KEYS.BILLS_PAY]: 0},
            ],
        ] as const)('should show nothing %s', async (_, counts) => {
            // Given counts that are not classified yet, or that hold no to-do
            jest.mocked(useDeferredTodoCounts).mockReturnValue(counts);

            // When the rows render
            await renderSections({isSearchSelected: false});

            // Then no row carries a badge or a dot
            expect(getRow(REPORTS())).toBeOnTheScreen();
            expect(screen.queryByTestId('FlatNavItemStatusIndicator')).toBeNull();
        });
    });

    describe('presses', () => {
        it.each([
            ['from another tab, timing the tab switch', false, undefined, FLAT_NAV.SECTION.REPORTS, REPORTS, true],
            ['inside Search, without timing a tab switch', true, SEARCH_KEYS.APPROVE, FLAT_NAV.SECTION.ACCOUNTING, ACCOUNTING, false],
        ] as const)('should open the section default %s', async (_, isSearchSelected, currentSearchKey, sectionID, getSectionLabel, shouldTimeTabSwitch) => {
            // Given the user is on another tab, or on a search inside Search
            mockCurrentSearchKey = currentSearchKey;
            await renderSections({isSearchSelected});

            // When a section row is pressed
            fireEvent.press(getRow(getSectionLabel()));

            // Then the section opens its default, and only a switch from another tab is timed like any other tab switch
            expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
            expect(getOpenedSection()).toMatchObject({id: sectionID});
            expect(startNavigateToReportsTabSpans).toHaveBeenCalledTimes(shouldTimeTabSwitch ? 1 : 0);
        });

        it('should do nothing when the section default is already open', async () => {
            // Given the user is on all reports, which the Reports row opens
            mockCurrentSearchKey = SEARCH_KEYS.REPORTS;
            await renderSections();

            // When the Reports row is pressed
            fireEvent.press(getRow(REPORTS()));

            // Then nothing happens, as with the old Spend row on the current tab
            expect(navigateToFlatNavItem).not.toHaveBeenCalled();
        });

        it('should reopen the search the user last had open in the section', async () => {
            // Given the user left Accounting on Statements for another tab
            mockCurrentSearchKey = SEARCH_KEYS.STATEMENTS;
            await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.ACCOUNTING]: SEARCH_KEYS.STATEMENTS});
            await renderSections({isSearchSelected: false});

            // When the Accounting row is pressed
            fireEvent.press(getRow(ACCOUNTING()));

            // Then Accounting opens on Statements again and the link can resolve its Feed once Search data loads
            expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: SEARCH_KEYS.STATEMENTS});
            expect(getRow(ACCOUNTING()).props.href).toBe(
                `/${ROUTES.SEARCH_ROOT.getRoute({query: suggestedSearches[SEARCH_KEYS.STATEMENTS].searchQuery, searchKey: SEARCH_KEYS.STATEMENTS, resolveCardFeed: 'true'})}`,
            );
        });

        it.each([SEARCH_KEYS.MY_REPORTS, SEARCH_KEYS.APPROVE])('should open all reports from the Reports row while the remembered %s search is on screen', async (searchKey) => {
            // Given the user is on a search of Reports, which Reports remembers
            mockCurrentSearchKey = searchKey;
            await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.REPORTS]: searchKey});
            await renderSections();

            // When the Reports row is pressed
            fireEvent.press(getRow(REPORTS()));

            // Then all reports open and the row links there, since no subnav item lists all reports and the row is the
            // only way back to them
            expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
            expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: SEARCH_KEYS.REPORTS});
            expect(getRow(REPORTS()).props.href).toBe(`/${ROUTES.SEARCH_ROOT.getRoute({query: suggestedSearches[SEARCH_KEYS.REPORTS].searchQuery, searchKey: SEARCH_KEYS.REPORTS})}`);
        });

        it('should reopen the remembered search from the Reports row when coming from another section', async () => {
            // Given the user left Reports on My reports and is now on Awaiting export
            mockCurrentSearchKey = SEARCH_KEYS.EXPORT;
            await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.MY_REPORTS});
            await renderSections();

            // When the Reports row is pressed
            fireEvent.press(getRow(REPORTS()));

            // Then My reports opens again, since the row of a section that is not on screen returns to where the user left it
            expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: SEARCH_KEYS.MY_REPORTS});
        });

        describe('while the role of the user is not confirmed', () => {
            beforeEach(async () => {
                // Given policies that lack their members, so Expenses leaves out My expenses and Reports leaves out My reports,
                // and OpenSearchPage has not returned yet to confirm the user really lost the role
                jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue([
                    {
                        translationPath: 'search.tabs.expenseReports',
                        menuItems: ALL_KEYS.filter((key) => key !== SEARCH_KEYS.MY_REPORTS).map((key) => suggestedSearches[key]),
                    },
                    {translationPath: 'search.savedSearchesMenuItemTitle', menuItems: []},
                ]);
                await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
                await Onyx.set(ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA, null);
                await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {
                    [FLAT_NAV.SECTION.EXPENSES]: SEARCH_KEYS.MY_EXPENSES,
                    [FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.MY_REPORTS,
                });
            });

            it.each([
                ['Expenses', EXPENSES, SEARCH_KEYS.MY_EXPENSES],
                ['Reports', REPORTS, SEARCH_KEYS.MY_REPORTS],
            ] as const)('should reopen the remembered search from the %s row when coming from another section', async (_, getSectionLabel, rememberedSearchKey) => {
                // Given the user left the section on its search for submitters who also approve and is now on Awaiting export
                mockCurrentSearchKey = SEARCH_KEYS.EXPORT;
                await renderSections();

                // When the row is pressed
                fireEvent.press(getRow(getSectionLabel()));

                // Then the remembered search opens, so a stale role doesn't replace it with the row's own search for good
                expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
                expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: rememberedSearchKey});
            });

            it.each([
                ['Expenses', EXPENSES, SEARCH_KEYS.MY_EXPENSES, SEARCH_KEYS.EXPENSES],
                ['Reports', REPORTS, SEARCH_KEYS.MY_REPORTS, SEARCH_KEYS.REPORTS],
            ] as const)('should open the %s row search while the remembered search is on screen', async (_, getSectionLabel, rememberedSearchKey, rowSearchKey) => {
                // Given the user is on the remembered search
                mockCurrentSearchKey = rememberedSearchKey;
                await renderSections();

                // When the row is pressed
                fireEvent.press(getRow(getSectionLabel()));

                // Then the row opens its own search, since the row is the only way back to it and keeping the remembered
                // search would trap the user
                expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
                expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: rowSearchKey});
            });
        });

        it('should do nothing when the Reports row is pressed on all reports', async () => {
            // Given the user is on all reports, which the Reports row opens
            mockCurrentSearchKey = SEARCH_KEYS.REPORTS;
            await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.MY_REPORTS});
            await renderSections();

            // When the Reports row is pressed
            fireEvent.press(getRow(REPORTS()));

            // Then nothing happens, because the user is already looking at what the row opens
            expect(navigateToFlatNavItem).not.toHaveBeenCalled();
        });

        it('should open and link the Saved empty state when no saved search can be opened', async () => {
            // Given the only saved search is pending delete, so the Saved row has no saved search to open
            await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {
                [SAVED_ITEM.savedSearchID]: {
                    name: SAVED_ITEM.name,
                    query: SAVED_ITEM.query,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            });
            await renderSections({isSearchSelected: false});

            // When the Saved row is pressed
            fireEvent.press(getRow(SAVED()));

            // Then the Saved empty state opens instead of a saved search that is going away, and the row links to it
            expect(navigateToFlatNavItem).not.toHaveBeenCalled();
            expect(navigateToFlatNavRoute).toHaveBeenCalledWith(ROUTES.SEARCH_SAVED, expect.any(Function));
            expect(getRow(SAVED()).props.href).toContain(ROUTES.SEARCH_SAVED);
        });

        it('should route a press through the anonymous user check', async () => {
            // Given an anonymous user, for whom the check swallows the navigation
            jest.mocked(interceptAnonymousUser).mockImplementationOnce(() => {});
            await renderSections({isSearchSelected: false});

            // When Reports is pressed
            fireEvent.press(getRow(REPORTS()));

            // Then nothing opens or is timed, because the user is asked to sign in first
            expect(interceptAnonymousUser).toHaveBeenCalledTimes(1);
            expect(navigateToFlatNavItem).not.toHaveBeenCalled();
            expect(startNavigateToReportsTabSpans).not.toHaveBeenCalled();
        });

        it('should open a search of the subnav through the shared navigation', async () => {
            // Given the Reports subnav is listed
            mockCurrentSearchKey = SEARCH_KEYS.REPORTS;
            await renderSections();

            // When Needs approval is pressed
            fireEvent.press(getRow(getItemLabel(SEARCH_KEYS.APPROVE)));

            // Then the shared navigation opens it, which restores the last query the user left it with
            expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
            expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: SEARCH_KEYS.APPROVE});
        });

        it('should report the pointer resting on the row that opens the preloaded search', async () => {
            // Given the rows on another tab, where the preload holds the Expenses search
            await renderSections({isSearchSelected: false});

            // When the pointer moves onto the Expenses row and then leaves it
            fireEvent(getRow(EXPENSES()), 'hoverIn');
            const isHoveredWhileOnRow = getIsSearchTabHovered();
            fireEvent(getRow(EXPENSES()), 'hoverOut');

            // Then the preloaded Search tab catches up on skipped updates before the click, and freezes again after
            expect(isHoveredWhileOnRow).toBe(true);
            expect(getIsSearchTabHovered()).toBe(false);
        });

        it('should not unfreeze the preloaded tab for a row that opens another search', async () => {
            // Given the rows on another tab, where the preload holds the Expenses search
            await renderSections({isSearchSelected: false});

            // When the pointer rests on the Reports row
            fireEvent(getRow(REPORTS()), 'hoverIn');

            // Then the catch-up render is skipped, because the click replaces the preloaded screen with another query
            expect(getIsSearchTabHovered()).toBe(false);
        });

        it('should follow the search the preload was built with after the stored last search changes', async () => {
            // Given a preload built with all reports, and a stored last search that was cleared since, as creating a report does
            setIdlePreloadedSearchTabRoute('search-1', suggestedSearches[SEARCH_KEYS.REPORTS].searchQuery);
            await Onyx.set(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {});
            await renderSections({isSearchSelected: false});

            // When the pointer rests on Expenses, which the stored search now points to, and then on Reports
            fireEvent(getRow(EXPENSES()), 'hoverIn');
            const isHoveredOnExpenses = getIsSearchTabHovered();
            fireEvent(getRow(EXPENSES()), 'hoverOut');
            fireEvent(getRow(REPORTS()), 'hoverIn');

            // Then only Reports unfreezes the tab, because the preloaded screen still holds all reports
            expect(isHoveredOnExpenses).toBe(false);
            expect(getIsSearchTabHovered()).toBe(true);
        });

        it('should not unfreeze the tab when nothing is preloaded', async () => {
            // Given the rows on another tab after the Search tab was opened once, which leaves no idle preload
            clearIdlePreloadedSearchTabRoute();
            await renderSections({isSearchSelected: false});

            // When the pointer rests on the Expenses row
            fireEvent(getRow(EXPENSES()), 'hoverIn');

            // Then there is no frozen screen to catch up
            expect(getIsSearchTabHovered()).toBe(false);
        });

        it.each([
            ['the preloaded search', EXPENSES, true],
            ['another search', REPORTS, false],
        ] as const)('should time a press that opens %s with the matching preloaded flag', async (_, getSectionLabel, opensPreloadedSearch) => {
            // Given the rows on another tab, where the preload holds the Expenses search
            await renderSections({isSearchSelected: false});

            // When a row is pressed
            fireEvent.press(getRow(getSectionLabel()));

            // Then the span records whether the row reveals the preloaded screen as it is, apart from whether the tab was preloaded
            expect(startNavigateToReportsTabSpans).toHaveBeenCalledWith({
                opensPreloadedSearch,
            });
        });
    });

    describe('links', () => {
        it('should link each section row to the search it opens, so it can be opened in a new browser tab', async () => {
            // Given a signed in user with no last queries
            // When the rows render
            await renderSections({isSearchSelected: false});

            // Then each row links to the default search of its section, as the old Spend row linked to its search
            expect(getRow(REPORTS()).props.href).toBe(`/${ROUTES.SEARCH_ROOT.getRoute({query: suggestedSearches[SEARCH_KEYS.REPORTS].searchQuery, searchKey: SEARCH_KEYS.REPORTS})}`);
            expect(getRow(SAVED()).props.href).toBe(`/${ROUTES.SEARCH_ROOT.getRoute({query: SAVED_ITEM.query, name: SAVED_ITEM.name, searchKey: SAVED_ITEM.key})}`);
        });
    });
});
