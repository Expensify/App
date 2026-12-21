import Icon from '@components/Icon';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

type ComposerPlaceholderBoxProps = {
    /** Hint shown in the input. Left out where the real composer will pick a different hint, so no text changes when it mounts. */
    placeholder?: string;
};

/**
 * A static copy of the composer's input box: the same box and icons as ComposerBox with the action button, input,
 * emoji picker and send button, without any of their hooks, Onyx reads or handlers. It stands in for a composer that
 * isn't mounted yet.
 *
 * If the real composer box changes its layout or icon set, update this copy to match.
 */
function ComposerPlaceholderBox({placeholder}: ComposerPlaceholderBoxProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Plus', 'Emoji', 'Send']);

    const plusButtonStyle = [
        {flexBasis: (styles.composerSizeButton.width ?? 0) + (styles.composerSizeButton.marginHorizontal ?? 0) * 2},
        styles.flexGrow0,
        styles.flexShrink0,
        styles.justifyContentCenter,
        styles.alignItemsCenter,
    ];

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
        <View
            style={[styles.chatItemComposeBoxColor, styles.flexRow, styles.chatItemComposeBox]}
            pointerEvents="none"
        >
            <View style={plusButtonStyle}>
                <Icon
                    src={icons.Plus}
                    fill={theme.icon}
                />
            </View>
            <View style={textInputStyle}>{!!placeholder && <Text style={placeholderTextStyle}>{placeholder}</Text>}</View>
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
    );
}

export default ComposerPlaceholderBox;
