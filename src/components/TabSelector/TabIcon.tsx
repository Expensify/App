import Icon from '@components/Icon';

import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';

// eslint-disable-next-line no-restricted-imports
import type {Animated} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import type {TabSwipeState} from './types';

import TabStateLayer from './TabStateLayer';

type TabIconProps = {
    /** Icon to display on tab */
    icon?: IconAsset;

    /** Animated opacity value while the icon is in inactive state */
    inactiveOpacity?: number | Animated.AnimatedInterpolation<number>;

    /** Animated opacity value while the icon is in active state */
    activeOpacity?: number | Animated.AnimatedInterpolation<number>;

    swipe?: TabSwipeState;
};

function TabIcon({icon, activeOpacity = 0, inactiveOpacity = 1, swipe}: TabIconProps) {
    const theme = useTheme();
    return (
        <View>
            {!!icon && (
                <>
                    <TabStateLayer
                        isSelectedLook={false}
                        opacity={inactiveOpacity}
                        swipe={swipe}
                    >
                        <Icon
                            src={icon}
                            fill={theme.icon}
                            size={CONST.ICON_SIZE.SMALL}
                        />
                    </TabStateLayer>
                    <TabStateLayer
                        isSelectedLook
                        opacity={activeOpacity}
                        swipe={swipe}
                        style={StyleSheet.absoluteFill}
                    >
                        <Icon
                            src={icon}
                            fill={theme.iconMenu}
                            size={CONST.ICON_SIZE.SMALL}
                        />
                    </TabStateLayer>
                </>
            )}
        </View>
    );
}

export default TabIcon;
