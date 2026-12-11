import {fireEvent, render, screen} from '@testing-library/react-native';

import {PressableWithoutFeedback} from '@components/Pressable';
import Text from '@components/Text';

import InsightsFilterChips from '@pages/Insights/controls/InsightsFilterChips';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';

import React from 'react';

type StubProps = {onClosePress?: () => void};

// Each control is tested on its own. These stubs show whether the chip is there and let a test press its remove button.
function mockControl(name: string) {
    return ({onClosePress}: StubProps) => (
        <>
            <Text>{name}</Text>
            {!!onClosePress && (
                <PressableWithoutFeedback
                    role="button"
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    accessibilityLabel={`Remove ${name}`}
                    onPress={onClosePress}
                />
            )}
        </>
    );
}

jest.mock('@pages/Insights/controls/InsightsDateControl', () => ({
    __esModule: true,
    default: () => mockControl('Date chip')({}),
}));
jest.mock('@pages/Insights/controls/InsightsGroupCurrencyControl', () => ({
    __esModule: true,
    default: () => mockControl('Group currency chip')({}),
}));
jest.mock('@pages/Insights/controls/InsightsCompareControl', () => ({
    __esModule: true,
    default: (props: StubProps) => mockControl('Compare chip')(props),
}));
jest.mock('@pages/Insights/controls/InsightsWorkspaceControl', () => ({
    __esModule: true,
    default: (props: StubProps) => mockControl('Workspace chip')(props),
}));
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
}));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({RotateLeft: 'RotateLeft'}),
}));
function MockBarButton({text, onPress}: {text: string; onPress: () => void}) {
    return (
        <PressableWithoutFeedback
            role="button"
            sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            accessibilityLabel={text}
            onPress={onPress}
        />
    );
}

jest.mock('@components/Search/SearchPageHeader/SearchFiltersBarButton', () => ({
    __esModule: true,
    default: MockBarButton,
}));

const DEFAULTS: InsightsFilters = {
    ...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND],
    groupCurrency: CONST.CURRENCY.USD,
};

function renderChips(filters: InsightsFilters, defaultFilters: InsightsFilters = DEFAULTS) {
    const onChange = jest.fn();
    render(
        <InsightsFilterChips
            filters={filters}
            defaultFilters={defaultFilters}
            onChange={onChange}
        />,
    );
    return onChange;
}

describe('InsightsFilterChips', () => {
    it('shows Date, Group currency and Compare at the defaults, with no Reset', () => {
        // Given Spend at its defaults, which carry a Compare of Previous period
        // When the chips render
        renderChips(DEFAULTS);

        // Then Date, Group currency and Compare show, Workspace does not, and Reset stays hidden
        expect(screen.getByText('Date chip')).toBeOnTheScreen();
        expect(screen.getByText('Group currency chip')).toBeOnTheScreen();
        expect(screen.getByText('Compare chip')).toBeOnTheScreen();
        expect(screen.queryByText('Workspace chip')).toBeNull();
        expect(screen.queryByRole('button', {name: 'common.reset'})).toBeNull();
    });

    it('hides the Compare chip when no comparison is set', () => {
        // Given Efficiency, which opens with no Compare
        const efficiency: InsightsFilters = {
            ...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.EFFICIENCY],
            groupCurrency: CONST.CURRENCY.USD,
        };

        // When the chips render
        renderChips(efficiency, efficiency);

        // Then there is no Compare chip to remove
        expect(screen.queryByText('Compare chip')).toBeNull();
    });

    it('clears Compare to none when its remove button is pressed', () => {
        // Given Spend showing its default Compare
        const onChange = renderChips(DEFAULTS);

        // When the Compare chip's remove button is pressed
        fireEvent.press(screen.getByRole('button', {name: 'Remove Compare chip'}));

        // Then Compare is written as none explicitly, because leaving it out of a stored query already means none
        expect(onChange).toHaveBeenCalledWith({compare: undefined});
    });

    it('clears the Workspace scope when its remove button is pressed', () => {
        // Given a dashboard scoped to one workspace
        const onChange = renderChips({...DEFAULTS, policyIDs: ['1']});

        // When the Workspace chip's remove button is pressed
        fireEvent.press(screen.getByRole('button', {name: 'Remove Workspace chip'}));

        // Then the scope returns to every workspace
        expect(onChange).toHaveBeenCalledWith({policyIDs: []});
    });

    it('shows Reset once a filter differs and writes every default back when pressed', () => {
        // Given Spend scoped to one workspace, which differs from the default
        const onChange = renderChips({...DEFAULTS, policyIDs: ['1']});

        // When Reset is pressed
        fireEvent.press(screen.getByRole('button', {name: 'common.reset'}));

        // Then the four filters return to their defaults
        expect(onChange).toHaveBeenCalledWith({
            date: DEFAULTS.date,
            policyIDs: [],
            groupCurrency: CONST.CURRENCY.USD,
            compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD,
        });
    });
});
