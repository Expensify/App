/** The chips and Filters button shared by every Insights controls layout, with the layout's own extra actions after the Filters button. */
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsFilterChips from './InsightsFilterChips';
import InsightsFiltersButton from './InsightsFiltersButton';

type InsightsFilterControlsRowProps = InsightsFilterControlsProps & {
    /** Shows the Filters button as an icon only, for layouts too narrow for its label */
    isIconOnly?: boolean;

    /** Actions shown after the Filters button, such as Export */
    children?: ReactNode;
};

/** Chips and Reset wrap on the left, and the Filters button with any extra actions stays on the right. */
function InsightsFilterControlsRow({filters, defaultFilters, onChange, isPolicyAvailable, isIconOnly, children}: InsightsFilterControlsRowProps) {
    const styles = useThemeStyles();

    // The icon-only Filters button is 40px tall and a chip 28px, so the chips drop by half the difference to center the first row on the icon.
    return (
        <>
            <View style={[styles.flex1, styles.flexRow, styles.flexWrap, styles.alignItemsCenter, styles.gap2, isIconOnly && styles.pt1half]}>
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
                    isIconOnly={isIconOnly}
                />
                {children}
            </View>
        </>
    );
}

export default InsightsFilterControlsRow;
