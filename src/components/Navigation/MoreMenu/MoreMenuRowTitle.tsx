import BaseMenuItemPrimaryText from '@components/MenuItem/leaves/content/base/BaseMenuItemPrimaryText';
import {useMenuItemInteraction} from '@components/MenuItem/MenuItemContext';

import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';

type MoreMenuRowTitleProps = {
    children: string;

    /** Whether the row opens the screen the user is on */
    isActive: boolean;
};

/** The title of a More menu row. It is bold on the active entry, as on the selected tab of the bar, and the other entries are muted until pressed */
function MoreMenuRowTitle({children, isActive}: MoreMenuRowTitleProps) {
    const styles = useThemeStyles();
    const {isPressed} = useMenuItemInteraction();

    return (
        <BaseMenuItemPrimaryText
            slot="top"
            style={[isActive && styles.textStrong, !isActive && !isPressed && styles.textSupporting]}
        >
            {children}
        </BaseMenuItemPrimaryText>
    );
}

export default MoreMenuRowTitle;
