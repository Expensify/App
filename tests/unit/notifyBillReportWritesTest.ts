import notifyBillReportWrites, {hasBillOrInvoiceReportUpdate} from '@libs/actions/notifyBillReportWrites';
import {prepareRequest} from '@libs/API/makeRequest';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('notifyBillReportWrites', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('detects bill, invoice, and bill-pay report updates including collection updates', () => {
        // Given single report updates and a collection update carrying bill or invoice reports
        const billUpdate = [{key: `${ONYXKEYS.COLLECTION.REPORT}1`, value: {type: CONST.REPORT.TYPE.BILL}}];
        const invoiceUpdate = [{key: `${ONYXKEYS.COLLECTION.REPORT}2`, value: {type: CONST.REPORT.TYPE.INVOICE}}];
        const billPayFlagUpdate = [{key: `${ONYXKEYS.COLLECTION.REPORT}3`, value: {isBillPayReport: true}}];
        const collectionUpdate = [{key: ONYXKEYS.COLLECTION.REPORT, value: {[`${ONYXKEYS.COLLECTION.REPORT}4`]: {type: CONST.REPORT.TYPE.BILL}}}];

        // When each batch is inspected
        // Then every batch is detected as a bill or invoice report write
        expect(hasBillOrInvoiceReportUpdate(billUpdate)).toBe(true);
        expect(hasBillOrInvoiceReportUpdate(invoiceUpdate)).toBe(true);
        expect(hasBillOrInvoiceReportUpdate(billPayFlagUpdate)).toBe(true);
        expect(hasBillOrInvoiceReportUpdate(collectionUpdate)).toBe(true);
    });

    it('ignores unrelated reports, removals, and non-report keys', async () => {
        // Given a batch containing an expense report, a chat report, a report removal, and a transaction update
        const unrelatedUpdates = [
            {key: `${ONYXKEYS.COLLECTION.REPORT}1`, value: {type: CONST.REPORT.TYPE.EXPENSE}},
            {key: `${ONYXKEYS.COLLECTION.REPORT}2`, value: {type: CONST.REPORT.TYPE.CHAT, lastReadTime: '2026-12-25'}},
            {key: `${ONYXKEYS.COLLECTION.REPORT}3`, value: null},
            {key: `${ONYXKEYS.COLLECTION.TRANSACTION}4`, value: {type: CONST.REPORT.TYPE.BILL}},
        ];

        // When notifyBillReportWrites processes the batch
        notifyBillReportWrites(unrelatedUpdates);
        await waitForBatchedUpdates();

        // Then RAM_ONLY_BILL_REPORT_WRITE_ID stays unset so unfocused watchers do not scan reports
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID)).toBeUndefined();
    });

    it('increments RAM_ONLY_BILL_REPORT_WRITE_ID for each bill or invoice batch', async () => {
        // Given a bill report batch followed by an invoice report batch
        // When notifyBillReportWrites runs for each batch
        notifyBillReportWrites([{key: `${ONYXKEYS.COLLECTION.REPORT}1`, value: {type: CONST.REPORT.TYPE.BILL}}]);
        await waitForBatchedUpdates();
        const firstWriteID = await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID);

        notifyBillReportWrites([{key: `${ONYXKEYS.COLLECTION.REPORT}2`, value: {type: CONST.REPORT.TYPE.INVOICE}}]);
        await waitForBatchedUpdates();
        const secondWriteID = await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID);

        // Then each batch writes a strictly increasing counter value
        expect(typeof firstWriteID).toBe('number');
        expect(secondWriteID).toBe(Number(firstWriteID) + 1);
    });

    it('notifies after applying optimistic data when a write creates a bill', async () => {
        // Given a CreateBill write request whose optimisticData merges a new bill report
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}optimisticBill1` as const;

        // When prepareRequest applies optimisticData
        prepareRequest(
            WRITE_COMMANDS.CREATE_BILL,
            CONST.API_REQUEST_TYPE.WRITE,
            {
                domain: 'receiver.com',
                submitterEmail: 'vendor@vendor.com',
                merchant: 'Desk',
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                date: '2026-12-25',
                reportID: 'optimisticBill1',
                invoiceReportID: 'optimisticInvoice1',
            },
            {
                optimisticData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: reportKey,
                        value: {
                            reportID: 'optimisticBill1',
                            type: CONST.REPORT.TYPE.BILL,
                        },
                    },
                ],
            },
        );
        await waitForBatchedUpdates();

        // Then the optimistic bill is stored and the bill write signal increments so unfocused menus update
        expect((await getOnyxValue(reportKey))?.type).toBe(CONST.REPORT.TYPE.BILL);
        expect(typeof (await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID))).toBe('number');
    });
});
