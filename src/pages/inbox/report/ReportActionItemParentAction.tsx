import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ExportedCompanyCardExpensesTable from '@components/ReportActionItem/ExportedCompanyCardExpensesTable';

import useAncestors from '@hooks/useAncestors';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useThemeStyles from '@hooks/useThemeStyles';

import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {getOriginalMessage, isMoneyRequestAction, replaceBaseURLInPolicyChangeLogAction, shouldOpenExportedCompanyCardThread} from '@libs/ReportActionsUtils';
import {shouldExcludeAncestorReportAction} from '@libs/ReportUtils';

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

    return (
        <View style={[styles.pRelative]}>
            <AnimatedEmptyStateBackground />
            <OfflineWithFeedback
                shouldDisableOpacity
                errors={
                    report?.errorFields?.createChatThread ?? (report?.errorFields?.createChat ? getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage') : null)
                }
                errorRowStyles={styles.ml10}
                onClose={onCloseParentReportActionItem}
            >
                {ancestors.map(({report: ancestorReport, reportAction: ancestorReportAction, shouldDisplayNewMarker}) => (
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
                    />
                ))}
            </OfflineWithFeedback>
            {shouldOpenExportedCompanyCardThread(parentReportAction) && report?.parentReportID && (
                <ExportedCompanyCardExpensesTable
                    key={parentReportAction.reportActionID}
                    action={parentReportAction}
                    reportID={report.parentReportID}
                />
            )}
            {shouldDisplayReplyDivider && <RepliesDivider shouldHideThreadDividerLine={shouldHideThreadDividerLine} />}
        </View>
    );
}

export default ReportActionItemParentAction;
