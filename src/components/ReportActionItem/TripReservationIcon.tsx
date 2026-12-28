/** Keeps reservation icons the same size in trip details and chat previews. */
import Icon from '@components/Icon';

import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';

import variables from '@styles/variables';

import type IconAsset from '@src/types/utils/IconAsset';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type TripReservationIconProps = {
    src: IconAsset;
    style?: StyleProp<ViewStyle>;
};

function TripReservationIcon({src, style}: TripReservationIconProps) {
    const theme = useTheme();
    const StyleUtils = useStyleUtils();

    return (
        <View style={[StyleUtils.getTripReservationIconContainer(false), style]}>
            <Icon
                src={src}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
                fill={theme.icon}
            />
        </View>
    );
}

export default TripReservationIcon;
