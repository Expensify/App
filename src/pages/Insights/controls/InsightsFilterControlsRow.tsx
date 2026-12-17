/** The chips shared by every Insights controls layout, with the layout's own Filters button and extra actions on the right. */
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsFilterChips from './InsightsFilterChips';

type InsightsFilterControlsRowProps = InsightsFilterControlsProps & {
    /** Extra style of the chips, which lets a layout align them with its actions */
    chipsStyle?: StyleProp<ViewStyle>;

    /** The layout's Filters button and any other actions, such as Export */
    children: ReactNode;
};

/** Chips and Reset wrap on the left, and the actions the layout passes stay on the right. */
function InsightsFilterControlsRow({filters, defaultFilters, onChange, isPolicyAvailable, chipsStyle, children}: InsightsFilterControlsRowProps) {
    const styles = useThemeStyles();

    return (
        <>
            <View style={[styles.flex1, styles.flexRow, styles.flexWrap, styles.alignItemsCenter, styles.gap2, chipsStyle]}>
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
