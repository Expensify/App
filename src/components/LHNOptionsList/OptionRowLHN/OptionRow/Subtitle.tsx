import Text from '@components/Text';

import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {containsCustomEmoji as containsCustomEmojiUtils, containsOnlyCustomEmoji} from '@libs/EmojiUtils';
import FS from '@libs/Fullstory';
import type {OptionData} from '@libs/ReportUtils';

import TextWithEmojiFragment from '@pages/inbox/report/comment/TextWithEmojiFragment';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import React from 'react';

type OptionMode = ValueOf<typeof CONST.OPTION_MODE>;

type SubtitleProps = {
    /** Option data for the row. Source of `alternateText` and emoji rendering hints. */
    optionItem: OptionData;

    /** Display density mode. Compact rows render the subtitle with compact styles; the subtitle is hidden only when `optionItem.alternateText` is empty. */
    viewMode: OptionMode;

    /** Native ID of the preview text, so the row can be described by it */
    previewNativeID?: string;
};

function Subtitle({optionItem, viewMode, previewNativeID}: SubtitleProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    // On the web a masked row is described by its preview, so the preview gets an inner text with an ID
    const isPreviewMasked = useIsFSLabelMasked(FS.getChatFSClass(optionItem));

    const alternateText = optionItem.alternateText;
    if (!alternateText) {
        return null;
    }

    const isInFocusMode = viewMode === CONST.OPTION_MODE.COMPACT;
    const alternateTextStyle = isInFocusMode
        ? [styles.sidebarLinkText, styles.textLabelSupporting, styles.optionAlternateTextCompact, styles.pre, styles.ml2]
        : [styles.sidebarLinkText, styles.optionAlternateText, styles.textLabelSupporting, styles.pre];
    const alternateTextFSClass = FS.getChatFSClass(optionItem);

    const containsCustomEmojiWithText = containsCustomEmojiUtils(alternateText) && !containsOnlyCustomEmoji(alternateText);
    const preview = containsCustomEmojiWithText ? (
        <TextWithEmojiFragment
            message={alternateText}
            style={[alternateTextStyle, styles.mh0]}
            alignCustomEmoji
        />
    ) : (
        alternateText
    );

    return (
        <Text
            style={alternateTextStyle}
            numberOfLines={1}
            accessibilityLabel={translate('accessibilityHints.lastChatMessagePreview')}
            fsClass={alternateTextFSClass}
        >
            {isPreviewMasked ? (
                // A masked row is described by its preview, and the outer text carries a generic label, so the preview goes in an inner
                // text with only the text styles (a nested text keeps its own margins on the web) and no label of its own, which
                // Text would otherwise set from the preview on Android
                <Text
                    style={[styles.sidebarLinkText, styles.textLabelSupporting, styles.pre]}
                    nativeID={previewNativeID}
                    accessibilityLabel={undefined}
                >
                    {preview}
                </Text>
            ) : (
                preview
            )}
        </Text>
    );
}

Subtitle.displayName = 'OptionRow.Subtitle';

export default Subtitle;
