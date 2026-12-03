/** Shared section heading layout for the Spend and workspace sidebars. */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';
import {View} from 'react-native';

function NavigationSectionHeader({children}: ChildrenProps) {
    const styles = useThemeStyles();
    return <View style={[styles.flexRow, styles.searchTypeMenuAccordionPadding, styles.gap2, styles.alignItemsCenter, styles.br2]}>{children}</View>;
}

function NavigationSectionHeaderTitle({children}: ChildrenProps) {
    const styles = useThemeStyles();
    return (
        <Text
            style={styles.mutedNormalTextLabel}
            accessibilityRole={CONST.ROLE.HEADER}
            numberOfLines={1}
        >
            {children}
        </Text>
    );
}

NavigationSectionHeader.Title = NavigationSectionHeaderTitle;

export default NavigationSectionHeader;
