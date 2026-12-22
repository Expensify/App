import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import SupportTicketView from '@components/ReportActionItem/SupportTicketView';
import TaskView from '@components/ReportActionItem/TaskView';
import {useReportPendingOpacity} from '@components/ReportPendingOpacityContext';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext, useShowContextMenuActions, useShowContextMenuState} from '@components/ShowContextMenuContext';
import SpacerView from '@components/SpacerView';
import Text from '@components/Text';
import UnreadActionIndicator from '@components/UnreadActionIndicator';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isMessageDeleted, isReversedTransaction as isReversedTransactionReportActionsUtils, isTransactionThread} from '@libs/ReportActionsUtils';
import {isCanceledTaskReport, isExpenseOrBillReport, isInvoiceReport, isIOUReport, isSupportTicket, isTaskReport} from '@libs/ReportUtils';
import shouldApplyPendingOpacity from '@libs/shouldApplyPendingOpacity';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import AnimatedEmptyStateBackground from './AnimatedEmptyStateBackground';
import MoneyReportContentCreated from './MoneyReportContentCreated';
import ReportActionItemCreated from './ReportActionItemCreated';
import ReportActionItemSingle from './ReportActionItemSingle';

type ReportActionItemContentCreatedProps = {
    parentReportAction: OnyxEntry<OnyxTypes.ReportAction>;
    transactionID: string | undefined;
    draftMessage: string | undefined;
    shouldHideThreadDividerLine: boolean;

    /** Whether the report shows anything below this action, such as a comment or a system message */
    hasActionsAfterCreated: boolean;
};

function ReportActionItemContentCreated({parentReportAction, transactionID, draftMessage, shouldHideThreadDividerLine, hasActionsAfterCreated}: ReportActionItemContentCreatedProps) {
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const hasReportPendingOpacity = useReportPendingOpacity();
    const {translate} = useLocalize();
    const contextMenuStateValue = useShowContextMenuState();
    const contextMenuActionsValue = useShowContextMenuActions();
    const {report, action, transactionThreadReport} = contextMenuStateValue;
    const policy = usePolicy(report?.policyID === CONST.POLICY.OWNER_EMAIL_FAKE ? undefined : report?.policyID);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);

    const renderThreadDivider = shouldHideThreadDividerLine ? (
        <UnreadActionIndicator
            reportActionID={report?.reportID}
            shouldHideThreadDividerLine={shouldHideThreadDividerLine}
        />
    ) : (
        <SpacerView
            shouldShow={!shouldHideThreadDividerLine}
            style={[!shouldHideThreadDividerLine ? styles.reportHorizontalRule : {}]}
        />
    );

    // The comments below an expense get a heading like the expense's other sections, once there is anything to head.
    const expenseThreadDivider = hasActionsAfterCreated && (
        <>
            {/* The rule stays when the first comment is unread, since its "New" line sits below the heading, not in the rule's place. */}
            <View
                testID="expense-comments-rule"
                style={[styles.reportHorizontalRule, styles.borderBottom, styles.mv3]}
            />
            <View
                style={[styles.mh5, styles.pt4, styles.pb2, styles.userSelectNone]}
                dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
            >
                <Text variant="labelStrong">{translate('common.comments')}</Text>
            </View>
            {shouldHideThreadDividerLine && (
                <UnreadActionIndicator
                    reportActionID={report?.reportID}
                    shouldHideThreadDividerLine={shouldHideThreadDividerLine}
                />
            )}
        </>
    );

    const disabledStateValue = {...contextMenuStateValue, isDisabled: true};

    if (isTransactionThread(parentReportAction)) {
        const isReversedTransaction = isReversedTransactionReportActionsUtils(parentReportAction);

        if (isMessageDeleted(parentReportAction) || isReversedTransaction) {
            let message: TranslationPaths;

            if (isReversedTransaction) {
                message = 'parentReportAction.reversedTransaction';
            } else {
                message = 'parentReportAction.deletedExpense';
            }

            return (
                <View style={[styles.pRelative]}>
                    <AnimatedEmptyStateBackground />
                    <OfflineWithFeedback pendingAction={parentReportAction?.pendingAction ?? null}>
                        <ReportActionItemSingle
                            action={parentReportAction}
                            showHeader
                            report={report}
                        >
                            <RenderHTML html={`<deleted-action ${CONST.REVERSED_TRANSACTION_ATTRIBUTE}="${isReversedTransaction}">${translate(message)}</deleted-action>`} />
                        </ReportActionItemSingle>
                        <View style={styles.threadDividerLine} />
                    </OfflineWithFeedback>
                </View>
            );
        }

        // A thread created during a report move is not a newly created expense.
        const isReportMoveOnly = !!transaction?.pendingFields?.reportID && !transaction.pendingAction;
        const expensePendingAction = isReportMoveOnly ? undefined : action?.pendingAction;

        return (
            <OfflineWithFeedback
                pendingAction={expensePendingAction}
                shouldDisableOpacity={hasReportPendingOpacity}
            >
                <ShowContextMenuStateContext.Provider value={disabledStateValue}>
                    <ShowContextMenuActionsContext.Provider value={contextMenuActionsValue}>
                        <View>
                            <MoneyRequestView
                                key={action?.reportActionID ?? report?.reportID}
                                transactionThreadReport={report}
                                parentReportID={report?.parentReportID}
                                expensePolicy={policy}
                                hasParentPendingAction={hasReportPendingOpacity || shouldApplyPendingOpacity(isOffline, expensePendingAction, false)}
                            />
                            {expenseThreadDivider}
                        </View>
                    </ShowContextMenuActionsContext.Provider>
                </ShowContextMenuStateContext.Provider>
            </OfflineWithFeedback>
        );
    }

    if (isTaskReport(report)) {
        if (isCanceledTaskReport(report, parentReportAction)) {
            return (
                <View style={[styles.pRelative]}>
                    <AnimatedEmptyStateBackground />
                    <OfflineWithFeedback pendingAction={parentReportAction?.pendingAction}>
                        <ReportActionItemSingle
                            action={parentReportAction}
                            showHeader={draftMessage === undefined}
                            report={report}
                        >
                            <RenderHTML html={`<deleted-action>${translate('parentReportAction.deletedTask')}</deleted-action>`} />
                        </ReportActionItemSingle>
                    </OfflineWithFeedback>
                    <View style={styles.reportHorizontalRule} />
                </View>
            );
        }

        return (
            <View style={[styles.pRelative]}>
                <AnimatedEmptyStateBackground />
                <View>
                    {/* TaskView opens its own ShowContextMenu* providers with task-scoped, disabled values, so no wrapping needed here. */}
                    <TaskView
                        report={report}
                        parentReport={parentReport}
                        action={action}
                    />
                    {renderThreadDivider}
                </View>
            </View>
        );
    }

    if (isSupportTicket(report)) {
        return (
            <View style={styles.pRelative}>
                <AnimatedEmptyStateBackground />
                <SupportTicketView
                    report={report}
                    action={action}
                />
                {renderThreadDivider}
            </View>
        );
    }

    if (isExpenseOrBillReport(report) || isIOUReport(report) || isInvoiceReport(report)) {
        return (
            <MoneyReportContentCreated
                report={report}
                policy={policy}
                transaction={transaction}
                transactionThreadReport={transactionThreadReport}
                action={action}
                shouldHideThreadDividerLine={shouldHideThreadDividerLine}
                threadDivider={expenseThreadDivider}
            />
        );
    }

    return (
        <ReportActionItemCreated
            reportID={report?.reportID}
            policyID={report?.policyID}
        />
    );
}

export default ReportActionItemContentCreated;
