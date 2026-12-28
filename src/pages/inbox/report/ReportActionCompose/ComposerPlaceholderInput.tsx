/**
 * The hint of a static composer copy, drawn by the same markdown input as the real composer, for a copy that sits exactly
 * where the real composer replaces it. A text input places its hint differently from Text, and the markdown input
 * measures differently from a plain text input.
 */
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {MarkdownTextInput, parseExpensiMark} from '@expensify/react-native-live-markdown';
import React from 'react';
import {View} from 'react-native';

type ComposerPlaceholderInputProps = {
    /** Hint shown in the input. Left out where the real composer will pick a different hint, so no text changes when it mounts. */
    placeholder: string | undefined;
};

function ComposerPlaceholderInput({placeholder}: ComposerPlaceholderInputProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    return (
        <View style={StyleUtils.getContainerComposeStyles()}>
            {/* The copy has no text, so it parses with the library's parser instead of the one that reads mention data. */}
            {!!placeholder && (
                <MarkdownTextInput
                    editable={false}
                    multiline
                    allowFontScaling={false}
                    textBreakStrategy="simple"
                    parser={parseExpensiMark}
                    placeholder={placeholder}
                    placeholderTextColor={theme.placeholderText}
                    textAlignVertical="top"
                    style={[styles.textInputCompose, styles.textInputCollapseCompose]}
                />
            )}
        </View>
    );
}

export default ComposerPlaceholderInput;
