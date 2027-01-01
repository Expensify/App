/** Dropdown picking what Biggest changes groups by. */
import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import INSIGHTS_CONTROL_ANCHOR_ALIGNMENT from '@pages/Insights/controls/insightsControls';
import InsightsGroupByPopup from '@pages/Insights/controls/InsightsGroupByPopup';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {InsightsBiggestChangesGroupBy} from '@src/types/onyx';

import React from 'react';

import type {InsightsBiggestChangesGroupByOption} from './getInsightsBiggestChangesGroupByOptions';

type InsightsBiggestChangesControlProps = {
    option: InsightsBiggestChangesGroupByOption;
    options: InsightsBiggestChangesGroupByOption[];
    onChange: (groupBy: InsightsBiggestChangesGroupBy) => void;
};

function InsightsBiggestChangesControl({option, options, onChange}: InsightsBiggestChangesControlProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const defaultGroupBy = options.at(0)?.groupBy ?? option.groupBy;
    const popover = ({closeOverlay}: PopoverComponentProps) => (
        <InsightsGroupByPopup
            optionGroups={[options.map(({groupBy, labelKey}) => ({value: groupBy, label: translate(labelKey)}))]}
            selectedValue={option.groupBy}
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
            label={translate(option.labelKey)}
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
