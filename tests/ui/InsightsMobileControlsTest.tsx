import {fireEvent, render, screen, within} from '@testing-library/react-native';

import type {ButtonComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import MockText from '@components/Text';

import InsightsFiltersIconButton from '@pages/Insights/controls/InsightsFiltersIconButton';
import InsightsMobileControls from '@pages/Insights/controls/InsightsMobileControls';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';

import React from 'react';

const mockOpenPopup = jest.fn();
let mockIsExpanded = false;

jest.mock('@components/Icon', () => () => null);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({Filter: 'Filter'}),
}));
// The popup is the same behind both buttons and is tested with the Filters popup, so only the button is rendered here.
jest.mock('@components/Search/FilterDropdowns/FilterPopupButton', () => ({
    __esModule: true,
    default: ({renderButton}: {renderButton: (props: ButtonComponentProps) => React.ReactNode}) => renderButton({onPress: mockOpenPopup, ref: {current: null}, isExpanded: mockIsExpanded}),
}));
jest.mock('@pages/Insights/controls/InsightsFilterChips', () => ({
    __esModule: true,
    default: () => <MockText>Filter chips</MockText>,
}));

const DASHBOARD_ID = CONST.INSIGHTS.DASHBOARD.SPEND;
const FILTERS = {...DEFAULT_INSIGHTS_FILTERS[DASHBOARD_ID], groupCurrency: CONST.CURRENCY.USD};
const CONTROL_PROPS = {filters: FILTERS, defaultFilters: FILTERS, onChange: jest.fn()};

describe('InsightsFiltersIconButton', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsExpanded = false;
    });

    it('is named Filters for screen readers although it shows no text', () => {
        // Given the icon-only Filters button of the mobile controls
        // When it renders
        render(<InsightsFiltersIconButton {...CONTROL_PROPS} />);

        // Then it carries the Filters name that the wide button shows as text, since an icon alone names nothing
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'search.filtersHeader'})).toBeOnTheScreen();
        expect(screen.queryByText('search.filtersHeader')).toBeNull();
    });

    it('opens the filters popup when pressed', () => {
        // Given the icon-only Filters button, which must open the same popup as the labeled one
        render(<InsightsFiltersIconButton {...CONTROL_PROPS} />);

        // When it is pressed
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'search.filtersHeader'}));

        // Then the popup opens
        expect(mockOpenPopup).toHaveBeenCalledTimes(1);
    });

    it('tells screen readers whether the filters popup is open', () => {
        // Given the icon-only Filters button while its popup is open, which an icon alone can't convey
        mockIsExpanded = true;

        // When it renders
        render(<InsightsFiltersIconButton {...CONTROL_PROPS} />);

        // Then it is announced as expanded
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'search.filtersHeader'}).props.accessibilityState).toEqual(expect.objectContaining({expanded: true}));
    });
});

describe('InsightsMobileControls', () => {
    it('scrolls the chips horizontally and keeps the Filters button outside the scroll view', () => {
        // Given a mobile dashboard, where chips may not fit and export is a desktop feature
        // When they render
        render(<InsightsMobileControls {...CONTROL_PROPS} />);

        // Then the chips can scroll without hiding the only button
        const chipRow = screen.getByTestId('InsightsFilterChips');
        expect(chipRow).toHaveProp('horizontal', true);
        expect(within(chipRow).getByText('Filter chips')).toBeOnTheScreen();
        expect(within(chipRow).queryByRole(CONST.ROLE.BUTTON, {name: 'search.filtersHeader'})).toBeNull();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'search.filtersHeader'})).toBeOnTheScreen();
        expect(screen.getAllByRole(CONST.ROLE.BUTTON)).toHaveLength(1);
    });
});
