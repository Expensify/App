/**
 * Section heading shared by the sidebars that group their rows, so the Spend and Workspace menus line their titles up the same way.
 */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';
import {View} from 'react-native';

function NavigationSectionHeader({children}: ChildrenProps) {
    const styles = useThemeStyles();

    return <View style={[styles.flexRow, styles.searchTypeMenuAccordionPadding, styles.gap2, styles.alignItemsCenter]}>{children}</View>;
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
