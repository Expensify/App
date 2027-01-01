import useAncestors from '@hooks/useAncestors';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useIsInConciergePage from '@hooks/useIsInConciergePage';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useSidePanelActions from '@hooks/useSidePanelActions';

import {openConciergeConversation} from '@libs/actions/ConciergeThreads';
import {addAttachmentWithComment, addComment, clearAgentZeroProcessingIndicator} from '@libs/actions/Report';
import {createTaskFromMarkdown} from '@libs/actions/Task';
import {rand64} from '@libs/NumberUtils';
import {getAllReportActions} from '@libs/ReportActionsUtils';
import {canUserPerformWriteAction, generateReportID, isConciergeChatReport} from '@libs/ReportUtils';
import getSendMessageListWeight from '@libs/telemetry/getSendMessageListWeight';
import getSendMessageSource from '@libs/telemetry/getSendMessageSource';
import {startSendMessageVisibleSpan} from '@libs/telemetry/sendMessageSpans';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import {useConciergeChatHistoryActions} from '@pages/inbox/ConciergeChatHistoryContext';

import {setIsComposerFullSize} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useRoute} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import {useComposerActions, useComposerEditActions, useComposerEditState, useComposerMeta, useComposerSendState} from './ComposerContext';
import useComposerReportData from './useComposerReportData';
import useSidePanelContext from './useSidePanelContext';

function useComposerSubmit(reportID: string) {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const isInSidePanel = useIsInSidePanel();
    const isInConciergePage = useIsInConciergePage();
    const sidePanelContext = useSidePanelContext(reportID);
    const {openSidePanel} = useSidePanelActions();
    const route = useRoute();
    const delegateAccountID = useDelegateAccountID();

    const {composerRef, attachmentFileRef, textRef} = useComposerMeta();
    const {clearComposer} = useComposerActions();
    const {isSendDisabled, debouncedCommentMaxLengthValidation} = useComposerSendState();
    const {isEditingInComposer, effectiveDraft, didResetComposerHeightWhileEditing, editingState} = useComposerEditState();
    const {publishDraft, setDidResetComposerHeightWhileEditing} = useComposerEditActions();
    const {scrollOffsetRef} = useActionListContext();
    const {setShowFullHistory} = useConciergeChatHistoryActions();

    const {report, effectiveTransactionThreadReportID} = useComposerReportData(reportID);
    const [targetReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${effectiveTransactionThreadReportID ?? reportID}`);
    const isReportArchived = useReportIsArchived(reportID);

    const reportAncestors = useAncestors(report);
    const targetReportAncestors = useAncestors(targetReport);
    const openThreadInSidePanel = isInSidePanel ? (threadReportID: string) => openSidePanel({reportID: threadReportID}) : undefined;

    /**
     * Add or edit a comment in the composer
     */
    const validateAndSubmitDraft = async (draftMessage: string) => {
        const draftMessageTrimmed = draftMessage.trim();

        const isSubmittingEdit = isEditingInComposer || didResetComposerHeightWhileEditing;
        if (isSubmittingEdit && !attachmentFileRef.current) {
            publishDraft(draftMessageTrimmed);
            return;
        }

        if (!draftMessageTrimmed && !attachmentFileRef.current) {
            return;
        }

        const [quickAction, conciergeReportID] = await Onyx.multiGet([ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, ONYXKEYS.CONCIERGE_REPORT_ID]);

        // A new user message supersedes any Concierge processing indicator from a prior turn (e.g. a persisted
        // "...is working on your chat" while a human is handling it). Clear it optimistically so it disappears
        // the instant the user sends, instead of lingering until the ProcessAgentZeroRequest job runs; the
        // backend re-establishes the correct status afterward.
        if (isConciergeChatReport(report, conciergeReportID)) {
            clearAgentZeroProcessingIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE);
        }

        const shouldRespondInThread = reportID === conciergeReportID;
        // The Concierge page shows the welcome screen in place of the DM's messages, and each one stays unread until the user opens it
        const shouldReadNewAction = !(shouldRespondInThread && isInConciergePage);

        if (attachmentFileRef.current) {
            const attachments = attachmentFileRef.current;
            const conciergeThreadReportID = shouldRespondInThread ? generateReportID() : undefined;
            addAttachmentWithComment({
                report: targetReport,
                notifyReportID: reportID,
                ancestors: targetReportAncestors,
                attachments,
                currentUserAccountID: currentUserPersonalDetails.accountID,
                text: draftMessageTrimmed,
                timezone: currentUserPersonalDetails.timezone,
                shouldPlaySound: true,
                isInSidePanel,
                delegateAccountID,
                sidePanelContext,
                conciergeReportID,
                conciergeThreadReportID,
                openInSidePanel: openThreadInSidePanel,
                shouldReadNewAction,
            });
            attachmentFileRef.current = null;
            return;
        }

        // On the Concierge page a task is its own conversation, so it opens there once created
        const shouldOpenTask = shouldRespondInThread && isInConciergePage;
        if (
            createTaskFromMarkdown({
                text: draftMessageTrimmed,
                parentReport: report,
                currentUserPersonalDetails,
                quickAction,
                delegateAccountID,
                ancestors: reportAncestors,
                onTaskCreated: shouldOpenTask ? openConciergeConversation : undefined,
            })
        ) {
            if (shouldRespondInThread && !isInConciergePage) {
                setShowFullHistory(true);
            }
            return;
        }

        const optimisticReportActionID = rand64();
        const conciergeThreadReportID = shouldRespondInThread ? generateReportID() : undefined;
        const isScrolledToBottom = scrollOffsetRef.current < CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD;
        if (isScrolledToBottom) {
            const {reportActionCount, moneyRequestPreviewCount} = getSendMessageListWeight(getAllReportActions(reportID), reportID, canUserPerformWriteAction(report, isReportArchived));
            const attributes = {
                [CONST.TELEMETRY.ATTRIBUTE_REPORT_ID]: reportID,
                [CONST.TELEMETRY.ATTRIBUTE_MESSAGE_LENGTH]: draftMessageTrimmed.length,
                [CONST.TELEMETRY.ATTRIBUTE_SEND_MESSAGE_SOURCE]: getSendMessageSource({report, conciergeReportID, isInSidePanel, routeName: route.name}),
                [CONST.TELEMETRY.ATTRIBUTE_REPORT_ACTION_COUNT]: reportActionCount,
                [CONST.TELEMETRY.ATTRIBUTE_MONEY_REQUEST_PREVIEW_COUNT]: moneyRequestPreviewCount,
            };
            startSendMessageVisibleSpan(optimisticReportActionID, conciergeThreadReportID ?? reportID, {
                name: 'send-message-visible',
                op: CONST.TELEMETRY.SPAN_SEND_MESSAGE_VISIBLE,
                attributes,
            });
        }
        addComment({
            report: targetReport,
            notifyReportID: reportID,
            ancestors: targetReportAncestors,
            text: draftMessageTrimmed,
            timezoneParam: currentUserPersonalDetails.timezone ?? CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: currentUserPersonalDetails.accountID,
            shouldPlaySound: true,
            isInSidePanel,
            sidePanelContext,
            reportActionID: optimisticReportActionID,
            delegateAccountID,
            conciergeReportID,
            conciergeThreadReportID,
            openInSidePanel: openThreadInSidePanel,
            shouldReadNewAction,
        });
    };

    const submitDraftAndClearComposer = async () => {
        if (isSendDisabled || debouncedCommentMaxLengthValidation?.flush() === false) {
            return;
        }

        const isComposerFullSize = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
        if (isComposerFullSize) {
            setIsComposerFullSize(reportID, false);
        }

        const isFinishingComposerEdit =
            editingState === CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.EDITING && (isEditingInComposer || didResetComposerHeightWhileEditing) && !attachmentFileRef.current;

        if (isFinishingComposerEdit) {
            // We need to schedule the submission on the next tick to wait for
            // potential autocorrection to update the text
            setTimeout(() => {
                validateAndSubmitDraft(textRef.current ?? '');
            }, 0);

            return;
        }

        if (effectiveDraft !== null && effectiveDraft !== '') {
            composerRef.current?.resetHeight();
            if (isEditingInComposer) {
                setDidResetComposerHeightWhileEditing(true);
            }
        }

        clearComposer();
    };

    return {
        validateAndSubmitDraft,
        submitDraftAndClearComposer,
    };
}

export default useComposerSubmit;
