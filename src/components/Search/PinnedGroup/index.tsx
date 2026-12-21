/** Holds the checkbox and left-pinned columns, or the right-pinned columns, still while other columns scroll beneath. */
import {getPinnedGroupEdgeStyle} from '@components/Search/pinnedCellStyles';
import {
    PINNED_END_EDGE_OPACITY_VARIABLE,
    PINNED_END_GROUP_DATA_SET,
    PINNED_GROUP_DATA_SET,
    PINNED_START_EDGE_OPACITY_VARIABLE,
} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {usePinnedGroupBackground, useShouldHoldPins} from '@components/Search/PinnedColumnsContext';

import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import type PinnedGroupProps from './types';

/**
 * Above the row's other cells. Every View has `z-index: 0` on web, so it stays below the sticky header.
 * Gap matches the group's basis.
 */
const PINNED_GROUP_STYLE = toViewStyle({position: 'sticky', left: 0, zIndex: 1, gap: variables.searchTableColumnGap});

const PINNED_END_GROUP_STYLE = toViewStyle({position: 'sticky', right: 0, zIndex: 1, gap: variables.searchTableColumnGap});

/** Shadow that fades in once columns pass beneath. A `div`, since React Native's styles have no `clipPath` or `var()` opacity. */
function getPinnedShadowStyle(shadow: string, transition: string | undefined, isEndGroup: boolean): React.CSSProperties {
    return {
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        boxShadow: shadow,
        opacity: `var(${isEndGroup ? PINNED_END_EDGE_OPACITY_VARIABLE : PINNED_START_EDGE_OPACITY_VARIABLE}, 0)`,
        transition,
        // Only on the side over the scrolling columns.
        clipPath: isEndGroup ? 'inset(0 0 0 -100%)' : 'inset(0 -100% 0 0)',
    };
}

function PinnedGroup({edgeInset, side = CONST.SEARCH.PINNED_COLUMN_SIDE.LEFT, isSelected, style, children}: PinnedGroupProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const shouldHoldPins = useShouldHoldPins(side);
    const backgroundColor = usePinnedGroupBackground();

    if (!shouldHoldPins) {
        return children;
    }

    const isEndGroup = side === CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT;

    // Covers the row's padding at the group's edge, so nothing shows past the row's end. The left group also keeps a gap after its last column.
    const edgeStyle: ViewStyle = isEndGroup ? {marginRight: -edgeInset, paddingRight: edgeInset} : getPinnedGroupEdgeStyle(edgeInset);

    return (
        <View
            style={[
                styles.flexRow,
                styles.alignSelfStretch,
                isEndGroup ? PINNED_END_GROUP_STYLE : PINNED_GROUP_STYLE,
                edgeStyle,
                !!backgroundColor && StyleUtils.getBackgroundColorStyle(backgroundColor),
                style,
            ]}
            dataSet={isEndGroup ? PINNED_END_GROUP_DATA_SET : PINNED_GROUP_DATA_SET}
        >
            {/* Border on the side facing the scrolling columns, shown as soon as a column is pinned. The left group's sits in the gap the group covers, clear of the last pinned column's content. Before the cells, so a pinned column's resize line draws over it. */}
            <View
                aria-hidden
                style={[StyleSheet.absoluteFill, styles.pointerEventsNone, isEndGroup ? styles.borderLeft : StyleUtils.getSelectedBorderRightStyle(isSelected)]}
            />
            {children}
            <div
                aria-hidden
                style={getPinnedShadowStyle(theme.shadow, styles.easeInOpacityTransition.transition, isEndGroup)}
            />
        </View>
    );
}

export default PinnedGroup;
