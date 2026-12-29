import {act, cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import CurrencyPopup from '@components/Search/FilterDropdowns/CurrencyPopup';
import DisplayPopup from '@components/Search/FilterDropdowns/DisplayPopup';
import GroupByPopup from '@components/Search/FilterDropdowns/GroupByPopup';
import TextInputPopup from '@components/Search/FilterDropdowns/TextInputPopup';
import ThemeProvider from '@components/ThemeProvider';

import {MouseProvider} from '@hooks/useMouseContext';

import type {AppliedSearchQuery, AppliedSearchResult} from '@libs/AppliedSearch/types';
import Navigation from '@libs/Navigation/Navigation';
import {buildSearchQueryJSON, buildSearchQueryString} from '@libs/SearchQueryUtils';
import type * as SearchQueryUtils from '@libs/SearchQueryUtils';
import type * as SearchUIUtils from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';
import {initialWindowMetrics, SafeAreaProvider} from 'react-native-safe-area-context';

import {translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockPersist = jest.fn<Promise<AppliedSearchResult>, [AppliedSearchQuery, (() => boolean)?]>();
const mockClearSelection = jest.fn();
let mockHasPersistence = false;

function deferredPersistence() {
    const finish: Array<(status: AppliedSearchResult['status']) => void> = [];
    mockHasPersistence = true;
    mockPersist.mockImplementation(
        (_query, isCurrent = () => true) =>
            new Promise<AppliedSearchResult>((resolve) => {
                finish.push((status) => resolve({status, isCurrent}));
            }),
    );
    return finish;
}

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListState: () => ({currencyList: {}}),
    useCurrencyListActions: () => ({getCurrencySymbol: () => ''}),
}));

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({
        currentDefaultSearchQueryJSON: jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils').buildSearchQueryJSON('type:expense'),
    }),
    useSearchResultsContext: () => ({shouldUseLiveData: false}),
    useSearchQueryActions: () => ({getSearchKeyForQuery: jest.fn(), applySearchQuery: mockHasPersistence ? mockPersist : undefined}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelection}),
}));

jest.mock('@libs/actions/Modal', () => ({close: (callback: () => void) => callback()}));

// The currency options come from the currency list, so they're fixed here to keep the rows known
jest.mock('@libs/SearchUIUtils', () => ({
    ...jest.requireActual<typeof SearchUIUtils>('@libs/SearchUIUtils'),
    getCurrencyOptions: () => [
        {text: 'EUR', value: 'EUR'},
        {text: 'USD', value: 'USD'},
    ],
    getSortByOptions: () => [
        {text: 'Date', value: 'date'},
        {text: 'Amount', value: 'amount'},
    ],
}));

const GROUP_BY_SECTIONS = [
    {
        sectionIndex: 0,
        options: [
            {text: 'Category', value: CONST.SEARCH.GROUP_BY.CATEGORY},
            {text: 'Tag', value: CONST.SEARCH.GROUP_BY.TAG},
        ],
    },
];

// The lists inside the popups read the navigation state, which the Search page they open on provides in the app
async function renderWithProviders(popup: React.ReactElement) {
    render(
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
            <NavigationContainer>
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, MouseProvider, PortalProvider]}>
                    <ThemeProvider theme={CONST.THEME.LIGHT}>{popup}</ThemeProvider>
                </ComposeProviders>
            </NavigationContainer>
        </SafeAreaProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

async function pressRowAndApply(rowText: string) {
    fireEvent.press(screen.getByText(rowText));
    await waitForBatchedUpdatesWithAct();
    fireEvent.press(screen.getByText(translateLocal('common.apply')));
    await waitForBatchedUpdatesWithAct();
}

describe('Display option popups', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockHasPersistence = false;
        mockPersist.mockReset();
        mockClearSelection.mockClear();
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        cleanup();
        jest.restoreAllMocks();
    });

    describe('DisplayPopup sorting', () => {
        async function openSortOrderWithPendingColumn() {
            await Onyx.set(ONYXKEYS.SESSION, {authToken: 'test-auth-token'});
            const queryJSON = buildSearchQueryJSON('type:expense sortBy:date sortOrder:desc');
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }
            const closeOverlay = jest.fn();
            await renderWithProviders(
                <DisplayPopup
                    queryJSON={queryJSON}
                    searchResults={undefined}
                    closeOverlay={closeOverlay}
                    onSort={jest.fn()}
                />,
            );
            fireEvent.press(screen.getByText(translateLocal('search.display.sortBy')), {});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Amount'));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translateLocal('search.display.sortOrder')), {});
            await waitForBatchedUpdatesWithAct();
            return {queryJSON, closeOverlay};
        }

        it('applies the pending column together with the new sort order', async () => {
            // Given a different column selected in Sort by without applying it yet
            const setParams = jest.spyOn(Navigation, 'setParams').mockImplementation(() => {});
            const {queryJSON, closeOverlay} = await openSortOrderWithPendingColumn();

            // When Apply closes the sorting flow from Sort order
            await pressRowAndApply(translateLocal('search.filters.sortOrder.asc'));

            // Then neither the pending column nor the new order is lost
            expect(setParams).toHaveBeenCalledWith({
                q: buildSearchQueryString({...queryJSON, sortBy: CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT, sortOrder: CONST.SEARCH.SORT_ORDER.ASC}),
                rawQuery: undefined,
            });
            expect(closeOverlay).toHaveBeenCalledTimes(1);
        });

        it('keeps the pending column selected when going Back from Sort order', async () => {
            // Given a pending column whose picker unmounts while Sort order is open
            await openSortOrderWithPendingColumn();

            // When returning without applying a sort order
            fireEvent.press(screen.getByLabelText(translateLocal('common.back')));
            await waitForBatchedUpdatesWithAct();

            // Then Sort by still shows the pending selection rather than the applied column
            expect(screen.getByRole('option', {name: 'Amount', selected: true})).toBeOnTheScreen();
        });

        it('retains a failed sort draft and ignores the old completion after Back and a newer Apply', async () => {
            // Given a pending sort column and a deferred Sort order Apply
            const finish = deferredPersistence();
            const {closeOverlay} = await openSortOrderWithPendingColumn();
            await pressRowAndApply(translateLocal('search.filters.sortOrder.asc'));
            expect(closeOverlay).not.toHaveBeenCalled();
            expect(mockClearSelection).not.toHaveBeenCalled();
            // When persistence fails, the selected order is preserved for retry
            await act(async () => {
                finish[0]('failed');
            });
            expect(screen.getByRole('option', {name: translateLocal('search.filters.sortOrder.asc'), selected: true})).toBeOnTheScreen();
            fireEvent.press(screen.getByText(translateLocal('common.apply')));
            fireEvent.press(screen.getByLabelText(translateLocal('common.back')));
            await waitForBatchedUpdatesWithAct();
            // Then a newer Apply from Sort by owns completion effects; the abandoned order cannot clear selection or close it
            fireEvent.press(screen.getByText(translateLocal('common.apply')));
            await act(async () => {
                finish[2]('applied');
                finish[1]('applied');
            });
            expect(closeOverlay).toHaveBeenCalledTimes(1);
            expect(mockClearSelection).toHaveBeenCalledTimes(1);
            expect(mockPersist.mock.calls[2]?.[0].q).toContain('sortBy:amount');
        });
    });

    describe('persisted Display options', () => {
        it('keeps Limit edits on failed Apply and waits for a successful Reset before closing', async () => {
            // Given a Display limit editor backed by deferred persistence
            const finish = deferredPersistence();
            await Onyx.set(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {type: CONST.SEARCH.DATA_TYPES.EXPENSE, limit: '10'});
            const queryJSON = buildSearchQueryJSON('type:expense limit:10');
            if (!queryJSON) {
                throw new Error('Invalid fixture query');
            }
            const closeOverlay = jest.fn();
            await renderWithProviders(
                <DisplayPopup
                    queryJSON={queryJSON}
                    searchResults={undefined}
                    closeOverlay={closeOverlay}
                    onSort={jest.fn()}
                />,
            );
            fireEvent.press(screen.getByText(translateLocal('search.display.limitResults')), {});
            await waitForBatchedUpdatesWithAct();
            fireEvent.changeText(screen.getByLabelText(translateLocal('search.filters.limit')), '25');
            fireEvent.press(screen.getByText(translateLocal('common.apply')));
            expect(closeOverlay).not.toHaveBeenCalled();
            // When Apply fails, neither popup nor draft is discarded
            await act(async () => {
                finish[0]('failed');
            });
            expect(screen.getByLabelText(translateLocal('search.filters.limit'))).toHaveProp('value', '25');
            expect(closeOverlay).not.toHaveBeenCalled();
            // Then Reset is also persisted, and only its current successful completion closes the popup
            fireEvent.press(screen.getByText(translateLocal('common.reset')));
            expect(closeOverlay).not.toHaveBeenCalled();
            await act(async () => {
                finish[1]('applied');
            });
            expect(closeOverlay).toHaveBeenCalledTimes(1);
        });

        it('does not close for an obsolete root Reset after entering a Display editor', async () => {
            // Given root Reset is pending while a changed limit makes it available
            const finish = deferredPersistence();
            const queryJSON = buildSearchQueryJSON('type:expense limit:10');
            if (!queryJSON) {
                throw new Error('Invalid fixture query');
            }
            const closeOverlay = jest.fn();
            await renderWithProviders(
                <DisplayPopup
                    queryJSON={queryJSON}
                    searchResults={undefined}
                    closeOverlay={closeOverlay}
                    onSort={jest.fn()}
                />,
            );
            fireEvent.press(screen.getByText(translateLocal('common.reset')));
            expect(closeOverlay).not.toHaveBeenCalled();
            // When another nested view opens before root Reset completes
            fireEvent.press(screen.getByText(translateLocal('search.display.limitResults')), {});
            await waitForBatchedUpdatesWithAct();
            await act(async () => {
                finish[0]('applied');
            });
            // Then its stale completion cannot dismiss the new editor
            expect(closeOverlay).not.toHaveBeenCalled();
        });
    });

    describe('GroupByPopup', () => {
        it('retains the grouping draft after failed Reset and permits a current Apply retry', async () => {
            // Given a grouping draft differing from both the applied and default grouping
            const finish: Array<(status: AppliedSearchResult['status']) => void> = [];
            const onChange = jest.fn(
                (_value: unknown, isCurrent: () => boolean = () => true) =>
                    new Promise<AppliedSearchResult>((resolve) => {
                        finish.push((status) => resolve({status, isCurrent}));
                    }),
            );
            const closeOverlay = jest.fn();
            await renderWithProviders(
                <GroupByPopup
                    sections={GROUP_BY_SECTIONS}
                    value={{text: 'Category', value: CONST.SEARCH.GROUP_BY.CATEGORY}}
                    defaultValue={CONST.SEARCH.GROUP_BY.CATEGORY}
                    closeOverlay={closeOverlay}
                    onBackButtonPress={jest.fn()}
                    onChange={onChange}
                    shouldShowResetButton
                />,
            );
            fireEvent.press(screen.getByText('Tag'));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translateLocal('common.reset')));
            expect(closeOverlay).not.toHaveBeenCalled();
            // When Reset fails, the unapplied Tag selection remains intact
            await act(async () => {
                finish[0]('failed');
            });
            expect(screen.getByRole('option', {name: 'Tag', selected: true})).toBeOnTheScreen();
            // Then applying that retained draft can successfully close after persistence
            fireEvent.press(screen.getByText(translateLocal('common.apply')));
            await act(async () => {
                finish[1]('applied');
            });
            expect(closeOverlay).toHaveBeenCalledTimes(1);
        });

        async function renderGroupByPopup(onChange: jest.Mock) {
            await renderWithProviders(
                <GroupByPopup
                    sections={GROUP_BY_SECTIONS}
                    value={{text: 'Category', value: CONST.SEARCH.GROUP_BY.CATEGORY}}
                    closeOverlay={jest.fn()}
                    onBackButtonPress={jest.fn()}
                    onChange={onChange}
                    shouldShowResetButton
                />,
            );
        }

        it('clears the grouping when the selected grouping is pressed again', async () => {
            // Given the popup opened on a search grouped by category
            const onChange = jest.fn();
            await renderGroupByPopup(onChange);

            // When the selected grouping is pressed again and the change is applied
            await pressRowAndApply('Category');

            // Then no grouping is applied, so the results go back to ungrouped
            expect(onChange).toHaveBeenCalledWith(undefined, expect.any(Function));
        });

        it('switches to another grouping when an unselected grouping is pressed', async () => {
            // Given the popup opened on a search grouped by category
            const onChange = jest.fn();
            await renderGroupByPopup(onChange);

            // When another grouping is pressed and the change is applied
            await pressRowAndApply('Tag');

            // Then that grouping is applied, so pressing a row still selects it
            expect(onChange).toHaveBeenCalledWith(CONST.SEARCH.GROUP_BY.TAG, expect.any(Function));
        });
    });

    describe('CurrencyPopup', () => {
        it.each(['apply', 'reset'] as const)('preserves a SingleSelect draft on failed %s and ignores completion after a newer edit', async (action) => {
            // Given an edited currency picker and an asynchronous Apply/Reset callback
            let finish!: (status: AppliedSearchResult['status']) => void;
            const onChange = jest.fn(
                (_item: unknown, isCurrent: () => boolean = () => true) =>
                    new Promise<AppliedSearchResult>((resolve) => {
                        finish = (status) => resolve({status, isCurrent});
                    }),
            );
            const closeOverlay = jest.fn();
            await renderWithProviders(
                <CurrencyPopup
                    value="EUR"
                    defaultValue="EUR"
                    onChange={onChange}
                    closeOverlay={closeOverlay}
                    applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.GROUP_CURRENCY}
                    resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.GROUP_CURRENCY}
                />,
            );
            fireEvent.press(screen.getByText('USD'));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translateLocal(action === 'apply' ? 'common.apply' : 'common.reset')));
            expect(closeOverlay).not.toHaveBeenCalled();
            // When persistence fails, the popup still displays its unapplied selection
            await act(async () => {
                finish('failed');
            });
            expect(screen.getByRole('option', {name: 'USD', selected: true})).toBeOnTheScreen();
            fireEvent.press(screen.getByText(translateLocal(action === 'apply' ? 'common.apply' : 'common.reset')));
            fireEvent.press(screen.getByText('EUR'));
            await waitForBatchedUpdatesWithAct();
            // Then an edit invalidates the pending retry, even if its storage callback reports success
            await act(async () => {
                finish('applied');
            });
            expect(closeOverlay).not.toHaveBeenCalled();
        });

        async function renderCurrencyPopup(onChange: jest.Mock, allowDeselect: boolean) {
            await renderWithProviders(
                <CurrencyPopup
                    value="EUR"
                    onChange={onChange}
                    closeOverlay={jest.fn()}
                    allowDeselect={allowDeselect}
                    applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.GROUP_CURRENCY}
                    resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.GROUP_CURRENCY}
                />,
            );
        }

        it('clears the currency when the selected currency is pressed again and deselecting is allowed', async () => {
            // Given the group currency picker, which allows deselecting, opened on EUR
            const onChange = jest.fn();
            await renderCurrencyPopup(onChange, true);

            // When EUR is pressed again and the change is applied
            await pressRowAndApply('EUR');

            // Then no currency is applied
            expect(onChange).toHaveBeenCalledWith(undefined, expect.any(Function));
        });

        it('keeps the currency when the selected currency is pressed again and deselecting is not allowed', async () => {
            // Given a currency picker that doesn't allow deselecting, like the Spend footer's, opened on EUR
            const onChange = jest.fn();
            await renderCurrencyPopup(onChange, false);

            // When EUR is pressed again and the change is applied
            await pressRowAndApply('EUR');

            // Then EUR stays selected, so the other currency pickers behave as before
            expect(onChange).toHaveBeenCalledWith(expect.objectContaining({value: 'EUR'}), expect.any(Function));
        });
    });

    describe('Reset button', () => {
        const resetLabels = {
            applySentryLabel: CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.GROUP_CURRENCY,
            resetSentryLabel: CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.GROUP_CURRENCY,
        } as const;

        // The pickers shared with screens outside the Display popup, which show Reset unless told otherwise
        const sharedPopups: Array<[string, (shouldShowResetButton?: boolean) => React.ReactElement]> = [
            [
                'CurrencyPopup',
                (shouldShowResetButton) => (
                    <CurrencyPopup
                        value="EUR"
                        onChange={jest.fn()}
                        closeOverlay={jest.fn()}
                        shouldShowResetButton={shouldShowResetButton}
                        {...resetLabels}
                    />
                ),
            ],
            [
                'TextInputPopup',
                (shouldShowResetButton) => (
                    <TextInputPopup
                        initialValue="10"
                        onChange={jest.fn()}
                        closeOverlay={jest.fn()}
                        shouldShowResetButton={shouldShowResetButton}
                        {...resetLabels}
                    />
                ),
            ],
        ];

        // The Group by picker is only used by the Display popup, so it's always told whether to show Reset
        const popups: Array<[string, (shouldShowResetButton: boolean) => React.ReactElement]> = [
            [
                'GroupByPopup',
                (shouldShowResetButton) => (
                    <GroupByPopup
                        sections={GROUP_BY_SECTIONS}
                        value={{text: 'Category', value: CONST.SEARCH.GROUP_BY.CATEGORY}}
                        closeOverlay={jest.fn()}
                        onChange={jest.fn()}
                        onBackButtonPress={jest.fn()}
                        shouldShowResetButton={shouldShowResetButton}
                    />
                ),
            ],
            ...sharedPopups,
        ];

        it.each(popups)('%s hides Reset when the option matches the default', async (_, renderPopup) => {
            // Given an option whose value already matches the default, so resetting it would change nothing
            // When its popup opens
            await renderWithProviders(renderPopup(false));

            // Then only Apply is offered
            expect(screen.queryByText(translateLocal('common.reset'))).not.toBeOnTheScreen();
            expect(screen.getByText(translateLocal('common.apply'))).toBeOnTheScreen();
        });

        it.each(popups)('%s shows Reset when the option differs from the default', async (_, renderPopup) => {
            // Given an option whose value differs from the default
            // When its popup opens
            await renderWithProviders(renderPopup(true));

            // Then Reset is offered next to Apply
            expect(screen.getByText(translateLocal('common.reset'))).toBeOnTheScreen();
        });

        it.each(sharedPopups)('%s shows Reset when not told otherwise, like the pickers outside the Display popup', async (_, renderPopup) => {
            // Given a popup used outside the Display popup, which doesn't say whether to show Reset
            // When it opens
            await renderWithProviders(renderPopup());

            // Then Reset is still offered, as before
            expect(screen.getByText(translateLocal('common.reset'))).toBeOnTheScreen();
        });
    });
});
