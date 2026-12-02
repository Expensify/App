import type {ComposerProps} from '@components/Composer/types';
import type {AnimatedMarkdownTextInputRef} from '@components/RNMarkdownTextInput';
import RNMarkdownTextInput from '@components/RNMarkdownTextInput';

import useBlurOnKeyboardHide from '@hooks/useBlurOnKeyboardHide';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useMarkdownStyle from '@hooks/useMarkdownStyle';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import transformPastedHTML from '@libs/Clipboard/transformPastedHTML';
import getDeviceOrientationAwareImageSize from '@libs/cropOrRotateImage/getDeviceOrientationAwareImageSize';
import {containsOnlyEmojisInDraft} from '@libs/EmojiUtils';
import {getExtensionFromMimeType, splitExtensionFromFileName} from '@libs/fileDownload/FileUtils';
import getLandscapeTextInputRefProxy from '@libs/getLandscapeTextInputRefProxy';
import {buildReportIDToNameMap, getMentionedReportIDs} from '@libs/ReportIDToNameMapUtils';
import {recordTyping} from '@libs/telemetry/frameDrops/frameDropTimeline';

import getFileSize from '@pages/Share/getFileSize';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import type {MarkdownStyle} from '@expensify/react-native-live-markdown';
import type {ComponentRef} from 'react';
import type {NativeSyntheticEvent, TextInput, TextInputChangeEvent} from 'react-native';

import React, {useEffect, useRef} from 'react';
import {StyleSheet} from 'react-native';
import ImageSize from 'react-native-image-size';
import Onyx from 'react-native-onyx';

type TextInputPasteEvent = NativeSyntheticEvent<{
    items: Array<{
        type: string;
        data: string;
    }>;
}>;

/**
 * Adds the image's dimensions to a pasted file, like the attachment picker does for picked images, so the chat message
 * can reserve the image's size up front instead of resizing it once the image loads.
 */
function addImageDimensions(file: FileObject): Promise<FileObject> {
    if (!file.uri || !file.type?.startsWith('image/')) {
        return Promise.resolve(file);
    }
    return ImageSize.getSize(file.uri)
        .then((imageSize) => {
            const {imageWidth, imageHeight} = getDeviceOrientationAwareImageSize({imageSize});
            return {...file, width: imageWidth, height: imageHeight};
        })
        .catch(() => file);
}

const excludeNoStyles: Array<keyof MarkdownStyle> = [];
const excludeReportMentionStyle: Array<keyof MarkdownStyle> = ['mentionReport'];

function Composer({
    onClear: onClearProp = () => {},
    onPasteFile = () => {},
    isDisabled = false,
    maxLines,
    isComposerFullSize = false,
    style,
    // On native layers we like to have the Text Input not focused so the
    // user can read new chats without the keyboard in the way of the view.
    // On Android the selection prop is required on the TextInput but this prop has issues on IOS
    selection,
    value,
    isGroupPolicyReport = false,
    onChangeText: onChangeTextProp,
    ref,
    ...props
}: ComposerProps) {
    const textInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
    const textContainsOnlyEmojis = containsOnlyEmojisInDraft(value ?? '');
    const theme = useTheme();
    const markdownStyle = useMarkdownStyle(textContainsOnlyEmojis, !isGroupPolicyReport ? excludeReportMentionStyle : excludeNoStyles);
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const isInLandscapeMode = useIsInLandscapeMode();

    // Android keeps the input focused when the keyboard is dismissed with the back button/gesture.
    useBlurOnKeyboardHide(textInputRef);

    useEffect(() => {
        if (!textInputRef.current?.setSelection || !selection || isComposerFullSize) {
            return;
        }

        // We need the delay for setSelection to properly work for IOS in bridgeless mode due to a react native
        // internal bug of dispatching the event before the component is ready for it.
        // (see https://github.com/Expensify/App/pull/50520#discussion_r1861960311 for more context)
        const timeoutID = setTimeout(() => {
            // We are setting selection twice to trigger a scroll to the cursor on toggling to smaller composer size.
            textInputRef.current?.setSelection((selection.start || 1) - 1, selection.start);
            textInputRef.current?.setSelection(selection.start, selection.start);
        }, 0);

        return () => clearTimeout(timeoutID);

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isComposerFullSize]);

    /**
     * Set the TextInput Ref
     * @param el
     */
    const setTextInputRef = (el: AnimatedMarkdownTextInputRef | null) => {
        textInputRef.current = isInLandscapeMode ? getLandscapeTextInputRefProxy(el) : el;

        if (typeof ref !== 'function' || textInputRef.current === null) {
            return;
        }

        // This callback prop is used by the parent component using the constructor to
        // get a ref to the inner textInput element e.g. if we do
        // <constructor ref={el => this.textInput = el} /> this will not
        // return a ref to the component, but rather the HTML element by default
        ref(textInputRef.current);
    };

    const onClear = ({nativeEvent}: TextInputChangeEvent) => {
        onClearProp(nativeEvent.text);
    };

    const pasteFile = (e: TextInputPasteEvent) => {
        const clipboardContent = e.nativeEvent.items.at(0);
        // HTML is converted by transformPastedHTML. Treating it as a file would open an upload for a message.
        if (clipboardContent?.type === 'text/plain' || clipboardContent?.type === 'text/html') {
            return;
        }
        const mimeType = clipboardContent?.type ?? '';
        const fileURI = clipboardContent?.data;
        const baseFileName = fileURI?.split('/').pop() ?? 'file';
        const {fileName: stem, fileExtension: originalFileExtension} = splitExtensionFromFileName(baseFileName);
        const fileExtension = originalFileExtension || (getExtensionFromMimeType(mimeType) ?? 'bin');
        const fileName = `${stem}.${fileExtension}`;
        let file: FileObject = {uri: fileURI, name: fileName, type: mimeType, size: 0};
        getFileSize(file.uri ?? '')
            .then((size) => (file = {...file, size}))
            .then(() => addImageDimensions(file))
            .then((fileWithDimensions) => (file = fileWithDimensions))
            .finally(() => onPasteFile(file));
    };

    const onChangeText = (text: string) => {
        recordTyping();
        onChangeTextProp?.(text);
    };

    const maxHeightStyle = StyleUtils.getComposerMaxHeightStyle(isInLandscapeMode ? CONST.COMPOSER.MAX_LINES_LANDSCAPE_MODE : maxLines, isComposerFullSize);
    const composerStyle = StyleSheet.flatten([style, textContainsOnlyEmojis ? styles.onlyEmojisTextLineHeight : {}]);

    return (
        <RNMarkdownTextInput
            id={CONST.COMPOSER.NATIVE_ID}
            multiline
            autoComplete="off"
            placeholderTextColor={theme.placeholderText}
            ref={setTextInputRef}
            value={value}
            rejectResponderTermination={false}
            smartInsertDelete={false}
            textAlignVertical="center"
            style={[composerStyle, maxHeightStyle]}
            markdownStyle={markdownStyle}
            {...props}
            autoFocus={isInLandscapeMode ? false : props.autoFocus}
            readOnly={isDisabled}
            onChangeText={onChangeText}
            onPaste={pasteFile}
            transformPastedHTML={async (html, plainText) => {
                const reportIDs = getMentionedReportIDs(html);
                if (reportIDs.length === 0) {
                    return transformPastedHTML(html, plainText);
                }
                const keys = reportIDs.map((reportID) => `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const);
                // Mentioned room ids are known only from the pasted HTML, so they cannot be a fixed Onyx key.
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Mentioned room ids exist only in the pasted HTML
                const reports = await Onyx.multiGet(keys);
                const collection = Object.fromEntries(reportIDs.map((reportID, index) => [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, reports[index]])) as Record<string, Report | undefined>;
                return transformPastedHTML(html, plainText, buildReportIDToNameMap(collection, reportIDs));
            }}
            onClear={onClear}
            disableFullscreenUI
        />
    );
}

export default Composer;
