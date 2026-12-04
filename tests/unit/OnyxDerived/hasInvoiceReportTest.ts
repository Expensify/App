import hasInvoiceReportConfig from '@libs/actions/OnyxDerived/configs/hasInvoiceReport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

function collection(...reports: Report[]): OnyxCollection<Report> {
    return Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report]));
}

const invoice: Report = {reportID: '1', type: CONST.REPORT.TYPE.INVOICE};
const expenseReport: Report = {reportID: '2', type: CONST.REPORT.TYPE.EXPENSE};
const invoiceRoom: Report = {reportID: '3', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.INVOICE};

describe('hasInvoiceReport', () => {
    it('is true when the user has an invoice report', () => {
        // Given an invoice the user received, next to other reports
        const reports = collection(expenseReport, invoiceRoom, invoice);

        // When the value is computed
        // Then it is true, so the Invoices search shows even without a workspace that sends invoices
        expect(hasInvoiceReportConfig.compute([reports], {})).toBe(true);
    });

    it('is false without an invoice report', () => {
        // Given an expense report and an invoice room, which is the chat invoices are sent in and not an invoice itself
        const reports = collection(expenseReport, invoiceRoom);

        // When the value is computed
        // Then it is false, so the Invoices search is not shown for reports that the invoice type filter would not return
        expect(hasInvoiceReportConfig.compute([reports], {})).toBe(false);
    });

    it('is false before reports load', () => {
        // Given no reports in Onyx yet
        // When the value is computed
        // Then it is false, so the Invoices search stays hidden until an invoice arrives
        expect(hasInvoiceReportConfig.compute([undefined], {})).toBe(false);
    });

    it('checks only the changed reports while there is no invoice', () => {
        // Given no invoice so far, and a stale invoice outside the delta, which only a full scan would see
        const reports = collection(expenseReport, invoice);
        const sourceValues = {[ONYXKEYS.COLLECTION.REPORT]: {[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]: expenseReport}};

        // When a non-invoice report changes
        // Then it stays false without walking the whole collection
        expect(hasInvoiceReportConfig.compute([reports], {currentValue: false, sourceValues})).toBe(false);
    });

    it('turns true when a changed report is an invoice', () => {
        // Given no invoice so far
        const reports = collection(expenseReport, invoice);
        const sourceValues = {[ONYXKEYS.COLLECTION.REPORT]: {[`${ONYXKEYS.COLLECTION.REPORT}${invoice.reportID}`]: invoice}};

        // When an invoice arrives
        // Then it is true, as the changed report is an invoice
        expect(hasInvoiceReportConfig.compute([reports], {currentValue: false, sourceValues})).toBe(true);
    });

    it('scans again when the last invoice goes away', () => {
        // Given an invoice that was removed
        const reports = collection(expenseReport);
        const sourceValues = {[ONYXKEYS.COLLECTION.REPORT]: {[`${ONYXKEYS.COLLECTION.REPORT}${invoice.reportID}`]: undefined}};

        // When the value was true
        // Then the full scan turns it false
        expect(hasInvoiceReportConfig.compute([reports], {currentValue: true, sourceValues})).toBe(false);
    });

    it('stays true without a full scan when no report is removed', () => {
        // Given an invoice so far, and a collection that no longer holds one, which only a full scan would see
        const reports = collection(expenseReport);
        const sourceValues = {[ONYXKEYS.COLLECTION.REPORT]: {[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]: expenseReport}};

        // When a report that still exists changes
        // Then it stays true, because a report never stops being an invoice and only a removed one can take it away
        expect(hasInvoiceReportConfig.compute([reports], {currentValue: true, sourceValues})).toBe(true);
    });

    it('scans the whole collection on the first compute even with a delta', () => {
        // Given no value computed yet, and an invoice outside the delta
        const reports = collection(expenseReport, invoice);
        const sourceValues = {[ONYXKEYS.COLLECTION.REPORT]: {[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]: expenseReport}};

        // When the value is computed for the first time
        // Then it is true, since there is no earlier value the delta could build on
        expect(hasInvoiceReportConfig.compute([reports], {currentValue: undefined, sourceValues})).toBe(true);
    });
});
