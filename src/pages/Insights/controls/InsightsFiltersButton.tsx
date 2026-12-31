/** The labeled Filters button of the Insights controls, which opens the popup listing every Insights filter. */
import Button from '@components/Button';
import FilterPopupButton from '@components/Search/FilterDropdowns/FilterPopupButton';
import type {ButtonComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import type {InsightsFilterControlsProps} from './insightsControls';

import INSIGHTS_CONTROL_ANCHOR_ALIGNMENT from './insightsControls';
import useInsightsFiltersPopover from './useInsightsFiltersPopover';

/** Opens the list of every filter the dashboard has, including those with no chip. */
function InsightsFiltersButton(props: InsightsFilterControlsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Filter']);
    const filtersPopover = useInsightsFiltersPopover(props);

    const filtersButton = ({onPress, ref, isExpanded}: ButtonComponentProps) => (
        <Button
            ref={ref}
            size={CONST.BUTTON_SIZE.SMALL}
            accessibilityLabel={translate('search.filtersHeader')}
            onPress={onPress}
            innerStyles={isExpanded ? styles.buttonDefaultHovered : undefined}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_FILTERS}
        >
            <Button.Icon src={icons.Filter} />
            <Button.Text>{translate('search.filtersHeader')}</Button.Text>
        </Button>
    );

    return (
        <FilterPopupButton
            PopoverComponent={filtersPopover}
            renderButton={filtersButton}
            popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
        />
    );
}

export default InsightsFiltersButton;
