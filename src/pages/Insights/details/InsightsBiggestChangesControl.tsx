/** Dropdown picking what Biggest changes groups by. */
import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import INSIGHTS_CONTROL_ANCHOR_ALIGNMENT from '@pages/Insights/controls/insightsControls';
import InsightsGroupByPopup from '@pages/Insights/controls/InsightsGroupByPopup';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {InsightsBiggestChangesGroupBy, InsightsDashboardID} from '@src/types/onyx';

import React from 'react';

import getInsightsBiggestChangesGroupByOptions from './getInsightsBiggestChangesGroupByOptions';

type InsightsBiggestChangesControlProps = {
    dashboardID: InsightsDashboardID;
    groupBy: InsightsBiggestChangesGroupBy;
    options: InsightsBiggestChangesGroupBy[];
    onChange: (groupBy: InsightsBiggestChangesGroupBy) => void;
};

function InsightsBiggestChangesControl({dashboardID, groupBy, options, onChange}: InsightsBiggestChangesControlProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const groupByOptions = getInsightsBiggestChangesGroupByOptions(dashboardID);
    const defaultGroupBy = options.at(0) ?? groupBy;
    const getLabel = (value: InsightsBiggestChangesGroupBy) => {
        const labelKey = groupByOptions.find((option) => option.groupBy === value)?.labelKey;
        return labelKey ? translate(labelKey) : '';
    };
    const popover = ({closeOverlay}: PopoverComponentProps) => (
        <InsightsGroupByPopup
            optionGroups={[options.map((value) => ({value, label: getLabel(value)}))]}
            selectedValue={groupBy}
            defaultValue={defaultGroupBy}
            label={translate('insightsPage.biggestChanges')}
            resetSentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_RESET.BIGGEST_CHANGES}
            applySentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_APPLY.BIGGEST_CHANGES}
            closeOverlay={closeOverlay}
            onChange={onChange}
        />
    );

    return (
        <DropdownButton
            label={getLabel(groupBy)}
            value={null}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.DETAILS_BIGGEST_CHANGES_GROUP_BY}
            wrapperStyle={[styles.getWidgetHeaderButtonOverflowStyle(variables.componentSizeSmall), styles.flexShrink1]}
            innerStyles={styles.bgTransparent}
            hoverStyles={styles.widgetHeaderMenuButtonHovered}
            labelStyle={styles.textSupporting}
            popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
            PopoverComponent={popover}
        />
    );
}

export default InsightsBiggestChangesControl;
