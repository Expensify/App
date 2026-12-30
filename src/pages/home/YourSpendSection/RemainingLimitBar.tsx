/**
 * A small bar showing how much of an Expensify Card's limit is spent. The card stat shows the remaining limit in a tooltip over it.
 */
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {Ref} from 'react';
import type {HostInstance} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type RemainingLimitBarProps = {
    /** Fraction of the limit that has been spent. Values past 1 mean the limit is exceeded. */
    spentFraction: number;

    /** Lets the stat anchor its remaining-limit tooltip on the bar */
    ref?: Ref<HostInstance>;
};

function RemainingLimitBar({spentFraction, ref}: RemainingLimitBarProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();

    const clamped = Math.min(Math.max(spentFraction, 0), 1);
    const fillColor = spentFraction >= 1 ? theme.danger : theme.success;

    return (
        <View
            ref={ref}
            testID="remaining-limit-bar"
            style={styles.homeSpendLimitBarTrack}
        >
            <View
                testID="remaining-limit-bar-fill"
                style={[styles.h100, StyleUtils.getWidthStyle(`${clamped * 100}%`), StyleUtils.getBackgroundColorStyle(fillColor)]}
            />
        </View>
    );
}

export default RemainingLimitBar;
