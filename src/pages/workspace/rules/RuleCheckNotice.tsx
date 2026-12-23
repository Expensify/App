/**
 * Shows what Concierge found when it checked a rule, below the rule's input, and reads it to screen readers.
 */
import Text from '@components/Text';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

type RuleCheckNoticeProps = {
    /** What Concierge found */
    detail: string;

    /** A rule that Concierge quotes below the detail */
    quote?: string;
};

function RuleCheckNotice({detail, quote}: RuleCheckNoticeProps) {
    const styles = useThemeStyles();
    useAccessibilityAnnouncement(quote ? `${detail} ${quote}` : detail, true, {shouldAnnounceOnWeb: true, shouldAnnounceOnNative: true});

    return (
        <View style={styles.mt4}>
            <Text style={styles.textSupporting}>{detail}</Text>
            {!!quote && <Text style={styles.mt3}>{quote}</Text>}
        </View>
    );
}

export default RuleCheckNotice;
