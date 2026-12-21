import FormHelpMessage from '@components/FormHelpMessage';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

type ViolationMessageListProps = {
    messages: string[];

    /** Replaces the list's own margins, for a row that places it beside a button */
    style?: StyleProp<ViewStyle>;
};

/**
 * The violation messages above a fix that has no field of its own to show them under, such as a button or a read-only note.
 * They use the same message as the errors under the card's fields, so both look alike.
 */
function ViolationMessageList({messages, style}: ViolationMessageListProps) {
    const styles = useThemeStyles();
    return (
        <FormHelpMessage
            message={messages.join('\n')}
            size={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
            style={style ?? [styles.mh4, styles.mt2, styles.mb2]}
        />
    );
}

export default ViolationMessageList;
