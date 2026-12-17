import AccountNavigationAvatar from '@components/Avatar/AccountNavigationAvatar';
import getTabAccessibilityLabel from '@components/Navigation/NavigationTabBar/getTabAccessibilityLabel';
import TabBarLabel from '@components/Navigation/NavigationTabBar/TabBarLabel';
import useSignedInLinkRoute from '@components/Navigation/NavigationTabBar/useSignedInLinkRoute';
import {PressableWithFeedback} from '@components/Pressable';

import useAccountTabIndicatorStatus from '@hooks/useAccountTabIndicatorStatus';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type NavigationTabBarAvatarProps = {
    isSelected?: boolean;

    /** Function to call when the avatar is pressed */
    onPress: () => void | Promise<void>;

    /** Additional styles to add to the button */
    style?: StyleProp<ViewStyle>;
};

function NavigationTabBarAvatar({onPress, isSelected = false, style}: NavigationTabBarAvatarProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const {status} = useAccountTabIndicatorStatus();

    const accountAccessibilityState = {selected: isSelected};
    const getSignedInLinkRoute = useSignedInLinkRoute();
    const accountLinkRoute = getSignedInLinkRoute(ROUTES.SETTINGS);

    return (
        <PressableWithFeedback
            onPress={onPress}
            linkRoute={accountLinkRoute}
            accessibilityLabel={getTabAccessibilityLabel(`${translate('initialSettingsPage.account')}, ${translate('sidebarScreen.buttonMySettings')}`, !!status, translate)}
            role={CONST.ROLE.TAB}
            wrapperStyle={shouldUseNarrowLayout ? styles.navigationTabBarSlot : styles.flexShrink0}
            accessibilityState={accountAccessibilityState}
            aria-selected={accountAccessibilityState.selected}
            style={({hovered}) => [style, !shouldUseNarrowLayout && hovered && styles.navigationTabBarItemHovered]}
            sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.ACCOUNT}
        >
            {({hovered}) => (
                <View
                    style={[
                        styles.navigationTabBarItem,
                        shouldUseNarrowLayout && styles.navigationTabBarItemNarrow,
                        shouldUseNarrowLayout && isSelected && styles.navigationTabBarItemSelected,
                        isInLandscapeMode && [styles.flexRow, styles.gap1Half],
                    ]}
                >
                    <View style={!isInLandscapeMode && (shouldUseNarrowLayout ? styles.navigationTabBarAvatar : styles.tn0Half)}>
                        <AccountNavigationAvatar
                            // The floating bar marks the selected tab with a pill behind the whole item, so the
                            // avatar's own ring would double up on it. The side bar has no pill and keeps it.
                            isSelected={!shouldUseNarrowLayout && (isSelected || hovered)}
                            isHovered={hovered}
                            size={shouldUseNarrowLayout ? CONST.AVATAR_SIZE.X_SMALL : CONST.AVATAR_SIZE.SMALL}
                        />
                    </View>
                    <TabBarLabel
                        label={translate('initialSettingsPage.account')}
                        isSelected={isSelected}
                        numberOfLines={shouldUseNarrowLayout ? 1 : 2}
                        style={!isInLandscapeMode && (shouldUseNarrowLayout ? styles.mt1 : styles.mt0Half)}
                    />
                </View>
            )}
        </PressableWithFeedback>
    );
}

export default NavigationTabBarAvatar;
