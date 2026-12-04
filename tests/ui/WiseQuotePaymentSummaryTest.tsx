import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import WiseQuotePaymentSummary from '@components/WisePaymentSummary/components/WiseQuotePaymentSummary';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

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

function renderSummary(isQuoteRequired: boolean, report: Report = searchReport) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <WiseQuotePaymentSummary
                reportID={report.reportID}
                searchReport={report}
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
});
