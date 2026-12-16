/**
 * Messages, subtitles and list names built from report names. They live outside ReportUtils because they need
 * ReportNameUtils, which imports ReportUtils.
 */
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import type {ParentNavigationSummaryParams} from '@src/languages/params';
import type {PersonalDetailsList, Policy, Report, ReportAction, Transaction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import type {GetReportPreviewMessageBaseParams} from './ReportUtils';

import {isBillReport} from './BillUtils';
import {getEnvironmentURL} from './Environment/Environment';
import getReportURLForCurrentContext from './Navigation/helpers/getReportURLForCurrentContext';
import Parser from './Parser';
import {getAllPersonalDetails, getPersonalDetail} from './PersonalDetailsStore';
import {getMessageOfOldDotReportAction, getReportAction} from './ReportActionsUtils';
import {getInvoicePayerName, getInvoiceReportName, getReportName} from './ReportNameUtils';
import {getReportFromStore} from './ReportStore';
import {
    findSelfDMReportID,
    getDisplayNameForParticipant,
    getInvoiceReceiverPersonalDetail,
    getParentReport,
    getPolicyName,
    getReportForHeader,
    isArchivedNonExpenseReport,
    isConciergeChatReport,
    isCurrentUserInvoiceReceiver,
    isExpenseReport,
    isInvoiceReport,
    isInvoiceRoom,
    isIOUReport,
} from './ReportUtils';

let environmentURL: string;
getEnvironmentURL().then((url: string) => (environmentURL = url));

type GetParentNavigationSubtitleParams = {
    report: OnyxEntry<Report>;

    /** The policy the subtitle names as the workspace. On an invoice this is the sender's workspace, as opposed to `invoiceReceiverPolicy`. */
    policy: OnyxEntry<Policy>;

    /**
     * The policy of the business receiving the invoice, i.e. the policy whose ID `getInvoiceReceiverPolicyID` reads
     * off the parent report. Only used for invoice reports and invoice rooms.
     */
    invoiceReceiverPolicy: OnyxEntry<Policy>;

    translate: LocalizedTranslate;

    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];

    /** The parent report's resolved name, which takes precedence over the `reportName` stored on the parent report. */
    parentReportName: string | undefined;

    isParentReportArchived?: boolean;

    currentUserAccountID: number | undefined;
};

/**
 * Gets the parent navigation subtitle for the report
 */
function getParentNavigationSubtitle({
    report,
    policy,
    invoiceReceiverPolicy,
    translate,
    formatPhoneNumber,
    parentReportName,
    isParentReportArchived = false,
    currentUserAccountID,
}: GetParentNavigationSubtitleParams): ParentNavigationSummaryParams {
    // Bills have no parent chat, so their subtitle contains only the policy name.
    if (isBillReport(report)) {
        return {workspaceName: getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')})};
    }

    const parentReport = getParentReport(report);

    if (isEmptyObject(parentReport)) {
        const ownerAccountID = report?.ownerAccountID;
        const personalDetails = getPersonalDetail(ownerAccountID);
        const login = personalDetails ? personalDetails.login : null;

        const reportOwnerDisplayName =
            getDisplayNameForParticipant({
                accountID: ownerAccountID,
                shouldRemoveDomain: true,
                formatPhoneNumber,
                hiddenTranslation: translate('common.hidden'),
            }) || login;

        if (isExpenseReport(report)) {
            return {
                reportName: translate('workspace.common.policyExpenseChatName', reportOwnerDisplayName ?? ''),
                workspaceName: getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')}),
            };
        }
        if (isIOUReport(report)) {
            return {reportName: reportOwnerDisplayName ?? ''};
        }
        return {};
    }

    const parentReportAction = getReportAction(report?.parentReportID, report?.parentReportActionID);
    if (parentReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD) {
        return {
            reportName: getMessageOfOldDotReportAction(translate, parentReportAction, false),
        };
    }

    if (isInvoiceReport(report) || isInvoiceRoom(parentReport)) {
        const senderWorkspaceName = getPolicyName({report: parentReport, policy, unavailableTranslation: translate('workspace.common.unavailable')});
        const isCurrentUserReceiver = isCurrentUserInvoiceReceiver(parentReport, currentUserAccountID);
        const invoiceReceiverPersonalDetail = getInvoiceReceiverPersonalDetail(parentReport, getAllPersonalDetails());
        const invoicePayerName = getInvoicePayerName(parentReport, translate, formatPhoneNumber, invoiceReceiverPersonalDetail, invoiceReceiverPolicy);

        let reportName = senderWorkspaceName;
        if (!isCurrentUserReceiver && invoicePayerName) {
            reportName = `${senderWorkspaceName} & ${invoicePayerName}`;
        }

        if (isArchivedNonExpenseReport(parentReport, isParentReportArchived)) {
            reportName += ` (${translate('common.archived')})`;
        }

        return {
            reportName,
        };
    }

    return {
        reportName: parentReportName ?? parentReport.reportName ?? '',
        workspaceName: getPolicyName({report: parentReport, policy, returnEmptyIfNotFound: true}),
    };
}

/**
 * Get the report preview message to copy to the clipboard.
 *
 * This returns the report name (or the report action's child report name as a fallback), which is
 * derived from report action content. Report action text is in English only, so this never needs
 * `translateLocal`.
 */
function getReportPreviewMessageForCopy(
    params: Pick<GetReportPreviewMessageBaseParams, 'reportOrID' | 'iouReportAction' | 'originalReportAction'> & {derivedReportName: string | undefined},
): string {
    const {reportOrID, iouReportAction = null, derivedReportName} = params;
    const originalReportAction = params.originalReportAction ?? iouReportAction;
    const report = typeof reportOrID === 'string' ? getReportFromStore(reportOrID) : reportOrID;
    if (report) {
        return getReportName(report, derivedReportName) || (originalReportAction?.childReportName ?? '');
    }
    return originalReportAction?.childReportName ?? '';
}

function getMovedTransactionMessage({
    translate,
    movedReport,
    toReportID,
    fromReportID,
    derivedReportName,
}: {
    translate: LocalizedTranslate;
    movedReport?: Report;
    toReportID?: string;
    fromReportID?: string;
    derivedReportName?: string;
}) {
    let report = movedReport;

    if (!report) {
        const toReport = getReportFromStore(toReportID);
        const fromReport = getReportFromStore(fromReportID);

        report = fromReport ?? toReport;
    }

    const reportName = Parser.htmlToText(getReportName(report, derivedReportName));
    const reportUrl = getReportURLForCurrentContext(report?.reportID);
    if (typeof fromReportID === 'undefined') {
        return reportName ? translate('iou.movedTransactionTo', reportUrl, reportName) : translate('iou.movedTransactionToAnotherReport');
    }
    return reportName ? translate('iou.movedTransactionFrom', reportUrl, reportName) : translate('iou.movedTransactionFromAnotherReport');
}

function getUnreportedTransactionMessage({
    translate,
    fromReport,
    fromReportID,
    derivedReportName,
}: {
    translate: LocalizedTranslate;
    fromReport?: Report;
    fromReportID?: string;
    derivedReportName?: string;
}) {
    let report = fromReport;
    let reportID = report?.reportID;

    if (!report) {
        report = getReportFromStore(fromReportID);
        reportID = fromReportID;
    }

    const reportName = Parser.htmlToText(getReportName(report, derivedReportName));

    let reportUrl = getReportURLForCurrentContext(reportID);

    if (reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
        reportUrl = `${environmentURL}/r/${findSelfDMReportID()}`;
        return translate('iou.unreportedTransaction', reportUrl);
    }

    return reportName ? translate('iou.movedTransactionFrom', reportUrl, reportName) : translate('iou.movedTransactionFromAnotherReport');
}

function getChatListItemReportName(
    action: ReportAction & {reportName?: string},
    report: Report | undefined,
    parentReport: OnyxEntry<Report>,
    conciergeReportID: string | undefined,
    linkedTransactions: Transaction[],
    Localize: {translate: LocalizedTranslate; formatPhoneNumber: LocaleContextProps['formatPhoneNumber']},
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    personalDetailsList: OnyxEntry<PersonalDetailsList>,
    derivedReportName: string | undefined,
): string {
    const {translate, formatPhoneNumber} = Localize;
    const reportForHeader = getReportForHeader(report, parentReport);
    if (reportForHeader && isInvoiceReport(reportForHeader)) {
        // Search snapshots of invoice reports may only carry `parentReportID` as the invoice room ID, so fall back to it
        // when `chatReportID` is missing (without mutating the Onyx report) so `getInvoiceReportName` finds the payer for an invoice with no stored name.
        const invoiceReport = reportForHeader.chatReportID ? reportForHeader : {...reportForHeader, chatReportID: reportForHeader.parentReportID};
        return getInvoiceReportName(invoiceReport, linkedTransactions, translate, formatPhoneNumber, convertToDisplayString, personalDetailsList);
    }

    if (action?.reportName) {
        return action.reportName;
    }

    if (isConciergeChatReport(report, conciergeReportID)) {
        return CONST.CONCIERGE_DISPLAY_NAME;
    }

    if (report?.reportID) {
        return getReportName(getReportFromStore(report.reportID), derivedReportName);
    }

    return getReportName(report, derivedReportName);
}

export {getChatListItemReportName, getMovedTransactionMessage, getParentNavigationSubtitle, getReportPreviewMessageForCopy, getUnreportedTransactionMessage};
