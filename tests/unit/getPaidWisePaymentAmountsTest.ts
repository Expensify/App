import getPaidWisePaymentAmounts, {
    getLatestPaidWisePaymentAmounts,
    getLatestWiseSandboxTransferState,
    isLatestWiseReceiptAvailable,
} from '@components/WisePaymentSummary/utils/getPaidWisePaymentAmounts';

import CONST from '@src/CONST';
import type {ReportAction, ReportActions} from '@src/types/onyx';
import type {OriginalMessageIOU} from '@src/types/onyx/OriginalMessage';

import createMock from '../utils/createMock';

const wisePayment: Partial<OriginalMessageIOU> = {
    fee: 129,
    rate: 0.7743,
    debitedAmount: 13044,
    creditedAmount: 10000,
    currency: CONST.CURRENCY.USD,
    creditedCurrency: CONST.CURRENCY.GBP,
};

function buildPayAction(reportActionID: string, created: string, payment: Partial<OriginalMessageIOU>): ReportAction {
    return createMock<ReportAction>({
        reportActionID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        created,
        message: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.VBBA, ...payment},
    });
}

describe('getPaidWisePaymentAmounts', () => {
    it('reads the final amounts the backend adds to the pay action', () => {
        // Given a pay action that Wise has created the transfer for
        const action = buildPayAction('1', '2026-11-05 10:00:00.000', {...wisePayment, tax: 25});

        // When its amounts are read
        const amounts = getPaidWisePaymentAmounts(action);

        // Then the payment details get every amount Wise reported, in the shape the summary card takes, with the employee's currency as the payment currency
        expect(amounts).toEqual({fee: 129, rate: 0.7743, debitedAmount: 13044, creditedAmount: 10000, currency: CONST.CURRENCY.USD, paymentCurrency: CONST.CURRENCY.GBP, tax: 25});
    });

    it('says the employee amount is an estimate when Wise did not guarantee the rate', () => {
        // Given a pay action for a transfer at a rate Wise doesn't guarantee, where the employee can end up with another amount than the one recorded
        const action = buildPayAction('1', '2026-11-05 10:00:00.000', {...wisePayment, creditedCurrency: 'KES', isFloatingRate: true});

        // When its amounts are read
        // Then Payment details gets the flag, so it can say the amount received is an estimate
        expect(getPaidWisePaymentAmounts(action)).toMatchObject({paymentCurrency: 'KES', isFloatingRate: true});
    });

    it('returns nothing until the backend adds the Wise amounts', () => {
        // Given a pay action posted at Pay, before Wise created the transfer
        const action = buildPayAction('1', '2026-11-05 10:00:00.000', {currency: CONST.CURRENCY.USD});

        // When its amounts are read
        // Then there are none, so the message stays the regular paid message without a link
        expect(getPaidWisePaymentAmounts(action)).toBeUndefined();
    });

    it('reads a payment in the company currency too', () => {
        // Given a Wise payment to an employee whose bank account is in the company currency
        const action = buildPayAction('1', '2026-11-05 10:00:00.000', {...wisePayment, fee: 0, rate: 1, debitedAmount: 10000, creditedCurrency: CONST.CURRENCY.USD});

        // When its amounts are read
        // Then they are there, so View details shows the same card as the quote did, with no conversion
        expect(getPaidWisePaymentAmounts(action)).toMatchObject({currency: CONST.CURRENCY.USD, paymentCurrency: CONST.CURRENCY.USD, rate: 1});
    });

    it('ignores actions that are not payments', () => {
        // Given an expense created with the same amount fields
        const action = createMock<ReportAction>({
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, ...wisePayment},
        });

        // When its amounts are read
        // Then only a pay action can carry a Wise payment
        expect(getPaidWisePaymentAmounts(action)).toBeUndefined();
    });

    describe('getLatestPaidWisePaymentAmounts', () => {
        it('picks the payment that stands when the report was paid again', () => {
            // Given a payment that was cancelled and a later one with a different rate
            const cancelledPayment = buildPayAction('1', '2026-11-05 10:00:00.000', wisePayment);
            const laterPayment = buildPayAction('2', '2026-11-06 10:00:00.000', {...wisePayment, rate: 0.75});
            const reportActions: ReportActions = {[cancelledPayment.reportActionID]: cancelledPayment, [laterPayment.reportActionID]: laterPayment};

            // When the payment details read the report's actions
            const amounts = getLatestPaidWisePaymentAmounts(reportActions);

            // Then they show the later payment
            expect(amounts?.rate).toBe(0.75);
        });
    });

    describe('isLatestWiseReceiptAvailable', () => {
        it('follows the flag on the payment that stands', () => {
            // Given a cancelled payment whose receipt was available and a later payment Wise has not sent yet
            const cancelledPayment = buildPayAction('1', '2026-11-05 10:00:00.000', {...wisePayment, isWiseReceiptAvailable: true});
            const laterPayment = buildPayAction('2', '2026-11-06 10:00:00.000', wisePayment);
            const reportActions: ReportActions = {[cancelledPayment.reportActionID]: cancelledPayment, [laterPayment.reportActionID]: laterPayment};

            // When the payment details check for a receipt
            // Then there is none, because the cancelled transfer's receipt is not for the payment that stands
            expect(isLatestWiseReceiptAvailable(reportActions)).toBe(false);
        });

        it('is available once the backend flags the latest payment', () => {
            // Given a Wise payment whose transfer has left Wise
            const payment = buildPayAction('1', '2026-11-05 10:00:00.000', {...wisePayment, isWiseReceiptAvailable: true});

            // When the payment details check for a receipt
            // Then Download receipt can show
            expect(isLatestWiseReceiptAvailable({[payment.reportActionID]: payment})).toBe(true);
        });
    });

    describe('getLatestWiseSandboxTransferState', () => {
        it.each([
            [undefined, undefined, undefined],
            [true, undefined, CONST.WISE.TRANSFER_STATE.INCOMING_PAYMENT_WAITING],
            [true, CONST.WISE.TRANSFER_STATE.FUNDS_CONVERTED, CONST.WISE.TRANSFER_STATE.FUNDS_CONVERTED],
        ])('reads %s sandbox payment with transfer state %s as %s', (isWiseSandbox, wiseTransferState, expected) => {
            // Given a Wise payment that may have gone through the sandbox, with the transfer state the server copied from Wise's webhooks, if any
            const payment = buildPayAction('1', '2026-11-05 10:00:00.000', {...wisePayment, isWiseSandbox, wiseTransferState});

            // When the report header reads the sandbox transfer state
            // Then a real payment has none, and a sandbox payment without a webhook yet waits for the money, where every transfer starts
            expect(getLatestWiseSandboxTransferState({[payment.reportActionID]: payment})).toBe(expected);
        });
    });
});
