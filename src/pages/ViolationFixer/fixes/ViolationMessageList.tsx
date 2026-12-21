import FormHelpMessage from '@components/FormHelpMessage';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {PropsWithChildren} from 'react';

import React from 'react';
import {View} from 'react-native';

type ViolationMessageListProps = PropsWithChildren<{
    messages: string[];
}>;

/**
 * The violation messages above a fix that has no field of its own to show them under, such as a button or a read-only note.
 * They use the same message as the errors under the card's fields, so both look alike. A fix whose action is one button
 * passes it as children, and the button sits at the end of the messages' row.
 */
function ViolationMessageList({messages, children}: ViolationMessageListProps) {
    const styles = useThemeStyles();
    const message = (
        <FormHelpMessage
            message={messages.join('\n')}
            size={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
            style={children ? [styles.flex1, styles.mt0, styles.mb0] : [styles.mh4, styles.mt2, styles.mb2]}
        />
    );
    if (!children) {
        return message;
    }
    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.mh4, styles.mv2, styles.gap3]}>
            {message}
            {children}
        </View>
    );
}

export default ViolationMessageList;
