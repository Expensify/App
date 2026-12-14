/** The filter chips of the flat navigation controls: the filters in effect, plus Reset once any differs from its default. */
import SearchFiltersBarButton from '@components/Search/SearchPageHeader/SearchFiltersBarButton';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';

import {doInsightsFiltersDifferFromDefault, getInsightsFiltersResetUpdate} from '@pages/Insights/insightsFiltersReset';

import CONST from '@src/CONST';

import React from 'react';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsCompareControl from './InsightsCompareControl';
import InsightsDateControl from './InsightsDateControl';
import InsightsGroupCurrencyControl from './InsightsGroupCurrencyControl';
import InsightsWorkspaceControl from './InsightsWorkspaceControl';

type InsightsFilterChipsProps = InsightsFilterControlsProps;

/** Chips for the filters in effect, then Reset once any of them differs from its default. Date and Group currency always show. Compare and Workspace show only while set, with a remove button. */
function InsightsFilterChips({filters, defaultFilters, onChange, isPolicyAvailable}: InsightsFilterChipsProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['RotateLeft']);

    return (
        <>
            <InsightsDateControl
                value={filters.date}
                onChange={(date) => onChange({date})}
            />
            <InsightsGroupCurrencyControl
                value={filters.groupCurrency}
                defaultValue={defaultFilters.groupCurrency}
                onChange={(groupCurrency) => onChange({groupCurrency})}
            />
            {!!filters.compare && (
                <InsightsCompareControl
                    value={filters.compare}
                    defaultValue={defaultFilters.compare}
                    onChange={(compare) => onChange({compare})}
                    onClosePress={() => onChange({compare: undefined})}
                />
            )}
            {filters.policyIDs.length > 0 && (
                <InsightsWorkspaceControl
                    value={filters.policyIDs}
                    onChange={(policyIDs) => onChange({policyIDs})}
                    onClosePress={() => onChange({policyIDs: []})}
                    isPolicyAvailable={isPolicyAvailable}
                />
            )}
            {doInsightsFiltersDifferFromDefault(filters, defaultFilters) && (
                <SearchFiltersBarButton
                    icon={icons.RotateLeft}
                    text={translate('common.reset')}
                    onPress={() => onChange(getInsightsFiltersResetUpdate(defaultFilters))}
                    sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_RESET}
                />
            )}
        </>
    );
}

export default InsightsFilterChips;
