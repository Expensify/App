/**
 * The badge of a row in a tab's sidebar (Account, Workspaces), such as the Wallet balance or a "New" tag.
 */
import Badge from '@components/Badge';
import {useMenuItemAccessibilityLabel} from '@components/MenuItem/MenuItemAccessibilityContext';
import {useMenuItemConfig} from '@components/MenuItem/MenuItemContext';

import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';

type SidebarRowBadgeProps = {
    text: string;

    /** Whether the badge is green, as for a free trial */
    success?: boolean;

    /** Whether the badge uses the condensed layout */
    isCondensed?: boolean;
};

function SidebarRowBadge({text, success, isCondensed}: SidebarRowBadgeProps) {
    const styles = useThemeStyles();
    // The badge of the selected row takes a darker background, so it stands out from the row's highlight
    const {isFocused} = useMenuItemConfig();
    // The badge carries information, so the row reads it after its title
    useMenuItemAccessibilityLabel('trailing', text);

    return (
        <Badge
            text={text}
            success={success}
            isCondensed={isCondensed}
            badgeStyles={isFocused && !success && styles.badgeDefaultActive}
        />
    );
}

export default SidebarRowBadge;
