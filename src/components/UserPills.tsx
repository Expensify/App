import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {AvatarSource} from '@libs/UserAvatarUtils';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, ViewStyle} from 'react-native';

import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

import PressableWithoutFeedback from './Pressable/PressableWithoutFeedback';
import Text from './Text';
import Tooltip from './Tooltip';
import UserPill from './UserPill';

type UserPillData = {
    avatar?: AvatarSource;
    displayName: string;
    accountID?: number;
    email?: string;
};

type UserPillDecoration = {
    /** Added to the pill's own style, such as an outline that sets it apart */
    style?: StyleProp<ViewStyle>;

    /** Shown when hovering anywhere on the pill, in place of the user details tooltip */
    tooltip?: string;

    /** Shown inside the pill after the name, such as an icon */
    accessory?: React.ReactNode;
};

type UserPillsProps = {
    users: UserPillData[];
    maxVisible?: number;
    isSelectable?: boolean;

    /** Changes how a user's pill looks, such as a border, an icon after the name or a tooltip that marks them. Return nothing to leave the pill plain. */
    getPillDecoration?: (user: UserPillData) => UserPillDecoration | undefined;

    /** Added to the style of the row of pills, such as a wider gap for pills whose decoration draws outside them */
    style?: StyleProp<ViewStyle>;
} & (
    | {onShowAllPress?: undefined; showAllSentryLabel?: undefined}
    | {
          /** When provided, the "+X more" text becomes its own tap target — bypasses any parent row's onPress. */
          onShowAllPress: () => void;
          /** Sentry label for the "+X more" pressable. */
          showAllSentryLabel: SentryLabel;
      }
);

const DEFAULT_MAX_VISIBLE = 6;

function UserPills({users, maxVisible = DEFAULT_MAX_VISIBLE, onShowAllPress, showAllSentryLabel, isSelectable = false, getPillDecoration, style}: UserPillsProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();

    // Show the extra pill instead of "+1 more" when only 1 would be hidden.
    const visibleUsers = users.length <= maxVisible + 1 ? users : users.slice(0, maxVisible);
    const hiddenCount = users.length - visibleUsers.length;
    const hiddenNames =
        hiddenCount > 0
            ? users
                  .slice(visibleUsers.length)
                  .map((u) => (Str.isSMSLogin(u.displayName) ? formatPhoneNumber(u.displayName) : u.displayName))
                  .join(', ')
            : '';

    return (
        <View style={[styles.flexRow, styles.flexWrap, styles.userPillsContainer, style]}>
            {visibleUsers.map((user) => {
                const hasRealAccountID = user.accountID !== undefined && user.accountID !== CONST.DEFAULT_NUMBER_ID;
                const decoration = getPillDecoration?.(user);
                return (
                    <UserPill
                        key={hasRealAccountID ? user.accountID : user.email || user.displayName}
                        avatar={user.avatar}
                        displayName={user.displayName}
                        accountID={user.accountID}
                        email={user.email}
                        isSelectable={isSelectable}
                        style={decoration?.style}
                        tooltip={decoration?.tooltip}
                    >
                        {decoration?.accessory}
                    </UserPill>
                );
            })}
            {hiddenCount > 0 && (
                <Tooltip text={hiddenNames}>
                    {onShowAllPress ? (
                        <PressableWithoutFeedback
                            onPress={onShowAllPress}
                            accessibilityRole="button"
                            accessibilityLabel={translate('common.plusMore', {count: hiddenCount})}
                            sentryLabel={showAllSentryLabel}
                            style={[styles.flexRow, styles.alignItemsCenter]}
                        >
                            <Text style={styles.userPillMoreText}>{translate('common.plusMore', {count: hiddenCount})}</Text>
                        </PressableWithoutFeedback>
                    ) : (
                        <View style={[styles.flexRow, styles.alignItemsCenter]}>
                            <Text style={styles.userPillMoreText}>{translate('common.plusMore', {count: hiddenCount})}</Text>
                        </View>
                    )}
                </Tooltip>
            )}
        </View>
    );
}

UserPills.displayName = 'UserPills';

export default UserPills;
export type {UserPillData, UserPillDecoration};
