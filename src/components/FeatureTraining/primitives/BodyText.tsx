import useHasFixedWidth from '@components/FeatureTraining/hooks/useHasFixedWidth';

import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type BodyTextProps = {
    children?: ReactNode;

    /** Style applied to the text container */
    style?: StyleProp<ViewStyle>;
};

function BodyText({children, style}: BodyTextProps) {
    const styles = useThemeStyles();
    const hasFixedWidth = useHasFixedWidth();

    return <View style={[hasFixedWidth ? [styles.gap1, styles.mb8] : [styles.mb10], style]}>{children}</View>;
}

BodyText.displayName = 'FeatureTraining.BodyText';

export default BodyText;
