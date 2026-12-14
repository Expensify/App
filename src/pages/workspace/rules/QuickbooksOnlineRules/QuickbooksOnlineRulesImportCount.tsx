/** A count on the review screen of the QuickBooks Online rules import */
import Icon from '@components/Icon';
import Text from '@components/Text';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';
import {View} from 'react-native';

type QuickbooksOnlineRulesImportCountProps = {
    /** Shown in the icon color rather than a success or danger one, since nothing has been imported yet */
    icon: IconAsset;

    /** The count, worded as a sentence */
    text: string;
};

function QuickbooksOnlineRulesImportCount({icon, text}: QuickbooksOnlineRulesImportCountProps) {
    const styles = useThemeStyles();
    const theme = useTheme();

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
            <Icon
                src={icon}
                fill={theme.icon}
            />
            <Text
                variant="textStrong"
                style={styles.flexShrink1}
            >
                {text}
            </Text>
        </View>
    );
}

export default QuickbooksOnlineRulesImportCount;
