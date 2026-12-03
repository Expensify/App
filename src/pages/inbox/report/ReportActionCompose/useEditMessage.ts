import type {ComposerRef} from '@components/Composer/types';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import {useMentionedReportIDToNameMap} from '@hooks/useReportIDToNameMap';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportScrollManager from '@hooks/useReportScrollManager';

import {clearAllReportActionDrafts, editReportComment} from '@libs/actions/Report';
import {getReportActionHtml} from '@libs/ReportActionsUtils';

import * as ReportActionContextMenu from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';
import {useReportActionActiveEditActions} from '@pages/inbox/report/ReportActionEditMessageContext';
import {draftMessageVideoAttributeCache} from '@pages/inbox/report/useDraftMessageVideoAttributeCache';

import ONYXKEYS from '@src/ONYXKEYS';
import {shortMentionLoginsSelector} from '@src/selectors/PersonalDetails';
import type * as OnyxTypes from '@src/types/onyx';

// eslint-disable-next-line lodash/import-scope
import type {DebouncedFuncLeading} from 'lodash';
import type React from 'react';

type UseEditMessageProps = {
    reportID: string | undefined;
    originalReportID: string | undefined;
    reportAction: OnyxTypes.ReportAction | null | undefined;
    shouldScrollToLastMessage?: boolean;
    scrollToLastMessage?: () => void;
    debouncedCommentMaxLengthValidation: DebouncedFuncLeading<(value: string) => boolean>;
    composerRef: React.RefObject<Pick<ComposerRef, 'blur' | 'focus'> | null>;
};

/**
 * Delete the draft of the comment being edited. This will take the comment out of "edit mode" with the old content.
 */
function useEditMessage({
    reportID,
    originalReportID,
    reportAction,
    shouldScrollToLastMessage = false,
    scrollToLastMessage,
    debouncedCommentMaxLengthValidation,
    composerRef,
}: UseEditMessageProps) {
    const reportScrollManager = useReportScrollManager();

    const {email, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const actionOwnerReportID = originalReportID ?? reportID;
    const [originalReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${actionOwnerReportID}`);
    const isOriginalReportArchived = useReportIsArchived(actionOwnerReportID);
    // Only the rooms and users mentioned in the original message are needed to tell whether the edit changed it.
    const originalHtml = getReportActionHtml(reportAction);
    const reportIDToName = useMentionedReportIDToNameMap(originalHtml);
    const accountIDToName = useMentionedAccountIDToNameMap(originalHtml);
    const [availableMentionLogins] = useAllPersonalDetails(shortMentionLoginsSelector(email ?? ''));

    const {isActiveEdit, stopEditing, submitEdit} = useReportActionActiveEditActions();

    function clearDraftAndScroll() {
        clearAllReportActionDrafts();

        if (!shouldScrollToLastMessage) {
            return;
        }

        // Let the list-specific callback handle scrolling after the editor closes.
        if (scrollToLastMessage) {
            scrollToLastMessage();
            return;
        }
        reportScrollManager.scrollToBottom();
    }

    function deleteDraft(): void {
        if (!stopEditing()) {
            return;
        }
        clearDraftAndScroll();
    }

    /**
     * Save the draft of the comment to be the new comment message. This will take the comment out of "edit mode" with
     * the new content.
     */
    function publishDraft(draftMessage: string) {
        if (!reportAction || !isActiveEdit()) {
            return;
        }

        // Do nothing if draft exceed the character limit
        if (debouncedCommentMaxLengthValidation.flush() === false) {
            return;
        }

        const trimmedNewDraft = draftMessage.trim();

        // When user tries to save the empty message, it will delete it. Prompt the user to confirm deleting.
        if (!trimmedNewDraft) {
            composerRef.current?.blur();
            ReportActionContextMenu.showDeleteModal(actionOwnerReportID, reportAction, true, deleteDraft, () => requestIdleCallback(() => composerRef.current?.focus()));
            return;
        }

        if (!submitEdit()) {
            return;
        }

        editReportComment(
            originalReport,
            reportAction,
            trimmedNewDraft,
            isOriginalReportArchived,
            email ?? '',
            availableMentionLogins,
            currentUserAccountID,
            Object.fromEntries(draftMessageVideoAttributeCache),
            reportIDToName,
            accountIDToName,
        );
        clearDraftAndScroll();
    }

    return {publishDraft, deleteDraft};
}

export default useEditMessage;
