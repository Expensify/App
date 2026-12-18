import DotIndicatorMessage from '@components/DotIndicatorMessage';

import useThemeStyles from '@hooks/useThemeStyles';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

type ViolationMessageListProps = {
    messages: string[];

    /** Replaces the list's own margins, for a row that places it beside a button */
    style?: StyleProp<ViewStyle>;
};

/** The violation messages above a fix that has no field of its own to show them under, such as a button or a read-only note. */
function ViolationMessageList({messages, style}: ViolationMessageListProps) {
    const styles = useThemeStyles();
    return (
        <DotIndicatorMessage
            type="error"
            messages={Object.fromEntries(messages.map((message, index) => [index, message]))}
            style={style ?? [styles.mh4, styles.mv2]}
        />
    );
}

export default ViolationMessageList;
