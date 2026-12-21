import AccountAvatar from '@components/Avatar/connected/AccountAvatar';
import ReportAvatar from '@components/Avatar/connected/ReportAvatar';
import {useMenuItemInteraction} from '@components/MenuItem/MenuItemContext';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type QuickActionAvatarProps = {
    /** Account the quick action goes to, drawn when it is known */
    accountID?: number;

    /** Report the quick action goes to, drawn when there is no known account */
    reportID: string;
};

/** The small avatar at the end of the quick action row, showing who or where the action goes to */
function QuickActionAvatar({accountID, reportID}: QuickActionAvatarProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {isHovered} = useMenuItemInteraction();
    const hasAccount = !!accountID && accountID > 0;

    return (
        <View style={[styles.alignItemsCenter, styles.justifyContentCenter, styles.mrn2]}>
            {/* A known account renders straight from the personal details. Only the report-derived avatars need `ReportAvatar` */}
            {hasAccount ? (
                <AccountAvatar
                    accountID={accountID}
                    containerStyle={[styles.actionAvatar, styles.mr2]}
                    size={CONST.AVATAR_SIZE.SMALL}
                />
            ) : (
                <ReportAvatar
                    // The backdrop matches the row background, so the stacked avatars blend into it
                    backdropColor={isHovered ? theme.activeComponentBG : theme.componentBG}
                    singleAvatarContainerStyle={[styles.actionAvatar, styles.mr2]}
                    reportID={reportID}
                    size={CONST.AVATAR_SIZE.SMALL}
                />
            )}
        </View>
    );
}

export default QuickActionAvatar;
