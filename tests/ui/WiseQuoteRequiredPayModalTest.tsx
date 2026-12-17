import {render} from '@testing-library/react-native';

import WiseQuoteRequiredPayModal from '@components/WiseQuoteRequiredPayModal';

import usePayWithWiseQuote from '@hooks/usePayWithWiseQuote';

import type {PayMoneyRequestFunctionParams} from '@libs/actions/IOU/PayMoneyRequest';
import {followPaymentWithoutWiseQuote, settlePaymentWithoutWiseQuote} from '@libs/actions/PaymentsWithoutWiseQuote';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/usePayWithWiseQuote', () => jest.fn());

const REPORT_ID = '1';
const OTHER_REPORT_ID = '2';
const mockConfirmWiseQuoteAndPay = jest.fn();
jest.mocked(usePayWithWiseQuote).mockReturnValue({payWithWiseQuote: jest.fn(), confirmWiseQuoteAndPay: mockConfirmWiseQuoteAndPay});

describe('WiseQuoteRequiredPayModal', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockConfirmWiseQuoteAndPay.mockClear();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('shows the quote for the payment the backend asked one for, once', async () => {
        // Given a payment sent from a Wise account without a quote, whose response asked for a quote
        const payment = createMock<PayMoneyRequestFunctionParams>({iouReport: createMock<Report>({reportID: REPORT_ID})});
        followPaymentWithoutWiseQuote(REPORT_ID, payment);
        settlePaymentWithoutWiseQuote(REPORT_ID, true);
        render(<WiseQuoteRequiredPayModal />);

        // When the backend asks for a quote
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED, {reportID: REPORT_ID});
        await waitForBatchedUpdatesWithAct();

        // Then the quote opens for that same payment, and the signal is cleared so it doesn't open again
        expect(mockConfirmWiseQuoteAndPay).toHaveBeenCalledTimes(1);
        expect(mockConfirmWiseQuoteAndPay).toHaveBeenCalledWith(payment);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED)).toBeUndefined();
    });

    it('shows a quote for every payment whose response reached Onyx in the same batch', async () => {
        // Given two payments sent without a quote whose responses both asked for one, as when queued writes flush together
        const payment = createMock<PayMoneyRequestFunctionParams>({iouReport: createMock<Report>({reportID: REPORT_ID})});
        const otherPayment = createMock<PayMoneyRequestFunctionParams>({iouReport: createMock<Report>({reportID: OTHER_REPORT_ID})});
        followPaymentWithoutWiseQuote(REPORT_ID, payment);
        followPaymentWithoutWiseQuote(OTHER_REPORT_ID, otherPayment);
        settlePaymentWithoutWiseQuote(REPORT_ID, true);
        settlePaymentWithoutWiseQuote(OTHER_REPORT_ID, true);
        render(<WiseQuoteRequiredPayModal />);

        // When the signal arrives naming only the last report, since both responses set the same key
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED, {reportID: OTHER_REPORT_ID});
        await waitForBatchedUpdatesWithAct();

        // Then both quotes open, so neither payment is left unpaid without an error
        expect(mockConfirmWiseQuoteAndPay).toHaveBeenCalledTimes(2);
        expect(mockConfirmWiseQuoteAndPay).toHaveBeenCalledWith(payment);
        expect(mockConfirmWiseQuoteAndPay).toHaveBeenCalledWith(otherPayment);
    });

    it('shows the quote again when a later payment is rejected for having none', async () => {
        // Given a payment whose quote already opened, which cleared the signal
        const payment = createMock<PayMoneyRequestFunctionParams>({iouReport: createMock<Report>({reportID: REPORT_ID})});
        followPaymentWithoutWiseQuote(REPORT_ID, payment);
        settlePaymentWithoutWiseQuote(REPORT_ID, true);
        render(<WiseQuoteRequiredPayModal />);
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED, {reportID: REPORT_ID});
        await waitForBatchedUpdatesWithAct();

        // When the admin pays the same report again without a quote and the backend asks for one again
        followPaymentWithoutWiseQuote(REPORT_ID, payment);
        settlePaymentWithoutWiseQuote(REPORT_ID, true);
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED, {reportID: REPORT_ID});
        await waitForBatchedUpdatesWithAct();

        // Then the quote opens again, since each signal is a new rejection even for the same report
        expect(mockConfirmWiseQuoteAndPay).toHaveBeenCalledTimes(2);
    });

    it('does nothing when the payment is not kept', async () => {
        // Given no payment kept for the report
        render(<WiseQuoteRequiredPayModal />);

        // When the signal arrives
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED, {reportID: REPORT_ID});
        await waitForBatchedUpdatesWithAct();

        // Then no quote opens
        expect(mockConfirmWiseQuoteAndPay).not.toHaveBeenCalled();
    });
});
