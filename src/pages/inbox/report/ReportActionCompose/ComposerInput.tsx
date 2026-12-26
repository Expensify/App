import useOnyx from '@hooks/useOnyx';

import {setIsComposerFullSize} from '@libs/actions/Report';
import FS from '@libs/Fullstory';
import {chatIncludesChronos} from '@libs/ReportUtils';

import {isEmojiPickerVisible} from '@userActions/EmojiPickerAction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {MeasureInWindowOnSuccessCallback} from 'react-native';

import React from 'react';

import {useComposerActions, useComposerEditState, useComposerMeta, useComposerSendState, useComposerState} from './ComposerContext';
import ComposerWithSuggestions from './ComposerWithSuggestions';
import useAttachmentPicker from './useAttachmentPicker';
import useComposerPlaceholder from './useComposerPlaceholder';
import useComposerSubmit from './useComposerSubmit';
import useShouldSkipComposerAutoFocus from './useShouldSkipComposerAutoFocus';

function ComposerInput() {
    const {reportID, isMenuVisible, aiPlaceholderKey} = useComposerState();
    const {isBlockedFromConcierge, debouncedCommentMaxLengthValidation} = useComposerSendState();
    const {setIsFullComposerAvailable, onBlur, onFocus, setComposerRef} = useComposerActions();
    const {containerRef, suggestionsRef, isNextModalWillOpenRef} = useComposerMeta();
    const {isEditingInComposer, didResetComposerHeightWhileEditing} = useComposerEditState();
    const isSubmittingEdit = isEditingInComposer || didResetComposerHeightWhileEditing;

    const {submitDraftAndClearComposer, validateAndSubmitDraft} = useComposerSubmit(reportID);
    const {pickAttachments, PDFValidationComponent} = useAttachmentPicker(reportID);

    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);

    const onValueChange = (v: string) => {
        if (v.length === 0 && isComposerFullSize) {
            setIsComposerFullSize(reportID, false);
        }
        debouncedCommentMaxLengthValidation?.(v);
    };

    const measureContainer = (callback: MeasureInWindowOnSuccessCallback) => {
        containerRef.current?.measureInWindow(callback);
    };

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const inputPlaceholder = useComposerPlaceholder(reportID, aiPlaceholderKey) ?? '';
    const shouldSkipAutoFocus = useShouldSkipComposerAutoFocus(report);

    const isGroupPolicyReport = !!report?.policyID && report.policyID !== CONST.POLICY.ID_FAKE;
    const fsClass = report ? FS.getChatFSClass(report) : undefined;

    return (
        <>
            <ComposerWithSuggestions
                ref={setComposerRef}
                suggestionsRef={suggestionsRef}
                isNextModalWillOpenRef={isNextModalWillOpenRef}
                reportID={reportID}
                policyID={report?.policyID}
                includeChronos={chatIncludesChronos(report)}
                isGroupPolicyReport={isGroupPolicyReport}
                shouldSkipAutoFocus={shouldSkipAutoFocus}
                isMenuVisible={isMenuVisible}
                inputPlaceholder={inputPlaceholder}
                isComposerFullSize={isComposerFullSize}
                setIsFullComposerAvailable={setIsFullComposerAvailable}
                onPasteFile={(files) => {
                    if (isSubmittingEdit) {
                        return;
                    }
                    pickAttachments({files});
                }}
                onClear={validateAndSubmitDraft}
                disabled={isBlockedFromConcierge || isEmojiPickerVisible()}
                onEnterKeyPress={submitDraftAndClearComposer}
                onFocus={onFocus}
                onBlur={onBlur}
                measureParentContainer={measureContainer}
                onValueChange={onValueChange}
                forwardedFSClass={fsClass}
            />
            {PDFValidationComponent}
        </>
    );
}

export default ComposerInput;
