import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';
import Icon from '@components/Icon';
import PulsingView from '@components/PulsingView';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import useReportFooterBottomSafeArea from '@pages/inbox/report/useReportFooterBottomSafeArea';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

/**
 * Lightweight visual replica of ReportActionCompose used as a placeholder
 * while deferring the real (heavy) composer during navigation transitions.
 * Renders the same container, icons, and placeholder text without any
 * functional hooks, Onyx connections, or event handlers.
 *
 * Source of truth: ReportActionCompose (same directory).
 * Mirrors: chatFooter, chatItemComposeBox, composerSizeButton (width/marginHorizontal),
 * textInputComposeSpacing, chatItemEmojiButton, chatItemSubmitButton,
 * chatItemComposeSecondaryRow, and icons [Plus, Emoji, Send].
 * If the real composer changes its layout or icon set, update this placeholder to match.
 */
function ComposerPlaceholder() {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Plus', 'Emoji', 'Send']);

    const {bottomSafeAreaPadding, bottomSafeAreaPaddingStyle} = useReportFooterBottomSafeArea();
    const wrapperStyle = [
        styles.chatFooter,
        {minHeight: CONST.CHAT_FOOTER_MIN_HEIGHT},
        isFloatingButtonGlassAvailable ? styles.chatFooterGlass(bottomSafeAreaPadding) : undefined,
        bottomSafeAreaPaddingStyle,
    ];

    const plusButtonStyle = [
        {flexBasis: (styles.composerSizeButton.width ?? 0) + (styles.composerSizeButton.marginHorizontal ?? 0) * 2},
        styles.flexGrow0,
        styles.flexShrink0,
        styles.justifyContentCenter,
        styles.alignItemsCenter,
    ];

    const textInputStyle = [styles.textInputComposeSpacing, {paddingVertical: 0}, isFloatingButtonGlassAvailable ? styles.chatItemComposeInputGlass : undefined];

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
            <View
                style={[styles.chatItemComposeBoxColor, styles.flexRow, styles.chatItemComposeBox, isFloatingButtonGlassAvailable && styles.chatItemComposeBoxGlass]}
                pointerEvents="none"
            >
                <FloatingButtonGlass
                    tintColor={theme.componentBG}
                    style={styles.chatItemComposeBoxGlass}
                    isInteractive={false}
                />
                <View style={plusButtonStyle}>
                    <Icon
                        src={icons.Plus}
                        fill={theme.icon}
                    />
                </View>
                <View style={textInputStyle}>
                    <Text style={placeholderTextStyle}>{translate('reportActionCompose.writeSomething')}</Text>
                </View>
                <View style={[styles.chatItemEmojiButton, styles.justifyContentCenter]}>
                    <Icon
                        src={icons.Emoji}
                        fill={theme.icon}
                    />
                </View>
                <View style={[styles.chatItemSubmitButton]}>
                    <Icon
                        src={icons.Send}
                        fill={theme.icon}
                    />
                </View>
            </View>
            <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.chatItemComposeSecondaryRow]} />
        </PulsingView>
    );
}

export default ComposerPlaceholder;
