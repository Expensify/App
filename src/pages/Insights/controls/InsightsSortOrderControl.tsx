/** Switches a ranking chart between its slowest and fastest members using the existing Insights grouping menu. */
import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import type {SortOrder} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';

import INSIGHTS_CONTROL_ANCHOR_ALIGNMENT from './insightsControls';
import InsightsGroupByPopup from './InsightsGroupByPopup';

type InsightsSortOrderControlProps = {
    /** Order the chart ranks its members in: descending lists the slowest first, ascending the fastest */
    sortOrder: SortOrder;
    onChange: (sortOrder: SortOrder) => void;
};

function InsightsSortOrderControl({sortOrder, onChange}: InsightsSortOrderControlProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const options = [
        {value: CONST.SEARCH.SORT_ORDER.DESC, label: translate('insightsPage.sortOrder.slowest')},
        {value: CONST.SEARCH.SORT_ORDER.ASC, label: translate('insightsPage.sortOrder.fastest')},
    ];
    const sortOrderPopover = ({closeOverlay}: PopoverComponentProps) => (
        <InsightsGroupByPopup
            optionGroups={[options]}
            selectedValue={sortOrder}
            defaultValue={CONST.SEARCH.SORT_ORDER.DESC}
            label={translate('search.display.sortOrder')}
            resetSentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_RESET.SORT_ORDER}
            applySentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_APPLY.SORT_ORDER}
            closeOverlay={closeOverlay}
            onChange={onChange}
        />
    );

    return (
        <DropdownButton
            label={options.find(({value}) => value === sortOrder)?.label ?? ''}
            value={null}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_SORT_ORDER}
            wrapperStyle={[styles.getWidgetHeaderButtonOverflowStyle(variables.componentSizeSmall), styles.flexShrink1]}
            innerStyles={styles.bgTransparent}
            hoverStyles={styles.widgetHeaderMenuButtonHovered}
            labelStyle={styles.textSupporting}
            popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
            PopoverComponent={sortOrderPopover}
        />
    );
}

export default InsightsSortOrderControl;
