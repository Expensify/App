import PulsingView from '@components/PulsingView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import ComposerPlaceholderBox from './ComposerPlaceholderBox';

/**
 * Lightweight visual replica of ReportActionCompose used as a placeholder
 * while deferring the real (heavy) composer during navigation transitions.
 * Renders the same container, icons, and placeholder text without any
 * functional hooks, Onyx connections, or event handlers.
 *
 * Source of truth: ReportActionCompose (same directory).
 * Mirrors: chatFooter and chatItemComposeSecondaryRow around the composer box, which ComposerPlaceholderBox copies, and
 * textInputComposeSpacing for the hint.
 * If the real composer changes its layout or icon set, update this placeholder to match.
 */
function ComposerPlaceholder() {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const wrapperStyle = [styles.chatFooter, {minHeight: CONST.CHAT_FOOTER_MIN_HEIGHT}];

    const textInputStyle = [styles.textInputComposeSpacing, {paddingVertical: 0}];

    const placeholderTextStyle = [
        styles.textNormal,
        {
            color: theme.placeholderText,
            lineHeight: styles.textInputCompose.lineHeight,
            paddingRight: variables.avatarChatSpacing,
            paddingLeft: variables.composerTextInputPaddingLeft,
            alignSelf: 'center' as const,
        },
    ];

    return (
        <PulsingView
            shouldPulse
            wrapperStyle={wrapperStyle}
        >
            <ComposerPlaceholderBox>
                <View style={textInputStyle}>
                    <Text style={placeholderTextStyle}>{translate('reportActionCompose.writeSomething')}</Text>
                </View>
            </ComposerPlaceholderBox>
            <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.chatItemComposeSecondaryRow]} />
        </PulsingView>
    );
}

export default ComposerPlaceholder;
