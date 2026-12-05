/** Spaces the bordered fields of a member profile group, which take no margin of their own */
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type MemberDetailsFieldListProps = {
    /** The fields */
    children: ReactNode;
};

function MemberDetailsFieldList({children}: MemberDetailsFieldListProps) {
    const styles = useThemeStyles();

    return <View style={[styles.ph5, styles.pv2, styles.gap4]}>{children}</View>;
}

export default MemberDetailsFieldList;
