/**
 * The title of a row in a tab's sidebar (Account, Workspaces, Domains). It is bold like other menu rows, and with the
 * flat navigation bar it takes the bar's label look instead: regular weight and muted unless the row is selected,
 * full color while hovered.
 */
import BaseMenuItemPrimaryText from '@components/MenuItem/leaves/content/base/BaseMenuItemPrimaryText';
import {useMenuItemConfig, useMenuItemInteraction} from '@components/MenuItem/MenuItemContext';
import useFlatNavSidebarRowProps from '@components/Navigation/FlatNavigationBar/useFlatNavSidebarRowProps';

import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';

type SidebarRowTitleProps = {
    children: string;
};

function SidebarRowTitle({children}: SidebarRowTitleProps) {
    const styles = useThemeStyles();
    const getFlatNavRowProps = useFlatNavSidebarRowProps();
    // The sidebar marks the row of the open page as focused
    const {isFocused} = useMenuItemConfig();
    const {isHovered} = useMenuItemInteraction();
    const {shouldShowBasicTitle, titleStyle, hoveredTitleStyle} = getFlatNavRowProps(isFocused);

    return (
        <BaseMenuItemPrimaryText
            slot="top"
            style={[!shouldShowBasicTitle && styles.textStrong, titleStyle, isHovered && hoveredTitleStyle]}
        >
            {children}
        </BaseMenuItemPrimaryText>
    );
}

export default SidebarRowTitle;
