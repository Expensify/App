import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type InsightsDetailsSectionHeaderProps = {
    title: string;

    /** Content shown on the right, like a View all link or a control */
    children?: ReactNode;
};

/** Title row of a Details panel section, with optional content on the right. */
function InsightsDetailsSectionHeader({title, children}: InsightsDetailsSectionHeaderProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.p4, styles.borderBottom]}>
            <Text
                variant="label"
                style={styles.textSupporting}
            >
                {title}
            </Text>
            {children}
        </View>
    );
}

export default InsightsDetailsSectionHeader;
