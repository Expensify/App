/** A saved search in the expanded Spend sidebar: its icon and name, with a three-dot menu to rename, share or delete it. */
import MenuItem from '@components/MenuItem';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';

import SavedSearchItemThreeDotMenu from './SavedSearchItemThreeDotMenu';

type SavedSearchListRowProps = {
    title: string;

    icon: IconAsset;

    /** Whether this saved search is the one open, which keeps the row highlighted */
    isFocused: boolean;

    /** Whether the saved search is being deleted, which greys the row out and turns off its menu */
    isDisabled: boolean;

    pendingAction: OnyxCommon.PendingAction | undefined;

    onPress: () => void;

    /** The rename, share and delete actions of the three-dot menu */
    overflowMenuItems: PopoverMenuItem[];

    /** Whether the link was just copied, which closes the menu shortly after */
    isCopied: boolean;
};

function SavedSearchListRow({title, icon, isFocused, isDisabled, pendingAction, onPress, overflowMenuItems, isCopied}: SavedSearchListRowProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    return (
        <OfflineWithFeedback pendingAction={pendingAction}>
            <MenuItem.Root
                onPress={onPress}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_MENU_ITEM}
                isFocused={isFocused}
                isDisabled={isDisabled}
                role={CONST.ROLE.TAB}
                accessibilityState={{selected: isFocused}}
                // The three-dot menu opens over the row, which would otherwise leave it stuck hovered
                shouldUseNativeHoverEvents
                style={[styles.sectionMenuItem(shouldUseNarrowLayout), styles.searchTypeMenuItemPadding, styles.alignItemsCenter]}
            >
                <MenuItem.Row>
                    <MenuItem.IconNarrow src={icon} />
                    <MenuItem.Content>
                        <MenuItem.Title>{title}</MenuItem.Title>
                    </MenuItem.Content>
                    <MenuItem.Trailing>
                        <SavedSearchItemThreeDotMenu
                            menuItems={overflowMenuItems}
                            isDisabledItem={isDisabled}
                            isCopied={isCopied}
                        />
                    </MenuItem.Trailing>
                </MenuItem.Row>
            </MenuItem.Root>
        </OfflineWithFeedback>
    );
}

export default SavedSearchListRow;
