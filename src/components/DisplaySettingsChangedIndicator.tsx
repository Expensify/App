/**
 * Green dot on the Display icon button, shown when a display setting is changed.
 */
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

type DisplaySettingsChangedIndicatorProps = {
    /**  Whether it's on the small icon button used at the medium breakpoint */
    isCompact: boolean;
};

function DisplaySettingsChangedIndicator({isCompact}: DisplaySettingsChangedIndicatorProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    return (
        <View
            testID="DisplaySettingsChangedIndicator"
            style={[
                styles.statusIndicator,
                styles.searchDisplayIndicator,
                isCompact && styles.searchDisplayIndicatorSmall,
                isCompact && StyleUtils.getBackgroundColorStyle(theme.buttonDefaultBG),
            ]}
        >
            <View
                testID="DisplaySettingsChangedIndicatorDot"
                style={[styles.searchDisplayIndicatorDot, isCompact && styles.searchDisplayIndicatorDotSmall]}
            />
        </View>
    );
}

export default DisplaySettingsChangedIndicator;
