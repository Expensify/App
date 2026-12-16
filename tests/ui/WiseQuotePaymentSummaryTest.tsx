import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import WiseQuotePaymentSummary from '@components/WisePaymentSummary/components/WiseQuotePaymentSummary';

import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const searchReport: Report = {
    reportID: '1',
    reportName: 'Expense Report from Search',
    type: CONST.REPORT.TYPE.EXPENSE,
    currency: CONST.CURRENCY.USD,
    total: -15550,
    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
};

const wiseQuote = {
    wiseQuoteID: 'quote',
    fee: 412,
    rate: 0.8623,
    debitedAmount: 15962,
    creditedAmount: 13409,
    currency: CONST.CURRENCY.USD,
    paymentCurrency: 'EUR',
    expectedDate: '2026-11-09',
    expiresAt: '2026-11-06T17:00:00Z',
};

// Pass null for a report that only Onyx holds, as on the report page
function renderSummary(isQuoteRequired: boolean, report: Report | null = searchReport) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <WiseQuotePaymentSummary
                reportID={searchReport.reportID}
                searchReport={report ?? undefined}
                isPayingUnheldOnly={false}
                isQuoteRequired={isQuoteRequired}
            />
        </ComposeProviders>,
    );
}

describe('WiseQuotePaymentSummary', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('shows a report that only Search results hold', async () => {
        // Given a report bulk pay read from Search results, with no copy in Onyx, paid without a quote
        renderSummary(false);
        await waitForBatchedUpdatesWithAct();

        // Then its card shows the report and its amount, rather than an empty card
        expect(screen.getByText(searchReport.reportName ?? '')).toBeTruthy();
        expect(screen.getAllByText('$155.50').length).toBeGreaterThan(0);
    });

    it('shows the quote that merges into Onyx on top of a report from Search results', async () => {
        // Given a report from Search results whose only Onyx data is the quote Wise returned
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {wiseQuote});
        renderSummary(true);
        await waitForBatchedUpdatesWithAct();

        // Then the card keeps the report from Search and fills in the quote
        expect(screen.getByText(searchReport.reportName ?? '')).toBeTruthy();
        expect(screen.getByText('$159.62')).toBeTruthy();
    });

    it('shows the loader instead of the quote Search results still hold while a new quote loads', async () => {
        // Given a report from Search results that still holds an earlier quote, while the refetch has cleared the quote in Onyx
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {wiseQuote: null});
        renderSummary(true, {...searchReport, wiseQuote});
        await waitForBatchedUpdatesWithAct();

        // Then the card waits for the new quote instead of showing the old debit amount
        expect(screen.queryByText('$159.62')).toBeNull();
    });

    it('tells the payer the amount the employee receives is an estimate when Wise does not guarantee the rate', async () => {
        // Given a quote to a currency Wise floats the rate of, where the amount received can change after the payer confirms
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {wiseQuote: {...wiseQuote, paymentCurrency: 'KES', isFloatingRate: true}});

        // When the card shows the quote
        renderSummary(true);
        await waitForBatchedUpdatesWithAct();

        // Then the card says the amount received is an estimate
        expect(screen.getByText(translateLocal('iou.wisePaymentSummary.floatingRateNote', {currency: 'KES'}))).toBeTruthy();
    });

    it('shows no estimate note for a quote at a guaranteed rate', async () => {
        // Given a quote at a rate Wise guarantees, which says nothing about the rate type
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {wiseQuote});

        // When the card shows the quote
        renderSummary(true);
        await waitForBatchedUpdatesWithAct();

        // Then the amounts show without the note, since the employee receives exactly what the card says
        expect(screen.getByText('$159.62')).toBeTruthy();
        expect(screen.queryByText(translateLocal('iou.wisePaymentSummary.floatingRateNote', {currency: 'EUR'}))).toBeNull();
    });

    it("shows the notices Wise put on the quote, in Wise's words", async () => {
        // Given a quote Wise attached two notices to, one of them with a link to more details
        const notices = [
            {text: 'Alipay recipients may need to link a bank card to their wallets.', link: null},
            {text: 'Transfers to this bank can take an extra day.', link: 'https://wise.com/help/delays'},
        ];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {wiseQuote: {...wiseQuote, paymentCurrency: 'CNY', notices}});

        // When the card shows the quote
        renderSummary(true);
        await waitForBatchedUpdatesWithAct();

        // Then each notice shows under the amounts as Wise wrote it, and only the one with a link offers to learn more
        expect(screen.getByText('$159.62')).toBeTruthy();
        for (const notice of notices) {
            expect(screen.getByText(notice.text, {exact: false})).toBeTruthy();
        }
        const links = screen.getAllByRole(CONST.ROLE.LINK);
        expect(links).toHaveLength(1);
        expect(links.at(0)).toHaveTextContent(translateLocal('common.learnMore'));
        expect(links.at(0)?.props.href).toBe('https://wise.com/help/delays');
    });

    it('shows the same card for a quote from a server that sends no notices', async () => {
        // Given a quote without notices, as a server that doesn't know them sends it
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {wiseQuote});
        renderSummary(true);
        await waitForBatchedUpdatesWithAct();
        const cardWithoutNotices = JSON.stringify(screen.toJSON());

        // When the server sends the same quote with an empty list of notices
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {wiseQuote: {...wiseQuote, notices: []}});
        await waitForBatchedUpdatesWithAct();

        // Then nothing is added to the card
        expect(JSON.stringify(screen.toJSON())).toBe(cardWithoutNotices);
    });

    it('hides the notices of a payment that needs no quote', async () => {
        // Given a report that still holds a quote with a notice, paid by a route that needs no quote
        const notice = {text: 'Alipay recipients may need to link a bank card to their wallets.', link: null};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {wiseQuote: {...wiseQuote, notices: [notice]}});

        // When the card shows the report's own amounts
        renderSummary(false);
        await waitForBatchedUpdatesWithAct();

        // Then the notice of the unused quote is left out
        expect(screen.queryByText(notice.text, {exact: false})).toBeNull();
    });

    it('renders nothing for a report that is not loaded yet', async () => {
        // Given a report that neither Search results nor Onyx hold yet

        // When the payment summary opens for it
        renderSummary(true, null);
        await waitForBatchedUpdatesWithAct();

        // Then there is no card to show, not even the loader
        expect(screen.toJSON()).toBeNull();
    });

    describe('when Wise refuses the quote', () => {
        async function mergeQuoteFailure(wiseQuoteError?: Report['wiseQuoteError']) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, {
                wiseQuote: null,
                wiseQuoteError,
                errorFields: {wiseQuote: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            });
        }

        it('shows the most Wise can pay', async () => {
            // Given Wise refused the quote because the amount is above its maximum
            await mergeQuoteFailure({code: CONST.WISE.QUOTE_ERROR_CODE.MAX_AMOUNT, limit: 100000000, limitCurrency: CONST.CURRENCY.GBP, paymentCurrency: CONST.CURRENCY.GBP});

            // When the admin opens the payment summary
            renderSummary(true);
            await waitForBatchedUpdatesWithAct();

            // Then the card names the maximum instead of the generic error
            expect(screen.getByText(translateLocal('iou.wisePaymentSummary.amountAboveWiseMaximum', {limit: '£1,000,000.00'}))).toBeTruthy();
            expect(screen.queryByText(translateLocal('common.genericErrorMessage'))).toBeNull();
        });

        it('shows why Wise refused the quote for a report paid from its own page', async () => {
            // Given a report only Onyx holds, as on the report page, whose quote Wise refused as above its maximum
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${searchReport.reportID}`, searchReport);
            await mergeQuoteFailure({code: CONST.WISE.QUOTE_ERROR_CODE.MAX_AMOUNT, limit: 100000000, limitCurrency: CONST.CURRENCY.GBP, paymentCurrency: CONST.CURRENCY.GBP});

            // When the admin opens the payment summary without a copy of the report from Search
            renderSummary(true, null);
            await waitForBatchedUpdatesWithAct();

            // Then the card names the maximum the same way
            expect(screen.getByText(translateLocal('iou.wisePaymentSummary.amountAboveWiseMaximum', {limit: '£1,000,000.00'}))).toBeTruthy();
        });

        it('shows the least Wise can pay', async () => {
            // Given Wise refused the quote because the amount is below its minimum
            await mergeQuoteFailure({code: CONST.WISE.QUOTE_ERROR_CODE.MIN_AMOUNT, limit: 1, limitCurrency: CONST.CURRENCY.GBP, paymentCurrency: CONST.CURRENCY.GBP});

            // When the admin opens the payment summary
            renderSummary(true);
            await waitForBatchedUpdatesWithAct();

            // Then the card names the minimum
            expect(screen.getByText(translateLocal('iou.wisePaymentSummary.amountBelowWiseMinimum', {limit: '£0.01'}))).toBeTruthy();
        });

        it('says the amount is too small when Wise gives no minimum', async () => {
            // Given Wise refused the quote as too small without naming its minimum
            await mergeQuoteFailure({code: CONST.WISE.QUOTE_ERROR_CODE.MIN_AMOUNT, paymentCurrency: CONST.CURRENCY.GBP});

            // When the admin opens the payment summary
            renderSummary(true);
            await waitForBatchedUpdatesWithAct();

            // Then the card says the amount is too small, since there is no minimum to show
            expect(screen.getByText(translateLocal('iou.wisePaymentSummary.amountTooSmallForWise'))).toBeTruthy();
        });

        it('names the currency Wise cannot send money to', async () => {
            // Given Wise can't pay a bank account in Kenyan shillings at the moment
            await mergeQuoteFailure({code: CONST.WISE.QUOTE_ERROR_CODE.UNAVAILABLE, paymentCurrency: 'KES'});

            // When the admin opens the payment summary
            renderSummary(true);
            await waitForBatchedUpdatesWithAct();

            // Then the card names the employee's currency, since the problem is the corridor and not the amount
            expect(screen.getByText(translateLocal('iou.wisePaymentSummary.paymentUnavailable', {currency: 'KES'}))).toBeTruthy();
        });

        it('shows the generic error when the server gives no reason', async () => {
            // Given the quote failed for a reason other than Wise refusing the payment
            await mergeQuoteFailure();

            // When the admin opens the payment summary
            renderSummary(true);
            await waitForBatchedUpdatesWithAct();

            // Then the card shows the generic error, so a failed quote never leaves it empty
            expect(screen.getByText(translateLocal('common.genericErrorMessage'))).toBeTruthy();
        });

        it('shows the generic error for a reason this version of the app does not know', async () => {
            // Given the server sends a refusal code added after this version of the app
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the code is one the app's type doesn't list, as an older app receives it
            await mergeQuoteFailure({code: 'newRefusalCode' as ValueOf<typeof CONST.WISE.QUOTE_ERROR_CODE>, paymentCurrency: CONST.CURRENCY.GBP});

            // When the admin opens the payment summary
            renderSummary(true);
            await waitForBatchedUpdatesWithAct();

            // Then the card falls back to the generic error, since it has no message for that code
            expect(screen.getByText(translateLocal('common.genericErrorMessage'))).toBeTruthy();
        });
    });
});
