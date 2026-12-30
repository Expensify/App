/**
 * Checks on a report's type, state and status. This file never imports ReportUtils, so modules whose graph reaches ReportUtils
 * (like TransactionUtils/violations) can use them without an import cycle.
 */
import CONST from '@src/CONST';
import type {OnyxInputOrEntry, Report} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * Returns true if report is still being processed
 */
function isProcessingReport(report: OnyxEntry<Report>): boolean {
    return report?.stateNum === CONST.REPORT.STATE_NUM.SUBMITTED && report?.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED;
}

type Thread = {
    parentReportID: string;
    parentReportActionID: string;
} & Report;

/**
 * True when the report has a parent report action. That includes expense reports, tasks and transaction threads as well as
 * chat threads; use isChatThread to match chat threads only.
 */
function isThread(report: OnyxInputOrEntry<Report>): report is Thread {
    return !!(report?.parentReportID && report?.parentReportActionID);
}

function isReport(value: unknown): value is Report {
    return typeof value === 'object' && value !== null && 'reportID' in value && typeof value.reportID === 'string';
}

function isIOUReport(report: OnyxInputOrEntry<Report> | null): boolean {
    return report?.type === CONST.REPORT.TYPE.IOU;
}

function isInvoiceReport(report: OnyxInputOrEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.INVOICE;
}

/**
 * Checks if the supplied report is an expense report in Open state and status.
 */
function isOpenExpenseReport(report: OnyxInputOrEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.EXPENSE && report?.stateNum === CONST.REPORT.STATE_NUM.OPEN && report?.statusNum === CONST.REPORT.STATUS_NUM.OPEN;
}

/**
 * Whether the Money Request report is settled.
 */
function isSettled(report: OnyxInputOrEntry<Report> | undefined): boolean {
    if (!report) {
        return false;
    }

    if (isEmptyObject(report)) {
        return false;
    }

    // In case the payment is scheduled and we are waiting for the payee to set up their wallet,
    // consider the report as paid as well.
    if (report.isWaitingOnBankAccount && report.statusNum === CONST.REPORT.STATUS_NUM.APPROVED) {
        return false;
    }

    return report?.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED;
}

/**
 * Canceling or bouncing a payment on a policy with optional approval leaves the report Submitted and Closed. Like
 * Approved and Closed, the report is closed without an approval step and can still be paid.
 */
function isDoneReportStatus(stateNum: number | undefined, statusNum: number | undefined): boolean {
    return (stateNum === CONST.REPORT.STATE_NUM.APPROVED || stateNum === CONST.REPORT.STATE_NUM.SUBMITTED) && statusNum === CONST.REPORT.STATUS_NUM.CLOSED;
}

export {isDoneReportStatus, isProcessingReport, isIOUReport, isInvoiceReport, isOpenExpenseReport, isReport, isSettled, isThread};
export type {Thread};
