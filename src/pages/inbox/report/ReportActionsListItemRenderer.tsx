import ConciergeDraftStreamingContext from '@components/HTMLEngineProvider/HTMLRenderers/ConciergeDraftStreamingContext';

import {getOriginalMessage, isSentMoneyReportAction, isTransactionThread} from '@libs/ReportActionsUtils';
import {isChatThread} from '@libs/ReportUtils';

import type {ReportHierarchyInfo} from '@userActions/ClearReportActionErrors';

import CONST from '@src/CONST';
import type {Report, ReportAction} from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import React from 'react';

import ReportActionItem from './ReportActionItem';
import ReportActionItemParentAction from './ReportActionItemParentAction';
import ThreadParentActionRow from './ThreadParentActionRow';

type ReportActionsListItemRendererProps = {
    reportAction: ReportAction;
    parentReportAction: OnyxEntry<ReportAction>;
    parentReportActionForTransactionThread: OnyxEntry<ReportAction>;

    /** Report for this action */
    report: OnyxEntry<Report>;

    /** The transaction thread report associated with the report for this action, if any */
    transactionThreadReport: OnyxEntry<Report>;

    /** The chat report associated with the report for this action (report.chatReportID) */
    chatReport?: OnyxEntry<Report>;

    /** Should the comment have the appearance of being grouped with the previous comment? */
    displayAsGroup: boolean;

    shouldHideThreadDividerLine: boolean;

    /** Should we display the new marker on top of the comment? */
    shouldDisplayNewMarker: boolean;

    /** Report action ID that was referenced in the deeplink to report  */
    linkedReportActionID?: string;

    shouldDisplayReplyDivider: boolean;
    isFirstVisibleReportAction: boolean;

    /** Whether this is the newest comment of Concierge or of a custom agent that is eligible for the inline feedback prompt */
    isLatestConciergeFeedbackAction?: boolean;

    shouldUseThreadDividerLine?: boolean;

    /** Animate highlight action in few seconds */
    shouldHighlight?: boolean;

    /** Whether the action is the "Created" action of a harvest-created expense report */
    isHarvestCreatedExpenseReport?: boolean;

    /** Whether context menu should be disabled for the active Concierge draft */
    shouldDisableContextMenuForConciergeDraft?: boolean;

    /** Parent links of the report and its ancestors, used to clear related errors on dismiss */
    reportsParentHierarchy: OnyxCollection<ReportHierarchyInfo>;

    /** Hands the mounted first revealed message to an explicit expansion's focus request. */
    onExpandedSystemMessageReady?: (target: ComponentRef<typeof View> | null) => void;
};

function ReportActionsListItemRenderer({
    reportAction,
    parentReportAction,
    report,
    transactionThreadReport,
    chatReport,
    displayAsGroup,
    shouldHideThreadDividerLine,
    shouldDisplayNewMarker,
    linkedReportActionID = '',
    shouldDisplayReplyDivider,
    isFirstVisibleReportAction = false,
    shouldUseThreadDividerLine = false,
    shouldHighlight = false,
    parentReportActionForTransactionThread,
    isHarvestCreatedExpenseReport = false,
    shouldDisableContextMenuForConciergeDraft = false,
    isLatestConciergeFeedbackAction = false,
    reportsParentHierarchy,
    onExpandedSystemMessageReady,
}: ReportActionsListItemRendererProps) {
    const originalMessage = getOriginalMessage(reportAction);

    /**
     * Create a lightweight ReportAction so as to keep the re-rendering as light as possible by
     * passing in only the required props.
     */
    const action: ReportAction = {
        reportActionID: reportAction.reportActionID,
        message: reportAction.message,
        pendingAction: reportAction.pendingAction,
        actionName: reportAction.actionName,
        errors: reportAction.errors,
        originalMessage,
        childCommenterCount: reportAction.childCommenterCount,
        linkMetadata: reportAction.linkMetadata,
        childReportID: reportAction.childReportID,
        childLastVisibleActionCreated: reportAction.childLastVisibleActionCreated,
        error: reportAction.error,
        created: reportAction.created,
        actorAccountID: reportAction.actorAccountID,
        adminAccountID: reportAction.adminAccountID,
        childVisibleActionCount: reportAction.childVisibleActionCount,
        childOldestFourAccountIDs: reportAction.childOldestFourAccountIDs,
        childType: reportAction.childType,
        person: reportAction.person,
        isOptimisticAction: reportAction.isOptimisticAction,
        delegateAccountID: reportAction.delegateAccountID,
        supportAccountID: reportAction.supportAccountID,
        previousMessage: reportAction.previousMessage,
        isAttachmentWithText: reportAction.isAttachmentWithText,
        isOriginalReportDeleted: reportAction.isOriginalReportDeleted,
        childStateNum: reportAction.childStateNum,
        childStatusNum: reportAction.childStatusNum,
        childReportName: reportAction.childReportName,
        childManagerAccountID: reportAction.childManagerAccountID,
        childMoneyRequestCount: reportAction.childMoneyRequestCount,
        childOwnerAccountID: reportAction.childOwnerAccountID,
    } as ReportAction;

    const isCreatedAction = reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED;
    const shouldDisplayParentAction = isCreatedAction && (!isTransactionThread(parentReportAction) || isSentMoneyReportAction(parentReportAction));

    // Only the created row shows the parent action. Sending a message updates the parent's child counters,
    // so passing it to every other row would re-render them all.
    const parentReportActionForRow = isCreatedAction ? parentReportAction : undefined;

    const reportActionItem = (
        <ConciergeDraftStreamingContext.Provider value={shouldDisableContextMenuForConciergeDraft}>
            <ReportActionItem
                shouldHideThreadDividerLine={shouldHideThreadDividerLine}
                hasActionsAfterCreated={shouldDisplayReplyDivider}
                parentReportAction={parentReportActionForRow}
                report={report}
                transactionThreadReport={transactionThreadReport}
                chatReport={chatReport}
                parentReportActionForTransactionThread={parentReportActionForTransactionThread}
                action={action}
                linkedReportActionID={linkedReportActionID}
                displayAsGroup={displayAsGroup}
                shouldDisplayNewMarker={shouldDisplayNewMarker}
                isFirstVisibleReportAction={isFirstVisibleReportAction}
                shouldUseThreadDividerLine={shouldUseThreadDividerLine}
                shouldHighlight={shouldHighlight}
                isHarvestCreatedExpenseReport={isHarvestCreatedExpenseReport}
                shouldDisplayContextMenu={!shouldDisableContextMenuForConciergeDraft}
                isLatestConciergeFeedbackAction={isLatestConciergeFeedbackAction}
                reportsParentHierarchy={reportsParentHierarchy}
                onExpandedSystemMessageReady={onExpandedSystemMessageReady}
            />
        </ConciergeDraftStreamingContext.Provider>
    );

    if (shouldDisplayParentAction && isChatThread(report)) {
        return (
            <ThreadParentActionRow.Root
                parentReportAction={parentReportAction}
                parentReportID={report.parentReportID}
            >
                <ThreadParentActionRow.ParentAction>
                    <ReportActionItemParentAction
                        shouldHideThreadDividerLine={shouldDisplayParentAction && shouldHideThreadDividerLine}
                        shouldDisplayReplyDivider={shouldDisplayReplyDivider}
                        parentReportAction={parentReportAction}
                        reportID={report.reportID}
                        report={report}
                        action={action}
                        transactionThreadReport={transactionThreadReport}
                        isFirstVisibleReportAction={isFirstVisibleReportAction}
                        shouldUseThreadDividerLine={shouldUseThreadDividerLine}
                        reportsParentHierarchy={reportsParentHierarchy}
                    />
                </ThreadParentActionRow.ParentAction>
                <ThreadParentActionRow.Expense>{reportActionItem}</ThreadParentActionRow.Expense>
            </ThreadParentActionRow.Root>
        );
    }

    return reportActionItem;
}

export default ReportActionsListItemRenderer;
export type {ReportActionsListItemRendererProps};
