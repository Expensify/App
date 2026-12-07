import {isInvoiceReport} from '@libs/ReportUtils';

import createOnyxDerivedValueConfig from '@userActions/OnyxDerived/createOnyxDerivedValueConfig';

import ONYXKEYS from '@src/ONYXKEYS';

/**
 * Whether the user has an invoice report, sent or received, which keeps the invoice option of the Search type filter for
 * someone who only receives invoices. Computed once here rather than in every type filter. An unchanged result is the
 * same boolean, so the engine skips the write and no subscriber is notified.
 */
export default createOnyxDerivedValueConfig({
    key: ONYXKEYS.DERIVED.HAS_INVOICE_REPORT,
    dependencies: [ONYXKEYS.COLLECTION.REPORT],
    compute: ([reports], {currentValue, sourceValues}) => {
        const reportUpdates = sourceValues?.[ONYXKEYS.COLLECTION.REPORT];

        // The first flush after a reload has no delta, and the restored value can disagree with the restored reports, so
        // it is rebuilt. The scan stops at the first invoice it finds.
        if (currentValue === undefined || !reportUpdates) {
            return Object.values(reports ?? {}).some(isInvoiceReport);
        }

        const changedReportKeys = Object.keys(reportUpdates);

        // A report never stops being an invoice, so only a removed report can take the last invoice away. Any other
        // change keeps the value without walking the whole collection, which changes on nearly every message.
        if (currentValue) {
            return changedReportKeys.some((reportKey) => !reports?.[reportKey]) ? Object.values(reports ?? {}).some(isInvoiceReport) : true;
        }

        // Without an invoice so far, only the changed reports can add one. A removed report is undefined in the
        // collection, so it never counts as an invoice.
        return changedReportKeys.some((reportKey) => isInvoiceReport(reports?.[reportKey]));
    },
});
