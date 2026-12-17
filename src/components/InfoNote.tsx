import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import Icon from './Icon';
import Text from './Text';

/** A short note in supporting text next to an info icon */

type InfoNoteProps = {
    text: string;

    /** Spacing around the note, which depends on where it's shown */
    style?: StyleProp<ViewStyle>;
};

function InfoNote({text, style}: InfoNoteProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Info']);

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, style]}>
            <Icon
                src={icons.Info}
                fill={theme.icon}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
            <Text style={[styles.textLabelSupporting, styles.flex1]}>{text}</Text>
        </View>
    );
}

export default InfoNote;
