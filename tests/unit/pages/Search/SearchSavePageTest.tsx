import {render, screen} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import useFilterFeedValue from '@components/Search/hooks/useFilterFeedValue';
import useFilterTaxRateValue from '@components/Search/hooks/useFilterTaxRateValue';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';

import useActiveSavedSearch from '@hooks/useActiveSavedSearch';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalAndWorkspaceCardList from '@hooks/usePersonalAndWorkspaceCardList';

import {saveSearch, saveSearchFilters} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import * as SearchUIUtils from '@libs/SearchUIUtils';

import SearchSavePage from '@pages/Search/SearchSavePage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/SearchSaveForm';
import type {Card, CardList} from '@src/types/onyx';

import React from 'react';

import createMock from '../../../utils/createMock';
import {translateLocal} from '../../../utils/TestHelper';

jest.mock('@components/Form/FormProvider', () => jest.fn((props: React.PropsWithChildren) => props.children));
jest.mock('@components/Form/InputWrapper', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn((props: React.PropsWithChildren) => props.children));
jest.mock('@components/Search/hooks/useFilterFeedValue');
jest.mock('@components/Search/hooks/useFilterTaxRateValue');
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: jest.fn(() => ({currentSearchQueryJSON: undefined, currentDefaultSearchQueryFilterKeys: new Set<string>()})),
    useSearchResultsContext: jest.fn(() => ({})),
}));
jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: jest.fn(() => false)}}));
jest.mock('@hooks/useAutoFocusInput', () => jest.fn(() => ({inputCallbackRef: jest.fn()})));
jest.mock('@hooks/useActiveSavedSearch');
jest.mock('@libs/actions/Search', () => ({saveSearch: jest.fn(), saveSearchFilters: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({dismissModal: jest.fn(), setParams: jest.fn()}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: jest.fn(() => ({convertToDisplayStringWithoutCurrency: jest.fn()}))}));
jest.mock('@hooks/useLocalize');
jest.mock('@hooks/useOnyx');
jest.mock('@hooks/usePersonalAndWorkspaceCardList');
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({autoGrowInputWithoutLabelContainer: {paddingTop: 15}})));
const cards = createMock<CardList>({});
cards[12] = createMock<Card>({cardID: 12, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD, state: CONST.EXPENSIFY_CARD.STATE.OPEN, nameValuePairs: {cardTitle: 'Selected Alpha'}});
cards[23] = createMock<Card>({cardID: 23, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD, state: CONST.EXPENSIFY_CARD.STATE.OPEN, nameValuePairs: {cardTitle: 'Selected Beta'}});
cards[123] = createMock<Card>({cardID: 123, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD, state: CONST.EXPENSIFY_CARD.STATE.OPEN, nameValuePairs: {cardTitle: 'Unselected Overlap'}});
let form: Partial<SearchAdvancedFiltersForm>;
jest.mocked(useLocalize).mockReturnValue(createMock<ReturnType<typeof useLocalize>>({translate: translateLocal, localeCompare: (a, b) => a.localeCompare(b)}));
jest.mocked(useFilterFeedValue).mockImplementation((value) => `feed:${value?.join('|')}`);
jest.mocked(useFilterTaxRateValue).mockImplementation((value) => `tax:${value.join('|')}`);
jest.mocked(useOnyx).mockImplementation((key) => {
    switch (key) {
        case ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM:
            return [form, {status: 'loaded'}];
        default:
            return [undefined, {status: 'loaded'}];
    }
});
// Without a loaded locale, translate returns key paths and translated filter values never show the user's text.
beforeAll(() => IntlStore.load(CONST.LOCALES.EN));
jest.mocked(usePersonalAndWorkspaceCardList).mockImplementation((selector) => selector(cards));
beforeEach(() => jest.clearAllMocks());
it.each([[['12']], [['12', '23']], [['123']]])('renders canonical card selection %j exactly', (cardID) => {
    // Given a saved search form with cards, feeds, tax rates and a Merchant filter that uses the default "contains" match
    form = {cardID, feed: ['feed-a', 'feed-b'], taxRate: ['tax-a', 'tax-b'], merchant: 'Coffee Shop'};

    // When the save page renders the filter summary
    const output = JSON.stringify(render(<SearchSavePage />).toJSON());

    // Then only the selected card titles, the feed and tax display values, and the localized Merchant label show
    const expectedDescriptions = cardID.at(0) === '123' ? [false, false, true] : [true, cardID.length === 2, false];
    expect(['Selected Alpha', 'Selected Beta', 'Unselected Overlap'].map((text) => output.includes(text))).toEqual(expectedDescriptions);
    expect(['12', '23', '123'].map((rawID) => output.includes(rawID))).toEqual([false, false, false]);
    expect(jest.mocked(useFilterFeedValue)).toHaveBeenCalledWith(['feed-a', 'feed-b']);
    expect(jest.mocked(useFilterTaxRateValue)).toHaveBeenCalledWith(['tax-a', 'tax-b']);
    // The output is a JSON string, so the quotes in the Merchant label are escaped.
    expect(['feed:feed-a|feed-b', 'tax:tax-a|tax-b', 'Contains \\"Coffee Shop\\"'].every((text) => output.includes(text))).toBe(true);
});
it('renders scalar feed and tax values without calling array display hooks', () => {
    jest.spyOn(SearchUIUtils, 'mapFiltersFormToLabelValueList').mockReturnValueOnce([
        {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED, id: CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED, label: 'Feed', value: 'feed-scalar'},
        {key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE, id: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE, label: 'Tax', value: 'tax-scalar'},
    ]);
    const output = JSON.stringify(render(<SearchSavePage />).toJSON());
    expect(['feed-scalar', 'tax-scalar'].every((text) => output.includes(text))).toBe(true);
    expect([jest.mocked(useFilterFeedValue).mock.calls.length, jest.mocked(useFilterTaxRateValue).mock.calls.length]).toEqual([0, 0]);
});
it("lists the Spend footer's choices with the display settings, in the footer's own wording", () => {
    // Given a search saved with the footer switched to the report count, the reimbursable total and EUR
    form = {footerCount: CONST.SEARCH.FOOTER_COUNT.REPORTS, footerTotal: CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE, footerCurrency: CONST.CURRENCY.EUR};

    // When the save page renders its summary
    const output = JSON.stringify(render(<SearchSavePage />).toJSON());

    // Then each choice shows under its own label, so the user sees what the saved search will reopen on
    expect(['Count', 'Reports', 'Total', 'Reimbursable', 'Currency', CONST.CURRENCY.EUR].every((text) => output.includes(text))).toBe(true);
});
it('lists no footer rows for a search that keeps the footer defaults', () => {
    // Given a search whose footer was left on its defaults, which the query leaves out
    form = {};

    // When the save page renders its summary
    const output = JSON.stringify(render(<SearchSavePage />).toJSON());

    // Then no footer choice is listed
    expect(['Count', 'Reimbursable', 'Currency'].some((text) => output.includes(text))).toBe(false);
});

it('centers the text of the growing name input, which has no label', () => {
    // Given the Save view form
    form = {};

    // When it renders
    render(<SearchSavePage />);

    // Then the name input grows and uses the top padding for inputs without a label
    expect(jest.mocked(InputWrapper).mock.lastCall?.[0]).toEqual(expect.objectContaining({autoGrowSingleLine: true, textInputContainerStyles: [{paddingTop: 15}]}));
});

it('shows the reason when the current search is rejected while Save view is open', () => {
    // Given a save form opened before Auth has responded to the current search
    form = {};
    const currentSearchQueryJSON = buildSearchQueryJSON('type:expense reportID:-1');
    const queryContext = createMock<ReturnType<typeof useSearchQueryContext>>({currentSearchQueryJSON, currentDefaultSearchQueryFilterKeys: new Set()});
    jest.mocked(useSearchQueryContext).mockReturnValueOnce(queryContext);

    // When the form first renders
    const {rerender} = render(<SearchSavePage />);

    // Then the user can still save while validation is pending
    expect(jest.mocked(FormProvider).mock.lastCall?.[0].isSubmitDisabled).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();

    // When Auth rejects that search and provides a reason
    jest.mocked(useSearchQueryContext).mockReturnValueOnce(queryContext);
    jest.mocked(useSearchResultsContext).mockReturnValueOnce(
        createMock<ReturnType<typeof useSearchResultsContext>>({
            currentSearchResults: {
                search: {
                    hash: currentSearchQueryJSON?.hash,
                    responseJsonCode: CONST.JSON_CODE.INVALID_SEARCH_QUERY,
                    errorTranslationKey: 'search.searchResults.invalidReportID',
                },
            },
        }),
    );
    rerender(<SearchSavePage />);

    // Then saving is disabled and the form explains how to correct the query
    expect(jest.mocked(FormProvider).mock.lastCall?.[0].isSubmitDisabled).toBe(true);
    expect(screen.getByRole('alert')).toHaveTextContent(translateLocal('search.searchResults.invalidReportID'));
});

it.each([true, false])('preserves the source query when creating a search (saved source: %s)', (hasSavedSource) => {
    // Given an edited search, optionally branching from a saved search with its own original query
    form = {};
    const originalQuery = 'type:expense merchant:Alpha';
    const currentSearchQueryJSON = buildSearchQueryJSON('type:expense merchant:Beta');
    const currentSearchKey = savedSearchIDToSearchKey('123');
    jest.mocked(useSearchQueryContext).mockReturnValueOnce(
        createMock<ReturnType<typeof useSearchQueryContext>>({currentSearchQueryJSON, currentSearchKey, currentDefaultSearchQueryFilterKeys: new Set()}),
    );
    jest.mocked(useActiveSavedSearch).mockReturnValueOnce(hasSavedSource ? {name: 'QA Original', query: originalQuery} : undefined);

    // When the user saves the edited query as a new search
    render(<SearchSavePage />);
    const submit = jest.mocked(FormProvider).mock.lastCall?.[0].onSubmit;
    submit?.({[INPUT_IDS.NAME]: ' QA Copy '});

    // Then the copy keeps the edits and only an existing saved source has its remembered query restored
    expect(saveSearch).toHaveBeenCalledTimes(1);
    const savedSearch = jest.mocked(saveSearch).mock.calls.at(0)?.[0];
    expect(typeof savedSearch?.id).toBe('string');
    expect(savedSearch?.queryJSON).toBe(currentSearchQueryJSON);
    expect(savedSearch?.newName).toBe('QA Copy');
    if (hasSavedSource) {
        expect(saveSearchFilters).toHaveBeenCalledWith(currentSearchKey, originalQuery);
    } else {
        expect(saveSearchFilters).not.toHaveBeenCalled();
    }
    expect(Navigation.dismissModal).toHaveBeenCalled();
});
