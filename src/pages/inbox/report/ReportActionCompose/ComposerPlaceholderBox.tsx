/**
 * A static copy of the composer's input box: the same box and icons as ComposerBox with the action button, emoji picker
 * and send button around the input, without any of their hooks, Onyx reads or handlers. It stands in for a composer that
 * isn't mounted yet, and the caller draws the input's hint in the middle.
 *
 * If the real composer box changes its layout or icon set, update this copy to match.
 */
import Icon from '@components/Icon';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {PropsWithChildren} from 'react';

import React from 'react';
import {View} from 'react-native';

function ComposerPlaceholderBox({children}: PropsWithChildren) {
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
            {children}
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
