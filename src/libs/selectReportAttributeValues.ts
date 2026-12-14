/** Computes names, status, and details from live per-report inputs. During startup deferral it reuses the bulk cache. */
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';
import type {ReportAttributes} from '@src/types/onyx/DerivedValues';

import type {OnyxStateView} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';

import type {ReportRelationshipIndex} from './ReportRelationshipIndexes';
import type {ReportStatus} from './resolveReportStatus';

import {getOldestPreviewActionID} from './computeReportAttributes';
// eslint-disable-next-line no-restricted-imports -- this selector computes the name for the report whose attributes are being derived
import computeReportName from './computeReportName';
import {convertToDisplayStringForLocale, convertToDisplayStringWithoutCurrencyForLocale} from './CurrencyUtils';
import {formatPhoneNumberWithCountryCode} from './LocalePhoneNumber';
import {translate as translateForLocale} from './Localize';
import {getIsOffline} from './NetworkState';
import {selectPersonalDetails} from './PersonalDetailsStore';
import {getLoginByAccountID} from './PersonalDetailsUtils';
import {getOneTransactionThreadReportID, isDeletedAction} from './ReportActionsUtils';
import {getLastComputedReportAttributes, selectReportAttributesLocale} from './ReportAttributesCache';
import {selectTransactionsByReport} from './ReportRelationshipIndexes';
import {
    generateIsEmptyReport,
    getAllReportErrors,
    getPendingDeleteMemberAccountIDs,
    getReasonAndReportActionThatRequiresAttention,
    getViolatingReportIDForRBRInLHN,
    hasViolations,
    hasVisibleReportFieldViolations,
    isArchivedReport,
    isChatRoom,
    isOpenReport,
    isPolicyExpenseChat,
    isProcessingReport,
    isValidReport,
} from './ReportUtils';
import resolveReportStatus from './resolveReportStatus';
import selectOnyxCollection from './selectOnyxCollection';
import SidebarUtils from './SidebarUtils';

type ReportName = Pick<ReportAttributes, 'reportName' | 'rawReportName'>;
type ReportDetails = Pick<ReportAttributes, 'isEmpty' | 'reportErrors' | 'oneTransactionThreadReportID'>;
type GetTransactionIndex = () => Record<string, Transaction[]>;

function selectReport(state: OnyxStateView, reportID: string | undefined) {
    return reportID ? state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] : undefined;
}

function getTransactionBuckets(getIndex: GetTransactionIndex): Record<string, Transaction[]> {
    // Existing report helpers look up transactions by report ID. Don't read the index unless a helper needs a bucket.
    return new Proxy({}, {get: (_target, key) => (typeof key === 'string' ? getIndex()[key] : undefined)});
}

function selectReportName(state: OnyxStateView, reportID: string | undefined, getTransactionIndex: GetTransactionIndex, visited = new Set<string>()): ReportName | undefined {
    const report = selectReport(state, reportID);
    if (!report || !isValidReport(report)) {
        return undefined;
    }
    const rawReportName = isChatRoom(report) ? report.reportName : undefined;
    if (visited.has(report.reportID)) {
        return {reportName: report.reportName ?? '', rawReportName};
    }
    if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
        const cached = getLastComputedReportAttributes().reports[report.reportID];
        return cached && {reportName: cached.reportName, rawReportName: cached.rawReportName};
    }
    const locale = selectReportAttributesLocale(state);
    if (!locale) {
        return undefined;
    }

    const session = state[ONYXKEYS.SESSION];
    const translate: LocalizedTranslate = (path, ...parameters) => translateForLocale(locale, path, ...parameters);
    const formatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) =>
        formatPhoneNumberWithCountryCode(phoneNumber, state[ONYXKEYS.COUNTRY_CODE] ?? CONST.DEFAULT_COUNTRY_CODE);
    const getCurrencyDecimals = (currencyCode: string | undefined) => state[ONYXKEYS.CURRENCY_LIST]?.[currencyCode ?? '']?.decimals ?? CONST.DEFAULT_CURRENCY_DECIMALS;

    visited.add(report.reportID);
    try {
        return {
            rawReportName,
            reportName: computeReportName({
                report,
                reports: selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT),
                policies: selectOnyxCollection(state, ONYXKEYS.COLLECTION.POLICY),
                transactions: selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION),
                allReportNameValuePairs: selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS),
                personalDetailsList: selectPersonalDetails(state) ?? {},
                reportActions: selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_ACTIONS),
                currentUserAccountID: session?.accountID,
                currentUserLogin: session?.email ?? '',
                translate,
                dateFnsLocale: IntlStore.getDateFnsLocale(locale),
                allPolicyTags: selectOnyxCollection(state, ONYXKEYS.COLLECTION.POLICY_TAGS),
                conciergeReportID: state[ONYXKEYS.CONCIERGE_REPORT_ID] ?? undefined,
                getRelatedReportName: (relatedReportID) => selectReportName(state, relatedReportID, getTransactionIndex, visited)?.reportName,
                reportTransactions: getTransactionBuckets(getTransactionIndex),
                isTrackIntentUser: isTrackIntentUserSelector(state[ONYXKEYS.NVP_INTRO_SELECTED]),
                convertToDisplayString: (amount, currency) => convertToDisplayStringForLocale(locale, amount, currency, getCurrencyDecimals),
                convertToDisplayStringWithoutCurrency: (amount, currency = CONST.CURRENCY.USD) =>
                    convertToDisplayStringWithoutCurrencyForLocale(locale, amount, currency, getCurrencyDecimals),
                getCurrencySymbol: (currencyCode) => state[ONYXKEYS.CURRENCY_LIST]?.[currencyCode]?.symbol,
                pendingDeleteMemberAccountIDs: getPendingDeleteMemberAccountIDs(state[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`]?.pendingChatMembers),
                formatPhoneNumber,
                rules: selectOnyxCollection(state, ONYXKEYS.COLLECTION.RULE),
            }),
        };
    } finally {
        visited.delete(report.reportID);
    }
}

function selectIsEmptyReport(state: OnyxStateView, reportID: string | undefined): boolean | undefined {
    const report = selectReport(state, reportID);
    if (!report || !isValidReport(report)) {
        return undefined;
    }
    if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
        return getLastComputedReportAttributes().reports[report.reportID]?.isEmpty;
    }
    return generateIsEmptyReport(report, isArchivedReport(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]));
}

function selectReportDetails(state: OnyxStateView, reportID: string | undefined): ReportDetails | undefined {
    const report = selectReport(state, reportID);
    if (!report || !isValidReport(report)) {
        return undefined;
    }
    if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
        const cached = getLastComputedReportAttributes().reports[report.reportID];
        return cached && {isEmpty: cached.isEmpty, reportErrors: cached.reportErrors, oneTransactionThreadReportID: cached.oneTransactionThreadReportID};
    }
    const isArchived = isArchivedReport(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]);
    const actions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`];
    return {
        isEmpty: generateIsEmptyReport(report, isArchived),
        oneTransactionThreadReportID: getOneTransactionThreadReportID(report, selectReport(state, report.chatReportID), actions, getIsOffline()),
        reportErrors: getAllReportErrors(
            report,
            actions,
            selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION),
            state[ONYXKEYS.SESSION]?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
            isArchived,
            selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT),
            {reportActions: selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_ACTIONS), locale: selectReportAttributesLocale(state)},
        ),
    };
}

function selectBaseReportStatus(state: OnyxStateView, report: Report, getIndex: () => ReportRelationshipIndex): ReportStatus {
    const reports = selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT);
    const policies = selectOnyxCollection(state, ONYXKEYS.COLLECTION.POLICY);
    const transactions = selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION);
    const transactionViolations = selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const allReportActions = selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const reportErrorSources = {reportActions: allReportActions, locale: selectReportAttributesLocale(state)};
    const reportsTransactions = getTransactionBuckets(() => selectTransactionsByReport(state));
    const reportActions = allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`];
    const chatReport = selectReport(state, report.chatReportID);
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
        !isReportArchived && isPolicyExpenseChat(report) && report.policyID
            ? getViolatingReportIDForRBRInLHN(report, transactionViolations, policy, currentUserLogin, {
                  reports: getIndex().reportsByPolicy[report.policyID] ?? [],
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

function selectReportStatus(state: OnyxStateView, reportID: string | undefined, getIndex: () => ReportRelationshipIndex, visited = new Set<string>()): ReportStatus | undefined {
    const report = selectReport(state, reportID);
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
    const status = selectBaseReportStatus(state, report, getIndex);
    const children = getIndex().childrenByChat[report.reportID] ?? [];
    const erroredChildren: string[] = [];
    const allReportActions = selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    visited.add(report.reportID);
    for (const childID of children) {
        const childReport = selectReport(state, childID);
        const parentAction = childReport?.parentReportActionID
            ? allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReport.parentReportID}`]?.[childReport.parentReportActionID]
            : undefined;
        if (isDeletedAction(parentAction)) {
            continue;
        }
        const childStatus = selectReportStatus(state, childID, getIndex, visited);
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
            if (!child || !isActionable(child)) {
                return false;
            }
            return hasViolations(
                child.reportID,
                selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS),
                session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                session?.email ?? '',
                true,
                selectTransactionsByReport(state)[child.reportID] ?? [],
                child,
                getLoginByAccountID(child.ownerAccountID, selectPersonalDetails(state)),
                state[`${ONYXKEYS.COLLECTION.POLICY}${child.policyID}`],
            );
        }) ??
        getOldestPreviewActionID(erroredChildren, reports, chatActions) ??
        status.actionTargetReportActionID;

    return {...status, brickRoadStatus: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR, actionBadge: CONST.REPORT.ACTION_BADGE.FIX, actionTargetReportActionID};
}

export {selectIsEmptyReport, selectReportDetails, selectReportName, selectReportStatus};
export type {ReportDetails, ReportName};
