import FormHelpMessage from '@components/FormHelpMessage';

import useThemeStyles from '@hooks/useThemeStyles';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type AccountingErrorRowProps = {
    /** The error to show */
    message: string | React.ReactNode;

    /** The action that fixes the error, shown to the right of the message */
    children?: React.ReactNode;

    style?: StyleProp<ViewStyle>;
};

/**
 * Shows an accounting error with an optional action on the same row.
 */
function AccountingErrorRow({message, children, style}: AccountingErrorRowProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, style]}>
            <FormHelpMessage
                isError
                message={message}
                style={styles.flex1}
            />
            {children}
        </View>
    );
}

export default AccountingErrorRow;
