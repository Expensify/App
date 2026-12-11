/** The default More menu item icon: the destination's icon with its status dot ringed in the row's background color. */
import IconWithStatusIndicator from '@components/Navigation/IconWithStatusIndicator';
import StatusIndicator from '@components/Navigation/StatusIndicator';

import variables from '@styles/variables';

import React from 'react';

import type MoreMenuItemIconProps from './types';

function BaseMoreMenuItemIcon({src, fill, indicatorColor, backgroundColor, testID}: MoreMenuItemIconProps) {
    return (
        <IconWithStatusIndicator
            src={src}
            fill={fill}
            size={variables.iconSizeNormal}
        >
            {!!indicatorColor && (
                <StatusIndicator
                    color={indicatorColor}
                    borderColor={backgroundColor}
                    testID={testID}
                />
            )}
        </IconWithStatusIndicator>
    );
}

export default BaseMoreMenuItemIcon;
