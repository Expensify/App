import Badge from '@components/Badge';
import {useListItemContext} from '@components/SelectionList/ListItemContext';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

type MemberRightIconProps = {
    owner?: string;
    role?: string;
    login?: string;
    badgeStyles?: StyleProp<ViewStyle>;
};

export default function MemberRightIcon({role, owner, login, badgeStyles}: MemberRightIconProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {isFocusVisible} = useListItemContext();

    let badgeText = '';
    if (owner && owner === login) {
        badgeText = translate('common.owner');
    } else if (
        role === CONST.POLICY.ROLE.ADMIN ||
        role === CONST.POLICY.ROLE.AUDITOR ||
        role === CONST.POLICY.ROLE.GUEST ||
        role === CONST.POLICY.ROLE.CARD_ADMIN ||
        role === CONST.POLICY.ROLE.INTEGRATION_ADMIN ||
        role === CONST.POLICY.ROLE.PEOPLE_ADMIN ||
        role === CONST.POLICY.ROLE.PAYMENTS_ADMIN ||
        role === CONST.POLICY.ROLE.TRAVEL_ADMIN ||
        role === CONST.POLICY.ROLE.APPROVE_ONLY
    ) {
        badgeText = translate('workspace.common.roleName', role);
    } else if (role === CONST.POLICY.ROLE.EDITOR) {
        badgeText = translate('common.editor');
    }
    if (badgeText) {
        return (
            <Badge
                text={badgeText}
                badgeStyles={[isFocusVisible && styles.badgeDefaultActive, badgeStyles]}
            />
        );
    }
    return null;
}
