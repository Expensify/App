import {fireEvent, render, screen} from '@testing-library/react-native';

import {PressableWithoutFeedback} from '@components/Pressable';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import Text from '@components/Text';

import {close} from '@libs/actions/Modal';

import InsightsFiltersButton from '@pages/Insights/controls/InsightsFiltersButton';
import InsightsFiltersPopup from '@pages/Insights/controls/InsightsFiltersPopup';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';

import React, {useState} from 'react';

type StubPopupProps = {
    onChange: (value: unknown) => void;
    closeOverlay: () => void;
    onBackButtonPress?: () => void;
};

// Each filter's popup is tested on its own. These stubs say which one is open and let a test apply a value or go back.
function mockPopup(name: string, appliedValue: unknown) {
    return ({onChange, closeOverlay, onBackButtonPress}: StubPopupProps) => (
        <>
            <Text>{`${name} popup`}</Text>
            <PressableWithoutFeedback
                role="button"
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                accessibilityLabel={`Apply ${name}`}
                onPress={() => {
                    onChange(appliedValue);
                    closeOverlay();
                }}
            />
            {!!onBackButtonPress && (
                <PressableWithoutFeedback
                    role="button"
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    accessibilityLabel={`Back from ${name}`}
                    onPress={onBackButtonPress}
                />
            )}
        </>
    );
}

jest.mock('@pages/Insights/controls/InsightsDateControl', () => ({
    InsightsDatePopup: (props: StubPopupProps) => mockPopup('Date', {preset: 'lastMonth'})(props),
}));
jest.mock('@pages/Insights/controls/InsightsWorkspaceControl', () => ({
    InsightsWorkspacePopup: (props: StubPopupProps) => mockPopup('Workspace', ['policy1'])(props),
}));
jest.mock('@pages/Insights/controls/InsightsGroupCurrencyControl', () => ({
    InsightsGroupCurrencyPopup: (props: StubPopupProps) => mockPopup('Group currency', 'EUR')(props),
}));
jest.mock('@pages/Insights/controls/InsightsCompareControl', () => ({
    InsightsComparePopup: (props: StubPopupProps) => mockPopup('Compare', 'average')(props),
    useCompareItems: () => ({selectedItem: undefined}),
}));
function MockMenuItemField({name, onPress}: {name: string; onPress: () => void}) {
    return (
        <PressableWithoutFeedback
            role="button"
            sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            accessibilityLabel={name}
            onPress={onPress}
        />
    );
}

jest.mock('@components/MenuItem/presets/MenuItemField', () => ({
    __esModule: true,
    default: MockMenuItemField,
}));
jest.mock('@components/Search/hooks/useFilterWorkspaceValue', () => () => '');
jest.mock('@libs/SearchUIUtils', () => ({getDateDisplayValue: () => ''}));
jest.mock('@libs/actions/Modal', () => ({close: jest.fn()}));
let mockShouldUseNarrowLayout = false;
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
}));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({Filter: 'Filter'}),
}));

// Stands in for the popover: a toggle that opens and closes it, and its content rendered the whole time, as the real one keeps it mounted once opened.
function MockFilterPopupButton({PopoverComponent}: {PopoverComponent: (props: PopoverComponentProps) => React.ReactNode}) {
    const [isExpanded, setIsExpanded] = useState(false);
    const toggle = () => setIsExpanded((value) => !value);
    return (
        <>
            <PressableWithoutFeedback
                role="button"
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                accessibilityLabel="Toggle filters"
                onPress={toggle}
            />
            {PopoverComponent({
                isExpanded,
                closeOverlay: toggle,
                setPopoverWidth: () => {},
            })}
        </>
    );
}

let mockShouldShowWorkspaceControl = true;
jest.mock('@pages/Insights/controls/useShouldShowInsightsWorkspaceControl', () => ({
    __esModule: true,
    default: () => mockShouldShowWorkspaceControl,
}));

jest.mock('@components/Search/FilterDropdowns/FilterPopupButton', () => ({
    __esModule: true,
    default: MockFilterPopupButton,
}));

const FILTERS: InsightsFilters = {
    ...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND],
    groupCurrency: CONST.CURRENCY.USD,
};

function renderPopup(filters: InsightsFilters = FILTERS, shouldUseNarrowLayout = false) {
    mockShouldUseNarrowLayout = shouldUseNarrowLayout;
    const onChange = jest.fn();
    const setPopoverWidth = jest.fn();
    render(
        <InsightsFiltersPopup
            filters={filters}
            defaultFilters={FILTERS}
            onChange={onChange}
            setPopoverWidth={setPopoverWidth}
        />,
    );
    return {onChange, setPopoverWidth};
}

describe('InsightsFiltersPopup', () => {
    beforeEach(() => {
        mockShouldShowWorkspaceControl = true;
    });

    it.each([
        ['common.date', 'Date', {date: {preset: 'lastMonth'}}],
        ['workspace.common.workspace', 'Workspace', {policyIDs: ['policy1']}],
        ['common.groupCurrency', 'Group currency', {groupCurrency: 'EUR'}],
        ['insightsPage.compare.label', 'Compare', {compare: 'average'}],
    ])('opens the %s popup in place and returns to the list once it is applied', (rowLabel, name, expectedUpdate) => {
        // Given the popup lists the filters
        const {onChange, setPopoverWidth} = renderPopup();

        // When a row is picked, then its popup is applied
        fireEvent.press(screen.getByLabelText(rowLabel));
        expect(screen.getByText(`${name} popup`)).toBeOnTheScreen();
        fireEvent.press(screen.getByLabelText(`Apply ${name}`));

        // Then the page gets only that filter, and the list comes back at its own width instead of the popover closing
        expect(onChange).toHaveBeenCalledWith(expectedUpdate);
        expect(screen.getByLabelText(rowLabel)).toBeOnTheScreen();
        expect(setPopoverWidth).toHaveBeenLastCalledWith(undefined);
    });

    it.each([
        ['common.date', 'Date'],
        ['workspace.common.workspace', 'Workspace'],
        ['common.groupCurrency', 'Group currency'],
        ['insightsPage.compare.label', 'Compare'],
    ])('returns from the %s popup to the list without changing anything on back', (rowLabel, name) => {
        // Given a filter's popup is open from the list. Each one has a back button, so none of them traps the user until they apply.
        const {onChange} = renderPopup();
        fireEvent.press(screen.getByLabelText(rowLabel));

        // When its back button is pressed
        fireEvent.press(screen.getByLabelText(`Back from ${name}`));

        // Then the list is back and no filter changed
        expect(screen.getByLabelText(rowLabel)).toBeOnTheScreen();
        expect(onChange).not.toHaveBeenCalled();
    });

    it('leaves Workspace out when there is a single workspace to pick from', () => {
        // Given the user has one workspace, so the old controls hid the Workspace control
        mockShouldShowWorkspaceControl = false;
        renderPopup();

        // When the list is read
        // Then Workspace is not offered, while the other filters are
        expect(screen.queryByLabelText('workspace.common.workspace')).not.toBeOnTheScreen();
        expect(screen.getByLabelText('common.date')).toBeOnTheScreen();
    });

    it('hides Reset while every filter is at its default', () => {
        // Given the filters match the dashboard's defaults, so there is nothing to reset
        // When the mobile popup lists the filters
        renderPopup(FILTERS, true);

        // Then Reset isn't offered
        expect(screen.queryByText('common.reset')).toBeNull();
    });

    it('leaves Reset to the chip on the wide layout', () => {
        // Given a filter differs from the default, on the wide layout where the Reset chip already sits next to the Filters button, as on Reports
        // When the popup lists the filters
        renderPopup({...FILTERS, groupCurrency: 'EUR'});

        // Then the list offers no Reset of its own
        expect(screen.queryByText('common.reset')).toBeNull();
    });

    it('closes the menu, then resets every filter to its default', () => {
        // Given a filter differs from the dashboard's default
        const {onChange} = renderPopup({...FILTERS, groupCurrency: 'EUR', compare: undefined}, true);

        // When Reset at the bottom of the list is pressed
        fireEvent.press(screen.getByText('common.reset'));

        // Then the menu is closed first, like the Display menu on Reports, and every filter, Compare included, goes back to the default in one update once it is hidden
        expect(close).toHaveBeenCalledTimes(1);
        expect(onChange).not.toHaveBeenCalled();
        const [onModalClosed] = jest.mocked(close).mock.calls.at(0) ?? [];
        onModalClosed?.();
        expect(onChange).toHaveBeenCalledWith({
            date: FILTERS.date,
            policyIDs: FILTERS.policyIDs,
            groupCurrency: FILTERS.groupCurrency,
            compare: FILTERS.compare,
        });
    });
});

describe('InsightsFiltersButton', () => {
    it('starts from the list again when reopened after closing on a filter', () => {
        // Given the Filters popover was closed while a filter's popup was open
        render(
            <InsightsFiltersButton
                filters={FILTERS}
                defaultFilters={FILTERS}
                onChange={jest.fn()}
            />,
        );
        fireEvent.press(screen.getByLabelText('Toggle filters'));
        fireEvent.press(screen.getByLabelText('common.date'));
        expect(screen.getByText('Date popup')).toBeOnTheScreen();
        fireEvent.press(screen.getByLabelText('Toggle filters'));

        // When it is opened again
        fireEvent.press(screen.getByLabelText('Toggle filters'));

        // Then it shows the list rather than the filter left open
        expect(screen.queryByText('Date popup')).not.toBeOnTheScreen();
        expect(screen.getByLabelText('common.date')).toBeOnTheScreen();
    });
});
