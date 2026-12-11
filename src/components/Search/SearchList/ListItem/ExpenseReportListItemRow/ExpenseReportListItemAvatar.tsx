import DiagonalAvatars from '@components/Avatar/layouts/DiagonalAvatars';
import getAvatarLayout from '@components/Avatar/layouts/getAvatarLayout';
import SingleAvatar from '@components/Avatar/layouts/SingleAvatar';
import SubscriptAvatar from '@components/Avatar/layouts/SubscriptAvatar';
import useSearchListItemBackgroundColor from '@components/Search/hooks/useSearchListItemBackgroundColor';
import {useSearchColumnStyles} from '@components/Search/SearchColumnWidthsContext';
import type {ExpenseReportListItemType} from '@components/Search/SearchList/ListItem/types';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type ExpenseReportListItemAvatarProps = {
    item: ExpenseReportListItemType;
};

/** The report avatar cell of the wide (table) expense report row. */
function ExpenseReportListItemAvatar({item}: ExpenseReportListItemAvatarProps) {
    const StyleUtils = useStyleUtils();
    const styles = useThemeStyles();
    const getSearchColumnStyles = useSearchColumnStyles();

    const {isSelected} = useRowSelection(item.keyForList);
    const finalAvatarBorderColor = useSearchListItemBackgroundColor(isSelected, !!item.isDisabled);

    // Without a primary avatar there is nothing to anchor the row on, and compacting the array would promote the secondary avatar into the primary slot.
    if (!item.primaryAvatar) {
        return null;
    }

    const icons = item.secondaryAvatar ? [item.primaryAvatar, item.secondaryAvatar] : [item.primaryAvatar];
    const {layout, primaryIcon, secondaryIcon} = getAvatarLayout({icons, avatarType: item.avatarType});

    let avatarContent;
    if (layout === CONST.REPORT_ACTION_AVATARS.TYPE.SUBSCRIPT && primaryIcon && secondaryIcon) {
        avatarContent = (
            <SubscriptAvatar
                primaryAvatar={primaryIcon}
                secondaryAvatar={secondaryIcon}
                size={CONST.AVATAR_SIZE.SMALL}
                backdropColor={finalAvatarBorderColor}
            />
        );
    } else if (layout === CONST.REPORT_ACTION_AVATARS.TYPE.MULTIPLE_DIAGONAL) {
        avatarContent = (
            <DiagonalAvatars
                size={CONST.AVATAR_SIZE.SMALL}
                icons={icons}
                isInReportAction={false}
            />
        );
    } else {
        avatarContent = (
            <SingleAvatar
                avatar={item.primaryAvatar}
                size={CONST.AVATAR_SIZE.SMALL}
                containerStyles={StyleUtils.getContainerStyles(CONST.AVATAR_SIZE.SMALL)}
            />
        );
    }

    return (
        <View
            // Through the table's column styles, so a pinned Avatar column holds its cells too.
            style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.AVATAR), styles.alignItemsStretch, styles.userSelectNone]}
            dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
        >
            {avatarContent}
        </View>
    );
}

export default ExpenseReportListItemAvatar;
