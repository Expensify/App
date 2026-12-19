/**
 * A small bar showing how much of an Expensify Card's limit is spent, with the remaining limit in its tooltip.
 */
import Tooltip from '@components/Tooltip';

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

    tooltipText: string;

    /** Lets the stat anchor the same tooltip on the bar when it gets keyboard focus */
    ref?: Ref<HostInstance>;
};

function RemainingLimitBar({spentFraction, tooltipText, ref}: RemainingLimitBarProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();

    const clamped = Math.min(Math.max(spentFraction, 0), 1);
    const fillColor = spentFraction >= 1 ? theme.danger : theme.success;

    return (
        <Tooltip text={tooltipText}>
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
        </Tooltip>
    );
}

export default RemainingLimitBar;
