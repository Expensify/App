import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useAncestors from '@hooks/useAncestors';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsInConciergePage from '@hooks/useIsInConciergePage';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useThemeStyles from '@hooks/useThemeStyles';

import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {isConciergePageThread} from '@libs/isInConciergeConversation';
import {getOriginalMessage, isMoneyRequestAction, replaceBaseURLInPolicyChangeLogAction} from '@libs/ReportActionsUtils';
import {isArchivedReport, shouldExcludeAncestorReportAction} from '@libs/ReportUtils';

import type {ReportHierarchyInfo} from '@userActions/ClearReportActionErrors';
import {navigateToConciergeChatAndDeleteReport} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, ReportNameValuePairs, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import React from 'react';
import {View} from 'react-native';

import AncestorReportActionItem from './AncestorReportActionItem';
import AncestorThreadDivider from './AncestorThreadDivider';
import AnimatedEmptyStateBackground from './AnimatedEmptyStateBackground';
import RepliesDivider from './RepliesDivider';

type ReportActionItemParentActionProps = {
    action: ReportAction;
    shouldHideThreadDividerLine?: boolean;

    /** The id of the report */

    reportID: string;
    report: OnyxEntry<Report>;
    transactionThreadReport: OnyxEntry<Report>;
    parentReportAction: OnyxEntry<ReportAction>;
    shouldDisplayReplyDivider: boolean;
    isFirstVisibleReportAction: boolean;
    shouldUseThreadDividerLine?: boolean;

    /** Parent links of the thread and its ancestors, shared by every ancestor shown above it */
    reportsParentHierarchy: OnyxCollection<ReportHierarchyInfo>;
};

function ReportActionItemParentAction({
    report,
    action,
    transactionThreadReport,
    parentReportAction,
    shouldHideThreadDividerLine = false,
    shouldDisplayReplyDivider,
    isFirstVisibleReportAction = false,
    shouldUseThreadDividerLine = false,
    reportsParentHierarchy,
}: ReportActionItemParentActionProps) {
    const styles = useThemeStyles();
    const ancestors = useAncestors(report, shouldExcludeAncestorReportAction);
    const transactionID = isMoneyRequestAction(action) && getOriginalMessage(action)?.IOUTransactionID;
    const isReportArchived = useReportIsArchived(report?.reportID);

    const currentUserPersonalDetail = useCurrentUserPersonalDetails();
    const {accountID: currentUserAccountID} = currentUserPersonalDetail;
    const [conciergePersonalDetail] = usePersonalDetail(CONST.ACCOUNT_ID.CONCIERGE);
    const [reportOwnerPersonalDetail] = usePersonalDetail(report?.ownerAccountID);

    const [linkedTransactionRouteError] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
        selector: (transaction: OnyxEntry<Transaction>) => {
            return transaction?.errorFields?.route;
        },
    });

    const [ancestorsReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
        selector: (allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>) => {
            if (!allReportNameValuePairs) {
                return {};
            }
            const ancestorReportNameValuePairs: OnyxCollection<ReportNameValuePairs> = {};
            for (const ancestor of ancestors) {
                ancestorReportNameValuePairs[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${ancestor.report.reportID}`] =
                    allReportNameValuePairs[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${ancestor.report.reportID}`];
            }
            return ancestorReportNameValuePairs;
        },
    });

    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    // The Concierge page shows only the welcome screen for the Concierge DM, so its message at the top of a thread opens the Concierge thread instead
    const isInConciergePage = useIsInConciergePage();
    // A Concierge thread reads as one conversation that opens with Concierge's message, so that message has no
    // background or divider setting it apart from the replies. Threads nested under it look the same on the Concierge page.
    const {isBetaEnabled} = usePermissions();
    const isConciergeConversationThread = isInConciergePage || (isBetaEnabled(CONST.BETAS.FLAT_NAV) && isConciergePageThread(report, conciergeReportID));
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const isSelfTourViewed = guidedSetupAndTourStatus?.isSelfTourViewed;
    const hasCompletedGuidedSetupFlow = guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow;

    const onCloseParentReportActionItem = () => {
        navigateToConciergeChatAndDeleteReport(
            report?.reportID,
            conciergeReportID,
            currentUserAccountID,
            introSelected,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            reportOwnerPersonalDetail,
            currentUserPersonalDetail,
            conciergePersonalDetail,
            undefined,
            true,
        );
    };

    const threadError =
        report?.errorFields?.createChatThread ?? (report?.errorFields?.createChat ? getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage') : null);

    return (
        <View style={[styles.pRelative]}>
            {!isConciergeConversationThread && <AnimatedEmptyStateBackground />}
            <OfflineWithFeedback
                shouldDisableOpacity
                errors={threadError}
                errorRowStyles={styles.ml10}
                onClose={onCloseParentReportActionItem}
            >
                {ancestors.map(({report: ancestorReport, reportAction: ancestorReportAction, shouldDisplayNewMarker}) => {
                    const isConciergeThreadOpeningMessage = isInConciergePage && ancestorReport.reportID === conciergeReportID;
                    return (
                        <AncestorReportActionItem
                            key={ancestorReportAction.reportActionID}
                            report={ancestorReport}
                            // Ancestors come straight from Onyx, so resolve policy link placeholders as the main list does.
                            reportAction={replaceBaseURLInPolicyChangeLogAction(ancestorReportAction)}
                            shouldDisplayNewMarker={shouldDisplayNewMarker}
                            reportNameValuePairs={ancestorsReportNameValuePairs}
                            conciergePersonalDetail={conciergePersonalDetail}
                            conciergeReportID={conciergeReportID}
                            currentUserAccountID={currentUserAccountID}
                            introSelected={introSelected}
                            isReportArchived={isReportArchived}
                            isSelfTourViewed={isSelfTourViewed}
                            hasCompletedGuidedSetupFlow={hasCompletedGuidedSetupFlow}
                            parentReportAction={parentReportAction}
                            transactionThreadReport={transactionThreadReport}
                            isFirstVisibleReportAction={isFirstVisibleReportAction}
                            shouldUseThreadDividerLine={shouldUseThreadDividerLine}
                            linkedTransactionRouteError={linkedTransactionRouteError}
                            reportsParentHierarchy={reportsParentHierarchy}
                            isConciergeThreadOpeningMessage={isConciergeThreadOpeningMessage}
                            isConciergeThreadOnScreen={ancestorReportAction.childReportID === report?.reportID}
                            // A message that fails to send also fails to create its thread, so on the Concierge page the thread's error is the one the user dismisses
                            shouldHideErrors={isInConciergePage && !!threadError && ancestorReportAction.reportActionID === report?.parentReportActionID}
                        >
                            {!isConciergeThreadOpeningMessage && (
                                <AncestorThreadDivider
                                    report={ancestorReport}
                                    reportAction={ancestorReportAction}
                                    shouldDisplayNewMarker={shouldDisplayNewMarker}
                                    isAncestorReportArchived={isArchivedReport(ancestorsReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${ancestorReport.reportID}`])}
                                />
                            )}
                        </AncestorReportActionItem>
                    );
                })}
            </OfflineWithFeedback>
            {shouldDisplayReplyDivider && <RepliesDivider shouldHideThreadDividerLine={shouldHideThreadDividerLine} />}
        </View>
    );
}

export default ReportActionItemParentAction;
