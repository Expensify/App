import {getOldestPreviewActionID} from '@libs/computeReportAttributes';
import {getIsOffline} from '@libs/NetworkState';
import {selectPersonalDetails} from '@libs/PersonalDetailsStore';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {isDeletedAction} from '@libs/ReportActionsUtils';
import {getLastComputedReportAttributes, selectReportAttributesLocale} from '@libs/ReportAttributesCache';
import {getPolicyOwnerReportIDsKey, getTransactionBuckets, isPolicyOwnerReportCandidate, readReportIndexBucket, selectTransactionsByReport} from '@libs/ReportRelationshipIndexes';
import {
    getAllReportErrors,
    getReasonAndReportActionThatRequiresAttention,
    getViolatingReportIDForRBRInLHN,
    hasViolations,
    hasVisibleReportFieldViolations,
    isArchivedReport,
    isCurrentUserSubmitter,
    isOpenReport,
    isPolicyExpenseChat,
    isProcessingReport,
    isValidReport,
} from '@libs/ReportUtils';
import resolveReportStatus from '@libs/resolveReportStatus';
import selectOnyxCollection from '@libs/selectOnyxCollection';
import SidebarUtils from '@libs/SidebarUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {ReportStatus} from '@src/types/onyx/DerivedValues';

import type {OnyxStateView} from 'react-native-onyx';

import {selectReportByID} from '@selectors/Report';

import useReportIndexValue from './useReportIndexValue';

function selectPolicyOwnerReports(state: OnyxStateView, policyID: string, currentUserAccountID: number, markIndexPending: () => void): Report[] {
    const reportIDs = readReportIndexBucket(state, getPolicyOwnerReportIDsKey(policyID, currentUserAccountID), markIndexPending);
    const reports: Report[] = [];
    for (const reportID of reportIDs) {
        const report = selectReportByID(state, reportID);
        if (!report || report.policyID !== policyID || report.ownerAccountID !== currentUserAccountID || !isPolicyOwnerReportCandidate(report)) {
            markIndexPending();
            continue;
        }
        reports.push(report);
    }
    return reports;
}

function selectBaseReportStatus(state: OnyxStateView, report: Report, markIndexPending: () => void): ReportStatus {
    const reports = selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT);
    const policies = selectOnyxCollection(state, ONYXKEYS.COLLECTION.POLICY);
    const transactions = selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION);
    const transactionViolations = selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const allReportActions = selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const reportErrorSources = {reportActions: allReportActions, locale: selectReportAttributesLocale(state)};
    const reportsTransactions = getTransactionBuckets(state, markIndexPending);
    const reportActions = allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`];
    const chatReport = selectReportByID(state, report.chatReportID);
    const policy = policies[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
    const reportNameValuePairs = state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
    const isReportArchived = isArchivedReport(reportNameValuePairs);
    const personalDetails = selectPersonalDetails(state);
    const session = state[ONYXKEYS.SESSION];
    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const currentUserLogin = session?.email ?? '';
    const parentReportAction = report.parentReportActionID ? allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID] : undefined;
    const attention = getReasonAndReportActionThatRequiresAttention({
        optionOrReport: report,
        currentUserLogin,
        currentUserAccountID,
        transactionViolations,
        parentReportAction,
        isReportArchived,
        allReportActions,
        reports,
        policies,
        reportMetadata: state[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`],
        cardList: state[ONYXKEYS.CARD_LIST],
        reportsTransactions,
    });
    const violatingReportID =
        !isReportArchived && isPolicyExpenseChat(report) && report.policyID && isCurrentUserSubmitter(report, currentUserAccountID)
            ? getViolatingReportIDForRBRInLHN(report, transactionViolations, policy, currentUserLogin, {
                  reports: selectPolicyOwnerReports(state, report.policyID, currentUserAccountID, markIndexPending),
                  getTransactions: (id) => reportsTransactions[id] ?? [],
                  currentUserAccountID,
                  reportActions: allReportActions,
              })
            : null;
    const hasFieldViolations = hasVisibleReportFieldViolations(
        report,
        policy,
        session?.accountID,
        selectOnyxCollection(state, ONYXKEYS.COLLECTION.RULE),
        getLoginByAccountID(report.ownerAccountID, personalDetails),
        getLoginByAccountID(report.managerID, personalDetails),
        reportNameValuePairs,
        reportActions ?? {},
    );

    return resolveReportStatus({
        report,
        chatReport,
        chatPolicy: chatReport?.policyID ? policies[`${ONYXKEYS.COLLECTION.POLICY}${chatReport.policyID}`] : undefined,
        requiresAttention: !!attention?.reason,
        actionGreenBadge: attention?.actionBadge,
        actionGreenTargetReportActionID: attention?.reportAction?.reportActionID,
        reasonAndReportAction: SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
            report,
            policy,
            chatReport,
            reportActions,
            hasViolations: !!violatingReportID || hasFieldViolations,
            reportErrors: getAllReportErrors(report, reportActions, transactions, currentUserAccountID, policy, isReportArchived, reports, reportErrorSources),
            transactions,
            isOffline: getIsOffline(),
            currentUserAccountID,
            transactionViolations,
            isReportArchived,
            reports,
            violatingReportID,
            reportErrorSources,
        }),
    });
}

function isActionable(report: Report | undefined) {
    return isOpenReport(report) || isProcessingReport(report);
}

function selectReportStatus(state: OnyxStateView, reportID: string | undefined, markIndexPending: () => void, visited = new Set<string>()): ReportStatus | undefined {
    const report = selectReportByID(state, reportID);
    if (!report || !isValidReport(report) || visited.has(report.reportID)) {
        return undefined;
    }
    if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
        const cached = getLastComputedReportAttributes().reports[report.reportID];
        return (
            cached && {
                brickRoadStatus: cached.brickRoadStatus,
                actionBadge: cached.actionBadge,
                actionTargetReportActionID: cached.actionTargetReportActionID,
                requiresAttention: cached.requiresAttention,
                needsParentChatErrorPropagation: cached.needsParentChatErrorPropagation,
            }
        );
    }
    const status = selectBaseReportStatus(state, report, markIndexPending);
    const children = readReportIndexBucket(state, `${ONYXKEYS.COLLECTION.RAM_ONLY_CHILD_REPORT_IDS_BY_CHAT}${report.reportID}`, markIndexPending);
    const erroredChildren: string[] = [];
    const allReportActions = selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    visited.add(report.reportID);
    for (const childID of children) {
        const childReport = selectReportByID(state, childID);
        // A report can move before the index subscriber publishes the new membership.
        if (childReport?.chatReportID !== report.reportID) {
            markIndexPending();
            continue;
        }
        const parentAction = childReport.parentReportActionID
            ? allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReport.parentReportID}`]?.[childReport.parentReportActionID]
            : undefined;
        if (isDeletedAction(parentAction)) {
            continue;
        }
        const childStatus = selectReportStatus(state, childID, markIndexPending, visited);
        if (childStatus?.needsParentChatErrorPropagation || childStatus?.brickRoadStatus === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR) {
            erroredChildren.push(childID);
        }
    }
    visited.delete(report.reportID);
    if (erroredChildren.length === 0) {
        return status;
    }

    const reports = selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT);
    const chatActions = allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`];
    const session = state[ONYXKEYS.SESSION];
    const actionTargetReportActionID =
        getOldestPreviewActionID(erroredChildren, reports, chatActions, isActionable) ??
        getOldestPreviewActionID(children, reports, chatActions, (child) => {
            if (!child || child.chatReportID !== report.reportID || !isActionable(child)) {
                return false;
            }
            return hasViolations(
                child.reportID,
                selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS),
                session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                session?.email ?? '',
                true,
                selectTransactionsByReport(state, child.reportID, markIndexPending),
                child,
                getLoginByAccountID(child.ownerAccountID, selectPersonalDetails(state)),
                child.policyID ? state[`${ONYXKEYS.COLLECTION.POLICY}${child.policyID}`] : undefined,
            );
        }) ??
        getOldestPreviewActionID(erroredChildren, reports, chatActions) ??
        status.actionTargetReportActionID;

    return {...status, brickRoadStatus: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR, actionBadge: CONST.REPORT.ACTION_BADGE.FIX, actionTargetReportActionID};
}

/** Returns the action badge and RBR/GBR status of one report, re-rendering only when one of them changes. */
function useReportStatus(reportID: string | undefined) {
    return useReportIndexValue((state, markIndexPending) => {
        const status = selectReportStatus(state, reportID, markIndexPending);
        if (!status) {
            return undefined;
        }
        return {
            actionBadge: status.actionBadge,
            actionTargetReportActionID: status.actionTargetReportActionID,
            brickRoadStatus: status.brickRoadStatus,
        };
    }, undefined);
}

export default useReportStatus;
