/** The controls row of the Insights dashboard when the flat navigation bar is on. */
import useThemeStyles from '@hooks/useThemeStyles';

import type {InsightsCaptureRef} from '@pages/Insights/exportInsightsDashboard/types';

import React from 'react';
import {View} from 'react-native';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsCaptureControlsView from './InsightsCaptureControlsView';
import InsightsExportButton from './InsightsExportButton';
import InsightsFilterChips from './InsightsFilterChips';
import InsightsFiltersButton from './InsightsFiltersButton';

type InsightsFlatNavControlsProps = InsightsFilterControlsProps & {
    onExport: () => Promise<void>;
    isExportDisabled?: boolean;
    isExporting?: boolean;

    /** The element the exported image captures as the controls */
    captureRef?: InsightsCaptureRef;
};

/** The controls row of the flat navigation layout, laid out like Reports: chips and Reset on the left, Filters and Export on the right. */
function InsightsFlatNavControls({filters, defaultFilters, onChange, isPolicyAvailable, onExport, isExportDisabled = false, isExporting = false, captureRef}: InsightsFlatNavControlsProps) {
    const styles = useThemeStyles();

    return (
        <InsightsCaptureControlsView
            captureRef={captureRef}
            style={[styles.flex1, styles.flexRow, styles.justifyContentBetween, styles.alignItemsStart, styles.gap2]}
        >
            <View style={[styles.flex1, styles.flexRow, styles.flexWrap, styles.alignItemsCenter, styles.gap2]}>
                <InsightsFilterChips
                    filters={filters}
                    defaultFilters={defaultFilters}
                    onChange={onChange}
                    isPolicyAvailable={isPolicyAvailable}
                />
            </View>
            <View style={[styles.flexRow, styles.flexShrink0, styles.alignItemsCenter, styles.gap2]}>
                <InsightsFiltersButton
                    filters={filters}
                    defaultFilters={defaultFilters}
                    onChange={onChange}
                    isPolicyAvailable={isPolicyAvailable}
                />
                <InsightsExportButton
                    onExport={onExport}
                    isExportDisabled={isExportDisabled}
                    isExporting={isExporting}
                />
            </View>
        </InsightsCaptureControlsView>
    );
}

export default InsightsFlatNavControls;
