/** Names a Handled by row's source with its icon. */
import Icon from '@components/Icon';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

type InsightsHandledBySourceIcon = 'Users' | 'Bolt' | 'Bot';

type InsightsHandledBySourceProps = {
    label: string;
    iconName: InsightsHandledBySourceIcon;

    /** Draws the icon green and the label bold, for a setup row that invites the admin to add the source */
    isSetup?: boolean;
};

function InsightsHandledBySource({label, iconName, isSetup = false}: InsightsHandledBySourceProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Users', 'Bolt', 'Bot']);

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.mnw0]}>
            <Icon
                src={icons[iconName]}
                fill={isSetup ? theme.iconSuccessFill : theme.icon}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
            <Text style={[styles.flexShrink1, styles.breakWord, isSetup && styles.textStrong]}>{label}</Text>
        </View>
    );
}

export default InsightsHandledBySource;
export type {InsightsHandledBySourceIcon};
