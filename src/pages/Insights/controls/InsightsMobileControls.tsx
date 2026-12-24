/** The controls row of the Insights dashboard on mobile, which has no Export because the export is a desktop feature. */
import HorizontalSafeAreaContext, {HORIZONTAL_SAFE_AREA_PLACEMENT} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import ScrollView from '@components/ScrollView';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsFilterChips from './InsightsFilterChips';
import InsightsFiltersIconButton from './InsightsFiltersIconButton';

type InsightsMobileControlsProps = InsightsFilterControlsProps;

function InsightsMobileControls({filters, defaultFilters, onChange, isPolicyAvailable}: InsightsMobileControlsProps) {
    const styles = useThemeStyles();
    const {pageGutterMarginLeft, pageGutterRight} = useLayoutSpacing();

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2, styles.pb5, pageGutterMarginLeft]}>
            <InsightsFiltersIconButton
                filters={filters}
                defaultFilters={defaultFilters}
                onChange={onChange}
                isPolicyAvailable={isPolicyAvailable}
            />
            {/* Keep the scroll view from extending over the Filters button near a landscape inset. */}
            <HorizontalSafeAreaContext.Provider value={HORIZONTAL_SAFE_AREA_PLACEMENT.BOX}>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="always"
                    style={[styles.flex1, styles.mnw0, styles.alignSelfStretch]}
                    contentContainerStyle={[styles.alignItemsCenter, styles.gap2, pageGutterRight]}
                    testID="InsightsFilterChips"
                >
                    <InsightsFilterChips
                        filters={filters}
                        defaultFilters={defaultFilters}
                        onChange={onChange}
                        isPolicyAvailable={isPolicyAvailable}
                    />
                </ScrollView>
            </HorizontalSafeAreaContext.Provider>
        </View>
    );
}

export default InsightsMobileControls;
