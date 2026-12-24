/** The desktop filter chips and actions share a row. */
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsFilterChips from './InsightsFilterChips';

type InsightsFilterControlsRowProps = InsightsFilterControlsProps & {
    /** The layout's Filters button and any other actions, such as Export */
    children: ReactNode;
};

/** Chips and Reset wrap on the left, and the actions the layout passes stay on the right. */
function InsightsFilterControlsRow({filters, defaultFilters, onChange, isPolicyAvailable, children}: InsightsFilterControlsRowProps) {
    const styles = useThemeStyles();

    return (
        <>
            <View style={[styles.flex1, styles.flexRow, styles.flexWrap, styles.alignItemsCenter, styles.gap2]}>
                <InsightsFilterChips
                    filters={filters}
                    defaultFilters={defaultFilters}
                    onChange={onChange}
                    isPolicyAvailable={isPolicyAvailable}
                />
            </View>
            <View style={[styles.flexRow, styles.flexShrink0, styles.alignItemsCenter, styles.gap2]}>{children}</View>
        </>
    );
}

export default InsightsFilterControlsRow;
