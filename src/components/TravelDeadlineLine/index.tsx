import Icon from '@components/Icon';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

/** A travel approval deadline line with its flag icon, as shown on booking cards and under the trip room header */

type TravelDeadlineLineProps = {
    /** The deadline copy to show */
    text: string;

    /** Spacing around the line, which depends on where it's shown */
    style?: StyleProp<ViewStyle>;
};

function TravelDeadlineLine({text, style}: TravelDeadlineLineProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Flag']);

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2, styles.ph5, style]}>
            <Icon
                src={expensifyIcons.Flag}
                width={variables.iconSizeSmall}
                height={variables.iconSizeSmall}
                fill={theme.icon}
            />
            <Text style={[styles.textLabelSupporting, styles.flex1]}>{text}</Text>
        </View>
    );
}

export default TravelDeadlineLine;
