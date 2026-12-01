/** The neutral plug artwork used for software without a branded accounting icon. */
import Icon from '@components/Icon';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

function AccountingSoftwareIcon() {
    const icons = useMemoizedLazyExpensifyIcons(['Connect']);
    const theme = useTheme();
    const styles = useThemeStyles();

    return (
        <View style={[styles.onboardingAccountingCustomIcon, styles.alignItemsCenter, styles.justifyContentCenter]}>
            <Icon
                src={icons.Connect}
                fill={theme.white}
                width={variables.iconSizeSmall}
                height={variables.iconSizeSmall}
            />
        </View>
    );
}

export default AccountingSoftwareIcon;
