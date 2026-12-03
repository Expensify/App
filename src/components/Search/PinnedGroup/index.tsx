/** Holds the checkbox and left-pinned columns still while other columns scroll beneath. */
import {PINNED_GROUP_DATA_SET, PINNED_START_EDGE_OPACITY_VARIABLE} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {usePinnedGroupBackground, useShouldHoldPins} from '@components/Search/PinnedColumnsContext';

import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import variables from '@styles/variables';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import type PinnedGroupProps from './types';

/**
 * Above the row's other cells. Every View has `z-index: 0` on web, so it stays below the sticky header.
 * Gap matches the group's basis.
 */
const PINNED_GROUP_STYLE = toViewStyle({position: 'sticky', left: 0, zIndex: 1, gap: variables.searchTableColumnGap});

/** Shadow that fades in once columns pass beneath. A `div`, since React Native's styles have no `clipPath` or `var()` opacity. */
function getPinnedShadowStyle(shadow: string, transition: string | undefined): React.CSSProperties {
    return {
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        boxShadow: shadow,
        opacity: `var(${PINNED_START_EDGE_OPACITY_VARIABLE}, 0)`,
        transition,
        // Only on the right, over the scrolling columns.
        clipPath: 'inset(0 -100% 0 0)',
    };
}

function PinnedGroup({edgeInset, style, children}: PinnedGroupProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const shouldHoldPins = useShouldHoldPins();
    const rowBackgroundColor = usePinnedGroupBackground();

    if (!shouldHoldPins) {
        return children;
    }

    // Covers the row's padding so nothing shows past its left edge.
    const edgeStyle: StyleProp<ViewStyle> = {marginLeft: -edgeInset, paddingLeft: edgeInset};

    return (
        <View
            style={[
                styles.flexRow,
                styles.alignSelfStretch,
                PINNED_GROUP_STYLE,
                edgeStyle,
                // The header has no row background, so it gets the header's.
                StyleUtils.getBackgroundColorStyle(rowBackgroundColor ?? theme.highlightBG),
                style,
            ]}
            dataSet={PINNED_GROUP_DATA_SET}
        >
            {children}
            <div
                aria-hidden
                style={getPinnedShadowStyle(theme.shadow, styles.easeInOpacityTransition.transition)}
            />
            {/* Right border, shown as soon as a column is pinned. */}
            <View
                aria-hidden
                style={[StyleSheet.absoluteFill, styles.pointerEventsNone, styles.borderRight]}
            />
        </View>
    );
}

export default PinnedGroup;
