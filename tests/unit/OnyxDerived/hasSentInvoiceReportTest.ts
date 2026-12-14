import hasSentInvoiceReportConfig from '@libs/actions/OnyxDerived/configs/hasSentInvoiceReport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Session} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

function collection(...reports: Report[]): OnyxCollection<Report> {
    return Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report]));
}

function delta(...entries: Array<[string, Report | undefined]>) {
    return {
        [ONYXKEYS.COLLECTION.REPORT]: Object.fromEntries(entries.map(([reportID, report]) => [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report])),
    };
}

const currentUserAccountID = 1;
const otherAccountID = 2;
const session: Session = {accountID: currentUserAccountID};

const sentInvoice: Report = {
    reportID: '1',
    type: CONST.REPORT.TYPE.INVOICE,
    ownerAccountID: currentUserAccountID,
};
const receivedInvoice: Report = {
    reportID: '4',
    type: CONST.REPORT.TYPE.INVOICE,
    ownerAccountID: otherAccountID,
};
const expenseReport: Report = {
    reportID: '2',
    type: CONST.REPORT.TYPE.EXPENSE,
    ownerAccountID: currentUserAccountID,
};
const invoiceRoom: Report = {
    reportID: '3',
    type: CONST.REPORT.TYPE.CHAT,
    chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
};

describe('hasSentInvoiceReport', () => {
    it('is true when the user has sent an invoice', () => {
        // Given an invoice the user sent, next to other reports
        const reports = collection(expenseReport, invoiceRoom, sentInvoice);

        // When the value is computed
        // Then it is true, so the type filter keeps the invoice option even after the user can no longer send invoices
        expect(hasSentInvoiceReportConfig.compute([reports, session], {})).toBe(true);
    });

    it('is false when the user has only received invoices', () => {
        // Given an invoice another account sent to the user, and an invoice room, which is not an invoice itself
        const reports = collection(expenseReport, invoiceRoom, receivedInvoice);

        // When the value is computed
        // Then it is false, since a type:invoice search returns only invoices the user sent
        expect(hasSentInvoiceReportConfig.compute([reports, session], {})).toBe(false);
    });

    it('is false before reports or the session load', () => {
        // Given no reports, or no accountID to tell the sender by
        // When the value is computed
        // Then it is false, so the invoice option is not offered for invoices that can't be attributed to the user
        expect(hasSentInvoiceReportConfig.compute([undefined, session], {})).toBe(false);
        expect(hasSentInvoiceReportConfig.compute([collection(sentInvoice), undefined], {})).toBe(false);
    });

    it('checks only the changed reports while there is no sent invoice', () => {
        // Given no sent invoice so far, and a stale sent invoice outside the delta, which only a full scan would see
        const reports = collection(expenseReport, sentInvoice);

        // When a non-invoice report changes
        // Then it stays false without walking the whole collection
        expect(
            hasSentInvoiceReportConfig.compute([reports, session], {
                currentValue: false,
                sourceValues: delta(['2', expenseReport]),
            }),
        ).toBe(false);
    });

    it('turns true when a changed report is a sent invoice', () => {
        // Given no sent invoice so far
        const reports = collection(expenseReport, sentInvoice);

        // When an invoice the user sent arrives
        // Then it is true
        expect(
            hasSentInvoiceReportConfig.compute([reports, session], {
                currentValue: false,
                sourceValues: delta(['1', sentInvoice]),
            }),
        ).toBe(true);
    });

    it('stays false when a changed report is a received invoice', () => {
        // Given no sent invoice so far
        const reports = collection(expenseReport, receivedInvoice);

        // When an invoice sent to the user arrives
        // Then it stays false, since the user did not send it
        expect(
            hasSentInvoiceReportConfig.compute([reports, session], {
                currentValue: false,
                sourceValues: delta(['4', receivedInvoice]),
            }),
        ).toBe(false);
    });

    it('scans again when the last sent invoice goes away', () => {
        // Given a sent invoice that was removed
        const reports = collection(expenseReport);

        // When the value was true
        // Then the full scan turns it false
        expect(
            hasSentInvoiceReportConfig.compute([reports, session], {
                currentValue: true,
                sourceValues: delta(['1', undefined]),
            }),
        ).toBe(false);
    });

    it('stays true without a full scan when no report is removed', () => {
        // Given a sent invoice so far, and a collection that no longer holds one, which only a full scan would see
        const reports = collection(expenseReport);

        // When a report that still exists changes
        // Then it stays true, because a report never stops being an invoice nor changes its sender
        expect(
            hasSentInvoiceReportConfig.compute([reports, session], {
                currentValue: true,
                sourceValues: delta(['2', expenseReport]),
            }),
        ).toBe(true);
    });

    it('scans the whole collection on the first compute even with a delta', () => {
        // Given no value computed yet, and a sent invoice outside the delta
        const reports = collection(expenseReport, sentInvoice);

        // When the value is computed for the first time
        // Then it is true, since there is no earlier value the delta could build on
        expect(
            hasSentInvoiceReportConfig.compute([reports, session], {
                currentValue: undefined,
                sourceValues: delta(['2', expenseReport]),
            }),
        ).toBe(true);
    });

    it('scans the whole collection when the session changes', () => {
        // Given a value computed for another account, and an invoice this account sent outside the report delta
        const reports = collection(expenseReport, sentInvoice);

        // When the session changes to this account
        // Then it is rebuilt for the new account, which has sent an invoice
        expect(
            hasSentInvoiceReportConfig.compute([reports, session], {
                currentValue: false,
                sourceValues: delta(['2', expenseReport]),
                triggeredKeys: new Set([ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.SESSION]),
            }),
        ).toBe(true);
    });
});
