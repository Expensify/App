import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type * as SearchContext from '@components/Search/SearchContext';
import AccountingSubtabPageHeaderWide from '@components/Search/SearchPageHeader/AccountingSubtabPageHeaderWide';
import AccountingSubtabSwitcher from '@components/Search/SearchPageHeader/AccountingSubtabSwitcher';
import type {SearchQueryContextValue} from '@components/Search/types';

import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';
import useTodoCounts from '@hooks/useTodoCounts';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {navigateToFlatNavItem} from '@libs/SearchNavigationUtils';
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

jest.mock('@libs/Navigation/FlatNav/useShouldUseAccountingSubtabs', () => () => true);
jest.mock('@hooks/useTodoCounts', () => ({
    __esModule: true,
    default: jest.fn(() => ({counts: {}})),
}));
jest.mock('@hooks/useSearchTypeMenuSections', () => ({
    __esModule: true,
    default: jest.fn(),
    useSearchTypeMenuSectionsForNavigation: jest.fn(),
}));
jest.mock('@libs/SearchNavigationUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/SearchNavigationUtils'),
    navigateToFlatNavItem: jest.fn(),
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
        useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
    };
});
jest.mock('@components/Search/SearchPageHeader/SearchPageHeaderCommon', () => {
    // The factory is hoisted above the imports, so it loads what it renders itself.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
    const {Text: MockText} = require('react-native');
    return ({accountingSubtabDefinition}: {accountingSubtabDefinition?: {id: string}}) => <MockText>{`title:${accountingSubtabDefinition?.id ?? 'search'}`}</MockText>;
});
jest.mock('@components/PopoverMenu', () => {
    // The factory is hoisted above the imports, so it loads what it renders itself.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
    const {Text: MockText} = require('react-native');
    return ({isVisible, headerText, menuItems}: {isVisible: boolean; headerText?: string; menuItems: PopoverMenuItem[]}) =>
        isVisible ? (
            <>
                <MockText>{`sheet:${headerText}`}</MockText>
                {menuItems.map((item) => (
                    <MockText
                        key={item.text}
                        onPress={() => item.onSelected?.()}
                    >
                        {`${item.text}${item.rightIcon ? ' (checked)' : ''}`}
                    </MockText>
                ))}
            </>
        ) : null;
});

const suggestedSearches = getSuggestedSearches();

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

/** Mirrors the Spend menu: the searches the user can see, in the order it lists them. */
function mockVisibleSearches(keys: SearchKey[]) {
    const sections: SearchTypeMenuSection[] = [
        {translationPath: 'search.tabs.expenseReports', menuItems: keys.map((key) => suggestedSearches[key])},
        {translationPath: 'search.savedSearchesMenuItemTitle', menuItems: []},
    ];
    jest.mocked(useSearchTypeMenuSectionsForNavigation).mockReturnValue(sections);
}

function mockAwaitingExportCount(count: number) {
    jest.mocked(useTodoCounts).mockReturnValue({
        counts: {
            [SEARCH_KEYS.SUBMIT]: 0,
            [SEARCH_KEYS.APPROVE]: 0,
            [SEARCH_KEYS.PAY]: 0,
            [SEARCH_KEYS.EXPORT]: count,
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
}

function mockCurrentSearch(searchKey: SearchKey) {
    jest.mocked(useSearchQueryContext).mockReturnValue({...defaultSearchContext, currentSearchKey: searchKey});
}

function Wrapper({children}: {children: React.ReactNode}) {
    return (
        <OnyxListItemProvider>
            <LocaleContextProvider>{children}</LocaleContextProvider>
        </OnyxListItemProvider>
    );
}

async function renderWithProviders(element: React.ReactElement) {
    render(<Wrapper>{element}</Wrapper>);
    await waitForBatchedUpdatesWithAct();
}

function getTabNames() {
    return screen.getAllByRole(CONST.ROLE.TAB).map((tab) => {
        const accessibilityLabel: unknown = tab.props.accessibilityLabel;
        return typeof accessibilityLabel === 'string' ? accessibilityLabel : undefined;
    });
}

const label = (key: SearchKey) => translateLocal(suggestedSearches[key].translationPath);
const ALL_ACCOUNTING_KEYS = [SEARCH_KEYS.EXPORT, SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.UNAPPROVED_CARD, SEARCH_KEYS.STATEMENTS, SEARCH_KEYS.RECONCILIATION];

describe('Accounting subtabs', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        mockAwaitingExportCount(0);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        jest.clearAllMocks();
    });

    describe('wide page header', () => {
        it('should title the page after the subtab and list its searches as tabs in order', async () => {
            // Given a user on Card statements who sees every accounting search and Expenses
            mockVisibleSearches([SEARCH_KEYS.EXPENSES, ...ALL_ACCOUNTING_KEYS]);
            mockCurrentSearch(SEARCH_KEYS.STATEMENTS);

            // When the wide header renders
            await renderWithProviders(<AccountingSubtabPageHeaderWide queryJSONType={CONST.SEARCH.DATA_TYPES.EXPENSE} />);

            // Then the page is titled Month end close and its tabs are the five searches in the spec order, without Expenses
            expect(screen.getByText(`title:${FLAT_NAV.ACCOUNTING_SUBTAB.MONTH_END_CLOSE}`)).toBeOnTheScreen();
            expect(getTabNames()).toEqual(ALL_ACCOUNTING_KEYS.map(label));
        });

        it('should title the Missing receipt page Exceptions, with Missing receipt as its only tab', async () => {
            // Given a user on Missing receipt who also sees the Month end close searches
            mockVisibleSearches([...ALL_ACCOUNTING_KEYS, SEARCH_KEYS.MISSING_RECEIPT]);
            mockCurrentSearch(SEARCH_KEYS.MISSING_RECEIPT);

            // When the wide header renders
            await renderWithProviders(<AccountingSubtabPageHeaderWide queryJSONType={CONST.SEARCH.DATA_TYPES.EXPENSE} />);

            // Then the page is titled Exceptions and lists only its own search as a tab
            expect(screen.getByText(`title:${FLAT_NAV.ACCOUNTING_SUBTAB.EXCEPTIONS}`)).toBeOnTheScreen();
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.MISSING_RECEIPT)]);
        });

        it('should list Missing receipt and Missing coding as the Exceptions tabs', async () => {
            // Given a user on Missing coding who also sees the other Accounting searches
            mockVisibleSearches([...ALL_ACCOUNTING_KEYS, SEARCH_KEYS.MISSING_RECEIPT, SEARCH_KEYS.MISSING_CODING, SEARCH_KEYS.OUT_OF_POLICY]);
            mockCurrentSearch(SEARCH_KEYS.MISSING_CODING);

            // When the wide header renders
            await renderWithProviders(<AccountingSubtabPageHeaderWide queryJSONType={CONST.SEARCH.DATA_TYPES.EXPENSE} />);

            // Then the page is titled Exceptions and lists both of its searches in subtab order
            expect(screen.getByText(`title:${FLAT_NAV.ACCOUNTING_SUBTAB.EXCEPTIONS}`)).toBeOnTheScreen();
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.MISSING_RECEIPT), label(SEARCH_KEYS.MISSING_CODING)]);
        });

        it('should title the Out of policy page Audit, with Out of policy as its only tab', async () => {
            // Given a user on Out of policy who also sees the other Accounting searches
            mockVisibleSearches([...ALL_ACCOUNTING_KEYS, SEARCH_KEYS.MISSING_RECEIPT, SEARCH_KEYS.OUT_OF_POLICY]);
            mockCurrentSearch(SEARCH_KEYS.OUT_OF_POLICY);

            // When the wide header renders
            await renderWithProviders(<AccountingSubtabPageHeaderWide queryJSONType={CONST.SEARCH.DATA_TYPES.EXPENSE} />);

            // Then the page is titled Audit and lists only its own search as a tab
            expect(screen.getByText(`title:${FLAT_NAV.ACCOUNTING_SUBTAB.AUDIT}`)).toBeOnTheScreen();
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.OUT_OF_POLICY)]);
        });

        it('should open the pressed tab through the shared navigation', async () => {
            // Given a user on Awaiting export
            mockVisibleSearches(ALL_ACCOUNTING_KEYS);
            mockCurrentSearch(SEARCH_KEYS.EXPORT);
            await renderWithProviders(<AccountingSubtabPageHeaderWide queryJSONType={CONST.SEARCH.DATA_TYPES.EXPENSE} />);

            // When the Bank reconciliation tab is pressed
            fireEvent.press(screen.getByRole(CONST.ROLE.TAB, {name: label(SEARCH_KEYS.RECONCILIATION)}));

            // Then that search opens the same way the navigation bar opens it
            expect(navigateToFlatNavItem).toHaveBeenCalledTimes(1);
            expect(jest.mocked(navigateToFlatNavItem).mock.calls.at(0)?.at(0)).toMatchObject({key: SEARCH_KEYS.RECONCILIATION});
        });

        it('should badge the Awaiting export tab with its to-do count', async () => {
            // Given three reports awaiting export
            mockVisibleSearches(ALL_ACCOUNTING_KEYS);
            mockCurrentSearch(SEARCH_KEYS.STATEMENTS);
            mockAwaitingExportCount(3);

            // When the wide header renders
            await renderWithProviders(<AccountingSubtabPageHeaderWide queryJSONType={CONST.SEARCH.DATA_TYPES.EXPENSE} />);

            // Then the Awaiting export tab carries the count, the same as its pill on the narrow layout
            expect(screen.getByText('3')).toBeOnTheScreen();
        });

        it('should keep the search title and show no tabs for a search the user cannot see', async () => {
            // Given a link that opened Awaiting export for a user without an accounting connection
            mockVisibleSearches([SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.STATEMENTS]);
            mockCurrentSearch(SEARCH_KEYS.EXPORT);

            // When the wide header renders
            await renderWithProviders(<AccountingSubtabPageHeaderWide queryJSONType={CONST.SEARCH.DATA_TYPES.EXPENSE} />);

            // Then the page keeps the search's own title, since no tab could be selected
            expect(screen.getByText('title:search')).toBeOnTheScreen();
            expect(screen.queryAllByRole(CONST.ROLE.TAB)).toHaveLength(0);
        });
    });

    describe('narrow title switcher', () => {
        const MONTH_END_CLOSE = () => translateLocal('search.tabs.monthEndClose');

        it('should list the subtabs in a sheet headed Accounting, with a checkmark on the current one', async () => {
            // Given a user on Card statements
            mockVisibleSearches(ALL_ACCOUNTING_KEYS);
            mockCurrentSearch(SEARCH_KEYS.STATEMENTS);
            await renderWithProviders(<AccountingSubtabSwitcher fallbackTitle="Spend" />);

            // When the title is pressed
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: MONTH_END_CLOSE()}));

            // Then the sheet lists Month end close with the checkmark of the current subtab
            expect(screen.getByText(`sheet:${translateLocal('search.tabs.accounting')}`)).toBeOnTheScreen();
            expect(screen.getByText(`${MONTH_END_CLOSE()} (checked)`)).toBeOnTheScreen();
        });

        it('should open the first search of a subtab picked in the sheet', async () => {
            // Given a user on Card statements with the sheet open
            mockVisibleSearches(ALL_ACCOUNTING_KEYS);
            mockCurrentSearch(SEARCH_KEYS.STATEMENTS);
            await renderWithProviders(<AccountingSubtabSwitcher fallbackTitle="Spend" />);
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: MONTH_END_CLOSE()}));

            // When Month end close is picked
            fireEvent.press(screen.getByText(`${MONTH_END_CLOSE()} (checked)`));

            // Then its first search replaces the current one on the mounted Search page, even though it is the current subtab
            expect(mockNavigationDispatch).toHaveBeenCalledWith(
                expect.objectContaining({type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: expect.objectContaining({searchKey: SEARCH_KEYS.EXPORT})}}),
            );
            expect(navigateToFlatNavItem).not.toHaveBeenCalled();
        });

        it('should open Missing receipt when Exceptions is picked in the sheet', async () => {
            // Given a user on Card statements who also sees Missing receipt, with the sheet open
            mockVisibleSearches([...ALL_ACCOUNTING_KEYS, SEARCH_KEYS.MISSING_RECEIPT]);
            mockCurrentSearch(SEARCH_KEYS.STATEMENTS);
            await renderWithProviders(<AccountingSubtabSwitcher fallbackTitle="Spend" />);
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: MONTH_END_CLOSE()}));

            // When Exceptions, listed below Month end close, is picked
            fireEvent.press(screen.getByText(translateLocal('search.tabs.exceptions')));

            // Then its first search, Missing receipt, opens on the mounted Search page
            expect(mockNavigationDispatch).toHaveBeenCalledWith(
                expect.objectContaining({type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: expect.objectContaining({searchKey: SEARCH_KEYS.MISSING_RECEIPT})}}),
            );
        });

        it('should open Out of policy when Audit is picked in the sheet', async () => {
            // Given a user on Missing receipt who also sees Out of policy, with the sheet open
            mockVisibleSearches([...ALL_ACCOUNTING_KEYS, SEARCH_KEYS.MISSING_RECEIPT, SEARCH_KEYS.OUT_OF_POLICY]);
            mockCurrentSearch(SEARCH_KEYS.MISSING_RECEIPT);
            await renderWithProviders(<AccountingSubtabSwitcher fallbackTitle="Spend" />);
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('search.tabs.exceptions')}));

            // When Audit, listed below Exceptions, is picked
            fireEvent.press(screen.getByText(translateLocal('search.tabs.audit')));

            // Then its first search, Out of policy, opens on the mounted Search page
            expect(mockNavigationDispatch).toHaveBeenCalledWith(
                expect.objectContaining({type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: expect.objectContaining({searchKey: SEARCH_KEYS.OUT_OF_POLICY})}}),
            );
        });

        it('should show the plain title for a search the user cannot see', async () => {
            // Given a link that opened Awaiting export for a user without an accounting connection
            mockVisibleSearches([SEARCH_KEYS.STATEMENTS]);
            mockCurrentSearch(SEARCH_KEYS.EXPORT);

            // When the switcher renders
            await renderWithProviders(<AccountingSubtabSwitcher fallbackTitle="Spend" />);

            // Then there is nothing to switch from, so the title is plain text
            expect(screen.getByText('Spend')).toBeOnTheScreen();
            expect(screen.queryByRole(CONST.ROLE.BUTTON)).toBeNull();
        });
    });

    describe('narrow pill row', () => {
        it('should list only the subtab searches the user can see', async () => {
            // Given a user on Cash accruals who also sees Expenses but not Awaiting export
            mockVisibleSearches([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.UNAPPROVED_CASH, SEARCH_KEYS.STATEMENTS]);
            mockCurrentSearch(SEARCH_KEYS.UNAPPROVED_CASH);

            // When the pill row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then only the visible Month end close searches are pills
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.UNAPPROVED_CASH), label(SEARCH_KEYS.STATEMENTS)]);
        });

        it('should keep the full row for a search the user cannot see', async () => {
            // Given a link that opened Awaiting export for a user without an accounting connection
            mockVisibleSearches([SEARCH_KEYS.EXPENSES, SEARCH_KEYS.STATEMENTS]);
            mockCurrentSearch(SEARCH_KEYS.EXPORT);

            // When the pill row renders
            await renderWithProviders(<SearchTypeMenuNarrow />);

            // Then every visible search stays a pill, since no subtab pill could be selected
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.EXPENSES), label(SEARCH_KEYS.STATEMENTS)]);
        });

        it('should show only the current search in the static row of a subtab page', async () => {
            // Given a user on Card statements before the interactive row has read the policies
            mockCurrentSearch(SEARCH_KEYS.STATEMENTS);
            const queryJSON = buildSearchQueryJSON(suggestedSearches[SEARCH_KEYS.STATEMENTS].searchQuery);
            if (!queryJSON) {
                throw new Error('Expected the Card statements query to parse');
            }

            // When the static row renders
            await renderWithProviders(<StaticSearchTypeMenu queryJSON={queryJSON} />);

            // Then it shows the current search alone instead of the Spend placeholders
            expect(getTabNames()).toEqual([label(SEARCH_KEYS.STATEMENTS)]);
        });
    });
});
