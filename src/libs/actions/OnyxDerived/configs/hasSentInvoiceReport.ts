import {isInvoiceReport} from '@libs/ReportUtils';

import createOnyxDerivedValueConfig from '@userActions/OnyxDerived/createOnyxDerivedValueConfig';
import {hasKeyTriggeredCompute} from '@userActions/OnyxDerived/utils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/** An invoice report is owned by the account that sent it, which is also the only account `type:invoice` returns it to. */
function isSentInvoiceReport(report: OnyxEntry<Report>, accountID: number | undefined): boolean {
    return !!accountID && isInvoiceReport(report) && report?.ownerAccountID === accountID;
}

/**
 * Whether the user has sent an invoice report, which keeps the invoice option of the Search type filter for someone who
 * sent invoices but can't send them anymore. Received invoices don't count, since a `type:invoice` search never returns
 * them. Computed once here rather than in every type filter. An unchanged result is the same boolean, so the engine
 * skips the write and no subscriber is notified.
 */
export default createOnyxDerivedValueConfig({
    key: ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT,
    // The sender is told apart by the current accountID, so the value is rebuilt when it changes.
    dependencies: [ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.SESSION],
    compute: ([reports, session], {currentValue, sourceValues, triggeredKeys}) => {
        const accountID = session?.accountID;
        const reportUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT];
        const scanAllReports = () => Object.values(reports ?? {}).some((report) => isSentInvoiceReport(report, accountID));

        // The first flush after a reload has no delta, and the restored value can disagree with the restored reports, so
        // it is rebuilt. A session change can switch the sender, so it is rebuilt too. The scan stops at the first match.
        if (currentValue === undefined || !reportUpdates || hasKeyTriggeredCompute(ONYXKEYS.SESSION, triggeredKeys)) {
            return scanAllReports();
        }

        const changedReportKeys = Object.keys(reportUpdates);

        // A report never stops being an invoice nor changes its sender, so only a removed report can take the last sent
        // invoice away. Any other change keeps the value without walking the whole collection, which changes on nearly
        // every message.
        if (currentValue) {
            return changedReportKeys.some((reportKey) => !reports?.[reportKey]) ? scanAllReports() : true;
        }

        // Without a sent invoice so far, only the changed reports can add one. A removed report is undefined in the
        // collection, so it never counts.
        return changedReportKeys.some((reportKey) => isSentInvoiceReport(reports?.[reportKey], accountID));
    },
});
