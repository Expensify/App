/**
 * The icon on a member's pill in an approval workflow card when an admin set that member's approver by hand,
 * so the HR integration no longer keeps it in sync. The pill itself shows the tooltip that explains it.
 */
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import Icon from './Icon';

type ManualApproverMarkerProps = {
    /** Read out by screen readers, since they can't see the pill's tooltip */
    accessibilityLabel: string;
};

function ManualApproverMarker({accessibilityLabel}: ManualApproverMarkerProps) {
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['UserPencil']);

    return (
        <View
            accessible
            role={CONST.ROLE.IMG}
            accessibilityLabel={accessibilityLabel}
        >
            <Icon
                src={icons.UserPencil}
                fill={theme.icon}
                size={CONST.ICON_SIZE.EXTRA_SMALL}
            />
        </View>
    );
}

export default ManualApproverMarker;
