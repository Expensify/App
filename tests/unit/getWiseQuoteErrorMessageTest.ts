import getWiseQuoteErrorMessage from '@libs/getWiseQuoteErrorMessage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import {convertToDisplayString, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('getWiseQuoteErrorMessage', () => {
    beforeEach(() => {
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    it("names the recipient's limit in the recipient's currency", () => {
        // Given Wise refused the quote because the employee's GoPay wallet takes at most 20,000,000 IDR
        const refusal = {code: CONST.WISE.QUOTE_ERROR_CODE.RECIPIENT_MAX_AMOUNT, limit: 2000000000, limitCurrency: 'IDR', paymentCurrency: 'IDR'};

        // When the message for the refusal is built
        const message = getWiseQuoteErrorMessage(refusal, translateLocal, convertToDisplayString);

        // Then it names the wallet's limit in rupiah, since the limit is Wise's and not converted to the report's currency
        expect(message).toBe(translateLocal('iou.wisePaymentSummary.amountAboveRecipientMaximum', {limit: 'IDR\xa020,000,000.00'}));
    });

    it("names the per-report limit in the report's currency", () => {
        // Given the server refused the quote because the report is over the domain's $20,000 limit, converted to the report's euros
        const refusal = {code: CONST.WISE.QUOTE_ERROR_CODE.REPORT_LIMIT, limit: 1712345, limitCurrency: CONST.CURRENCY.EUR, paymentCurrency: 'IDR'};

        // When the message for the refusal is built
        const message = getWiseQuoteErrorMessage(refusal, translateLocal, convertToDisplayString);

        // Then it names the limit in the report's currency, so the admin can tell how to split the report
        expect(message).toBe(translateLocal('iou.wisePaymentSummary.amountAboveReportLimit', {limit: '€17,123.45'}));
    });
});
