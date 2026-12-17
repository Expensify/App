/** The controls row of the Insights dashboard on mobile, which has no Export because the export is a desktop feature. */
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsFilterControlsRow from './InsightsFilterControlsRow';
import InsightsFiltersIconButton from './InsightsFiltersIconButton';

type InsightsMobileControlsProps = InsightsFilterControlsProps;

/** Chips that don't fit wrap to a second row, with Reset after the last one, and the Filters icon stays at the right. */
function InsightsMobileControls({filters, defaultFilters, onChange, isPolicyAvailable}: InsightsMobileControlsProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();

    // The Filters icon is 40px tall and a chip 28px, so the chips drop by half the difference to center their first row on the icon.
    return (
        <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsStart, styles.gap2, styles.pb5, pageGutter]}>
            <InsightsFilterControlsRow
                filters={filters}
                defaultFilters={defaultFilters}
                onChange={onChange}
                isPolicyAvailable={isPolicyAvailable}
                chipsStyle={styles.pt1half}
            >
                <InsightsFiltersIconButton
                    filters={filters}
                    defaultFilters={defaultFilters}
                    onChange={onChange}
                    isPolicyAvailable={isPolicyAvailable}
                />
            </InsightsFilterControlsRow>
        </View>
    );
}

export default InsightsMobileControls;
