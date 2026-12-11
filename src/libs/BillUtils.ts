import CONST from '@src/CONST';
import type {OnyxInputOrEntry, Report} from '@src/types/onyx';

/** Bills are the reports that receivers approve and pay for a vendor's invoice. */
function isBillReport(report: OnyxInputOrEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.BILL;
}

/** Bills stay hidden from users without the newDotBillPay beta. */
function shouldHideBillReport(reportType: string | undefined, isBillPayBetaEnabled: boolean): boolean {
    return reportType === CONST.REPORT.TYPE.BILL && !isBillPayBetaEnabled;
}

/** Returns the account that gets a report rejected back to the start. A bill goes back to the vendor who sent its invoice. */
function getRejectToStartAccountID(report: OnyxInputOrEntry<Report>): number | undefined {
    return isBillReport(report) ? report?.billSenderAccountID : report?.ownerAccountID;
}

export {getRejectToStartAccountID, isBillReport, shouldHideBillReport};
