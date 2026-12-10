/** The controls row of the Insights dashboard on mobile, which has no Export because the export is a desktop feature. */
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsFilterControlsRow from './InsightsFilterControlsRow';

type InsightsMobileControlsProps = InsightsFilterControlsProps;

/** Chips that don't fit wrap to a second row, with Reset after the last one, and the Filters icon stays at the right. */
function InsightsMobileControls({filters, defaultFilters, onChange, isPolicyAvailable}: InsightsMobileControlsProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();

    return (
        <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsStart, styles.gap2, styles.pb5, pageGutter]}>
            <InsightsFilterControlsRow
                filters={filters}
                defaultFilters={defaultFilters}
                onChange={onChange}
                isPolicyAvailable={isPolicyAvailable}
                isIconOnly
            />
        </View>
    );
}

export default InsightsMobileControls;
