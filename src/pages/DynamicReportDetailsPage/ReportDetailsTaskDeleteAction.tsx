import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';

import useAncestors from '@hooks/useAncestors';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useGuideAccountIDs, {guideAccountIDsSelector} from '@hooks/useGuideAccountIDs';
import useHasOutstandingChildTask from '@hooks/useHasOutstandingChildTask';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import {useReportIDToNameMapForRecentMessages} from '@hooks/useReportIDToNameMap';
import useReportIsArchived from '@hooks/useReportIsArchived';

import Navigation from '@libs/Navigation/Navigation';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {canWriteInReport, findLastAccessedReport, isCanceledTaskReport as isCanceledTaskReportUtil, isClosedReport, isTaskReport as isTaskReportUtil} from '@libs/ReportUtils';

import {isAnonymousUser as isAnonymousUserUtil} from '@userActions/Session';
import {canActionTask, canDeleteTaskAsPolicyAdmin, canModifyTask} from '@userActions/Task';
import {deleteTask} from '@userActions/TaskDeletion';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import type {CaseID} from './types';

import useReportDetailsDeleteModal from './hooks/useReportDetailsDeleteModal';

type ReportDetailsTaskDeleteActionProps = {
    reportID: string;
    caseID: CaseID;
};

type ReportDetailsTaskDeleteActionContentProps = {
    report: OnyxTypes.Report;
    parentReport: OnyxEntry<OnyxTypes.Report>;
    parentReportAction: OnyxEntry<OnyxTypes.ReportAction>;
    currentUserAccountID: number;
    caseID: CaseID;
};

function ReportDetailsTaskDeleteActionContent({report, parentReport, parentReportAction, currentUserAccountID, caseID}: ReportDetailsTaskDeleteActionContentProps) {
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Trashcan']);
    const taskDeleteBackTo = Navigation.getTopmostSearchReportRouteParams()?.backTo;
    const hasOutstandingChildTask = useHasOutstandingChildTask(report);
    const [reportActionsForOriginalReportID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`);
    const delegateAccountID = useDelegateAccountID();
    const isReportArchived = useReportIsArchived(report.reportID);
    const ancestors = useAncestors(report);
    const showDeleteModal = useReportDetailsDeleteModal(report.reportID, caseID, parentReportAction);
    // Names of the rooms the parent report's last messages mention, which deleting the task writes back as its optimistic last message
    const reportIDToName = useReportIDToNameMapForRecentMessages([parentReport?.reportID], currentUserAccountID);

    const deleteTransaction = async () => {
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a module-level Onyx.connect used only by handlers, never read a snapshot
        const [reportNameValuePairs, session, conciergeReportID] = await Onyx.multiGet([ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, ONYXKEYS.SESSION, ONYXKEYS.CONCIERGE_REPORT_ID]);
        const guideAccountIDs = guideAccountIDsSelector(getAllPersonalDetails());
        const isAnonymousUser = isAnonymousUserUtil(session);
        deleteTask(
            report,
            parentReport,
            isReportArchived,
            currentUserAccountID,
            hasOutstandingChildTask,
            parentReportAction,
            conciergeReportID,
            delegateAccountID,
            reportActionsForOriginalReportID,
            {
                ancestors,
                shouldNavigateBack: !taskDeleteBackTo,
                lastAccessedReportID: findLastAccessedReport(false, guideAccountIDs, isAnonymousUser, false, report.reportID, reportNameValuePairs)?.reportID,
                reportIDToName,
            },
        );
    };

    return (
        <MenuItemAction
            sentryLabel={CONST.SENTRY_LABEL.REPORT_DETAILS.DELETE_TASK}
            key={CONST.REPORT_DETAILS_MENU_ITEM.DELETE}
            icon={expensifyIcons.Trashcan}
            title={translate('common.delete')}
            onPress={() =>
                showDeleteModal(undefined, () => {
                    deleteTransaction();
                })
            }
        />
    );
}

/** The Delete row of a task, rendered for the default case where no money request data exists */
function ReportDetailsTaskDeleteAction({reportID, caseID}: ReportDetailsTaskDeleteActionProps) {
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const guideAccountIDs = useGuideAccountIDs();
    const parentReportAction = useParentReportAction(report);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserPersonalDetails?.accountID;
    const isParentReportArchived = useReportIsArchived(parentReport?.reportID);

    const shouldShowTaskDeleteButton =
        isTaskReportUtil(report) &&
        !isCanceledTaskReportUtil(report, parentReportAction) &&
        canWriteInReport(report) &&
        report?.stateNum !== CONST.REPORT.STATE_NUM.APPROVED &&
        !isClosedReport(report) &&
        ((canModifyTask(report, currentUserAccountID, isParentReportArchived) && canActionTask(report, parentReportAction, currentUserAccountID, parentReport, isParentReportArchived)) ||
            canDeleteTaskAsPolicyAdmin(report, parentReport, policy, guideAccountIDs, isParentReportArchived));

    if (!report?.reportID || !shouldShowTaskDeleteButton) {
        return null;
    }

    return (
        <ReportDetailsTaskDeleteActionContent
            report={report}
            parentReport={parentReport}
            parentReportAction={parentReportAction}
            currentUserAccountID={currentUserAccountID}
            caseID={caseID}
        />
    );
}

export default ReportDetailsTaskDeleteAction;
