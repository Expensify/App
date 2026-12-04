import {useEnvironmentActions} from '@components/EnvironmentContextProvider';
import Text from '@components/Text';
import ZeroWidthView from '@components/ZeroWidthView';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {wrapAttachmentAnchorsInBlocks} from '@libs/AttachmentAnchorUtils';
import convertDashLinesToLists from '@libs/convertDashLinesToLists';
import convertToLTR from '@libs/convertToLTR';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {containsOnlyCustomEmoji as containsOnlyCustomEmojiUtil, containsOnlyEmojis as containsOnlyEmojisUtil, splitTextWithEmojis} from '@libs/EmojiUtils';
import hydrateEmojiHtml from '@libs/hydrateEmojiHtml';
import normalizeChatBlockSpacing from '@libs/normalizeChatBlockSpacing';
import Parser from '@libs/Parser';
import {getHtmlWithAttachmentID, getTextFromHtml} from '@libs/ReportActionsUtils';
import {buildMentionedRoomPlaceholderMap} from '@libs/ReportIDToNameMapUtils';
import useSendMessageSpanMarks from '@libs/telemetry/useSendMessageSpanMarks';

import {fontScale} from '@styles/typography';

import CONST from '@src/CONST';
import type {OriginalMessageSource} from '@src/types/onyx/OriginalMessage';
import type {Message} from '@src/types/onyx/ReportAction';

import type {StyleProp, TextStyle} from 'react-native';

import {Str} from 'expensify-common';
import isEmpty from 'lodash/isEmpty';
import {View} from 'react-native';

import RenderCommentHTML from './RenderCommentHTML';
import shouldRenderAsText from './shouldRenderAsText';
import TextWithEmojiFragment from './TextWithEmojiFragment';

type TextCommentFragmentProps = {
    /** The reportAction's source */
    source: OriginalMessageSource;

    reportActionID?: string;
    fragment: Message | undefined;

    /** Should this message fragment be styled as deleted? */
    styleAsDeleted: boolean;

    /** Should this message fragment be styled as muted */
    styleAsMuted?: boolean;

    /** Should the comment have the appearance of being grouped with the previous comment? */
    displayAsGroup: boolean;

    /** Additional styles to add after local styles. */
    style: StyleProp<TextStyle>;

    /** Text of an IOU report action */
    iouMessage?: string;

    /** Whether Concierge sent this message */
    isFromConcierge?: boolean;
};

function TextCommentFragment({
    fragment,
    styleAsDeleted,
    reportActionID,
    styleAsMuted = false,
    source,
    style,
    displayAsGroup,
    iouMessage = '',
    isFromConcierge = false,
}: TextCommentFragmentProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {html = ''} = fragment ?? {};
    // `text` only feeds the emoji checks and the plain-text branch, which is never taken when the HTML has a room mention,
    // so a placeholder name keeps the emoji checks right without subscribing every comment to the report collection.
    const text = getTextFromHtml(html, undefined, buildMentionedRoomPlaceholderMap(html));
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {adjustExpensifyLinksForEnv} = useEnvironmentActions();

    const message = isEmpty(iouMessage) ? text : iouMessage;

    const processedTextArray = splitTextWithEmojis(message);

    const endSendMessageVisibleSpanOnLayout = useSendMessageSpanMarks(reportActionID);

    // If the only difference between fragment.text and fragment.html is <br /> tags and emoji tag
    // on native, we render it as text, not as html
    // on other device, only render it as text if the only difference is <br /> tag
    const containsOnlyEmojis = containsOnlyEmojisUtil(text ?? '');
    const containsOnlyCustomEmoji = containsOnlyCustomEmojiUtil(text);
    const containsEmojis = CONST.REGEX.EMOJIS.test(text ?? '');
    // Concierge replies are long and structured, so they get real lists and even paragraph spacing. Messages people type keep their spacing and hyphens as written.
    const displayHtml = isFromConcierge ? normalizeChatBlockSpacing(convertDashLinesToLists(html)) : html;

    if ((!shouldRenderAsText(html, text ?? '') || displayHtml !== html) && !(containsOnlyEmojis && styleAsDeleted)) {
        const editedTag = fragment?.isEdited ? `<edited ${styleAsDeleted ? 'deleted' : ''}></edited>` : '';
        // We need to replace the space at the beginning of each line with &nbsp;
        const escapedHtml = displayHtml.replaceAll(/(^|<br \/>)[ ]+/gm, (match: string, p1: string) => p1 + '&nbsp;'.repeat(match.length - p1.length));
        const htmlWithDeletedTag = styleAsDeleted ? `<del>${escapedHtml}</del>` : escapedHtml;

        let htmlContent = htmlWithDeletedTag;
        if (containsOnlyEmojis) {
            htmlContent = Str.replaceAll(htmlContent, '<emoji>', '<emoji islarge>');
        } else if (containsEmojis) {
            htmlContent = htmlWithDeletedTag;
            if (!htmlContent.includes('<emoji>')) {
                htmlContent = Parser.replace(htmlContent, {filterRules: ['emoji'], shouldEscapeText: false});
            }
            htmlContent = hydrateEmojiHtml(htmlContent);
        }

        let htmlWithTag = editedTag ? `${htmlContent}${editedTag}` : htmlContent;

        if (styleAsMuted) {
            htmlWithTag = `<muted-text>${htmlWithTag}<muted-text>`;
        }

        htmlWithTag = adjustExpensifyLinksForEnv(wrapAttachmentAnchorsInBlocks(getHtmlWithAttachmentID(htmlWithTag, reportActionID), reportActionID));

        return (
            <View onLayout={endSendMessageVisibleSpanOnLayout}>
                <RenderCommentHTML
                    containsOnlyEmojis={containsOnlyEmojis}
                    source={source}
                    html={htmlWithTag}
                />
            </View>
        );
    }

    return (
        <Text
            onLayout={endSendMessageVisibleSpanOnLayout}
            style={[
                containsOnlyEmojis && styles.onlyEmojisText,
                styles.ltr,
                style,
                !canUseTouchScreen() || !shouldUseNarrowLayout ? styles.userSelectText : styles.userSelectNone,
                styles.overflowVisible,
            ]}
        >
            <ZeroWidthView
                text={text}
                displayAsGroup={displayAsGroup}
            />
            {processedTextArray.length !== 0 && !containsOnlyEmojis ? (
                <TextWithEmojiFragment
                    message={message}
                    style={[styles.ltr, style, styleAsDeleted ? styles.offlineFeedbackDeleted : undefined, styleAsMuted ? styles.colorMuted : undefined]}
                />
            ) : (
                <Text
                    style={[
                        containsOnlyEmojis ? styles.onlyEmojisText : undefined,
                        styles.ltr,
                        style,
                        styleAsDeleted ? styles.offlineFeedbackDeleted : undefined,
                        styleAsMuted ? styles.colorMuted : undefined,
                        containsOnlyCustomEmoji && styles.customEmojiFont,
                    ]}
                >
                    {convertToLTR(message ?? '')}
                </Text>
            )}
            {!!fragment?.isEdited && (
                <>
                    <Text style={[containsOnlyEmojis && styles.onlyEmojisTextLineHeight]}> </Text>
                    <Text
                        fontSize={fontScale.micro}
                        color={theme.textSupporting}
                        style={[styles.editedLabelStyles, styleAsDeleted && styles.offlineFeedbackDeleted, style]}
                    >
                        {translate('reportActionCompose.edited')}
                    </Text>
                </>
            )}
        </Text>
    );
}

export default TextCommentFragment;
