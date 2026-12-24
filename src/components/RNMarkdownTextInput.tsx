import useInputFSClass from '@hooks/useInputFSClass';
import useLandscapeOnBlurProxy from '@hooks/useLandscapeOnBlurProxy';
import useShortMentionsList from '@hooks/useShortMentionsList';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import toggleSelectionFormat from '@libs/FormatSelectionUtils';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import isHTMLElement from '@libs/isHTMLElement';
import {parseExpensiMarkWithShortMentions} from '@libs/ParsingUtils';

import CONST from '@src/CONST';

import type {MarkdownTextInputProps} from '@expensify/react-native-live-markdown';
import type {ForwardedRef} from 'react';

import {MarkdownTextInput} from '@expensify/react-native-live-markdown';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';
import Animated from 'react-native-reanimated';

// Convert the underlying TextInput into an Animated component so that we can take an animated ref and pass it to a worklet
const AnimatedMarkdownTextInput = Animated.createAnimatedComponent(MarkdownTextInput);

type AnimatedMarkdownTextInputRef = typeof AnimatedMarkdownTextInput & MarkdownTextInput & HTMLInputElement;

// Make the parser prop optional for this component because we are always defaulting to `parseExpensiMark`
type RNMarkdownTextInputWithRefProps = Omit<MarkdownTextInputProps, 'parser'> &
    ForwardedFSClassProps & {
        parser?: MarkdownTextInputProps['parser'];
        ref?: ForwardedRef<AnimatedMarkdownTextInputRef>;
    };

function RNMarkdownTextInputWithRef({maxLength, parser, ref, forwardedFSClass, ...props}: RNMarkdownTextInputWithRefProps) {
    const theme = useTheme();
    const fsClass = useInputFSClass(forwardedFSClass, props);
    const styles = useThemeStyles();

    const {availableLoginsList, currentUserMentions} = useShortMentionsList();
    const inputRef = useRef<AnimatedMarkdownTextInputRef>(null);

    // Expose the ref to the parent component
    React.useImperativeHandle<AnimatedMarkdownTextInputRef | null, AnimatedMarkdownTextInputRef | null>(ref, () => inputRef.current);

    const handleBlur = useLandscapeOnBlurProxy(inputRef, props.onBlur);

    // Check if the cursor is at the end of the text
    const isCursorAtEnd = props.selection && props.selection.start === props.value?.length;

    // Automatically scroll to the end if the cursor was at the end after value changes
    useEffect(() => {
        if (!inputRef.current || !isCursorAtEnd) {
            return;
        }

        // Only the web input is an HTML element with a writable scroll position; on native, scrollTop is read-only.
        if (isHTMLElement(inputRef.current)) {
            const element: HTMLElement = inputRef.current;
            element.scrollTop = element.scrollHeight;
        }
    }, [props.value, isCursorAtEnd]);

    // The parser runs on the locked Live Markdown runtime, so reading a SharedValue here can deadlock the app.
    const defaultParser = (text: string) => {
        'worklet';

        return parseExpensiMarkWithShortMentions(text, availableLoginsList, currentUserMentions);
    };

    return (
        // We need this wrapper view in order to apply Fullstory masking since the Markdown input
        // only pass down specific props on Web. The 'display: "contents"' style is also applied
        // so the View won't interfere with the layout tree.
        <View
            style={styles.dContents}
            fsClass={fsClass}
        >
            <AnimatedMarkdownTextInput
                allowFontScaling={false}
                textBreakStrategy="simple"
                keyboardAppearance={theme.colorScheme}
                parser={parser ?? defaultParser}
                ref={inputRef}
                formatSelection={toggleSelectionFormat}
                // eslint-disable-next-line react/forbid-component-props
                fsClass={fsClass}
                // On web, FullStory's input rules only match a class on the editable element itself, not on the wrapper
                className={fsClass}
                {...props}
                /**
                 * If maxLength is not set, we should set it to CONST.MAX_COMMENT_LENGTH + 1, to avoid parsing markdown for large text
                 */
                maxLength={maxLength ?? CONST.MAX_COMMENT_LENGTH + 1}
                onBlur={handleBlur}
            />
        </View>
    );
}

export default RNMarkdownTextInputWithRef;
export type {AnimatedMarkdownTextInputRef};
