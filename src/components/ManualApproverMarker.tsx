/**
 * The pencil on a member's pill in an approval workflow card when an admin set that member's approver by hand,
 * so the HR integration no longer keeps it in sync.
 */
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';

import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

import Icon from './Icon';
import Tooltip from './Tooltip';

type ManualApproverMarkerProps = {
    /** Display name of the member whose approver was set by hand */
    memberName: string;

    /** Display name of the HR integration that no longer syncs this member's approver */
    provider: string;
};

function ManualApproverMarker({memberName, provider}: ManualApproverMarkerProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Pencil']);
    const tooltip = translate('workflowsPage.manualApproverTooltip', {
        memberName: Str.isSMSLogin(memberName) ? formatPhoneNumber(memberName) : memberName,
        provider,
    });

    return (
        <Tooltip text={tooltip}>
            <View
                accessible
                role={CONST.ROLE.IMG}
                accessibilityLabel={tooltip}
            >
                <Icon
                    src={icons.Pencil}
                    fill={theme.icon}
                    size={CONST.ICON_SIZE.SMALL}
                />
            </View>
        </Tooltip>
    );
}

export default ManualApproverMarker;
