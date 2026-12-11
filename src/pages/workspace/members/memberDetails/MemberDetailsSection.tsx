/** A titled group of rows on the member profile */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type MemberDetailsSectionProps = {
    /** Heading shown above the rows */
    title: string;

    /** The rows */
    children: ReactNode;
};

function MemberDetailsSection({title, children}: MemberDetailsSectionProps) {
    const styles = useThemeStyles();

    return (
        <View>
            <Text style={[styles.textLabel, styles.textStrong, styles.lh16, styles.ph5, styles.pt4, styles.pb2]}>{title}</Text>
            {children}
        </View>
    );
}

export default MemberDetailsSection;
