/** Keeps a card's height while its chart is still to be built, by laying out the children without showing them. */
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

function InsightsPendingPlot({children}: React.PropsWithChildren) {
    const styles = useThemeStyles();

    return (
        <View
            style={styles.opacity0}
            aria-hidden
            testID="InsightsPendingPlot"
        >
            {children}
        </View>
    );
}

export default InsightsPendingPlot;
