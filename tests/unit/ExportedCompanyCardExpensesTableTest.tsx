import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ExportedCompanyCardExpensesTable from '@components/ReportActionItem/ExportedCompanyCardExpensesTable';

import {openExternalLink} from '@libs/actions/Link';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import {convertToDisplayString, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockOpenReport = jest.fn();
const mockTranslate = translateLocal;
const mockConvertToDisplayString = convertToDisplayString;
jest.mock('@hooks/useOpenReport', () => () => mockOpenReport);
jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({convertToDisplayString: mockConvertToDisplayString})}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useTheme', () => () => ({icon: '#000000'}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({NewWindow: () => null})}));
jest.mock('@components/Icon', () => () => null);
jest.mock('@libs/actions/Link', () => ({openExternalLink: jest.fn()}));

const URLS = ['https://qbo.intuit.com/app/expense?txnId=1', 'https://qbo.intuit.com/app/expense?txnId=2'];

function buildAction(count: number): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION> {
    const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION> = {
        actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
        reportActionID: 'export-action',
        created: '2026-12-01 10:00:00.000',
        message: [],
    };
    Object.assign(action, {
        originalMessage: {
            label: CONST.EXPORT_LABELS.QBO,
            lastModified: action.created,
            nonReimbursableUrls: URLS,
            nonReimbursableTransactionIDs: [['1'], Array.from({length: count - 1}, (_, index) => `${index + 2}`)],
        },
    });
    return action;
}

describe('ExportedCompanyCardExpensesTable', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdates();
    });
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it.each([20, 21, 500])('shows at most 20 of %i expenses before expanding all record links', (count) => {
        // Given an export including multiple expenses sharing a QuickBooks record
        render(
            <ExportedCompanyCardExpensesTable
                action={buildAction(count)}
                reportID="123"
            />,
        );

        // When the thread first renders
        // Then it loads its parent without marking it read and limits the initial rows
        expect(mockOpenReport).toHaveBeenCalledWith({reportID: '123', hasReportActions: true, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true});
        expect(screen.getAllByRole('link').filter((link) => link.props.accessibilityLabel === 'Expense ')).toHaveLength(Math.min(count, 20));
        if (count === 20) {
            expect(screen.queryByText('Show all')).toBeNull();
            return;
        }

        // When the user expands the table
        fireEvent.press(screen.getByText('Show all'), {preventDefault: jest.fn()});

        // Then every expense links to its corresponding record, including shared URLs
        const links = screen.getAllByRole('link');
        expect(links).toHaveLength(count);
        const firstLink = links.at(0);
        const lastLink = links.at(-1);
        if (!firstLink || !lastLink) {
            throw new Error('Expected exported expense links');
        }
        fireEvent.press(lastLink);
        expect(openExternalLink).toHaveBeenCalledWith(URLS[1]);
        fireEvent.press(firstLink);
        expect(openExternalLink).toHaveBeenLastCalledWith(URLS[0]);
        expect(screen.queryByText('Show all')).toBeNull();
    });

    it('fills uncached rows reactively and preserves refund signs', async () => {
        // Given a direct thread entry without cached expense details
        render(
            <ExportedCompanyCardExpensesTable
                action={buildAction(2)}
                reportID="123"
            />,
        );
        expect(screen.getAllByText('Expense')).toHaveLength(2);
        expect(screen.queryByText('$0.00')).toBeNull();

        // When the parent report response populates an expense and a refund
        await act(async () => {
            await Promise.all([
                Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {
                    ...createRandomTransaction(1),
                    transactionID: '1',
                    reportID: '123',
                    merchant: 'Coffee',
                    modifiedMerchant: '',
                    amount: -1234,
                    currency: CONST.CURRENCY.USD,
                }),
                Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}2`, {
                    ...createRandomTransaction(2),
                    transactionID: '2',
                    reportID: '123',
                    merchant: 'Refund',
                    modifiedMerchant: '',
                    amount: 500,
                    currency: CONST.CURRENCY.USD,
                }),
            ]);
            await waitForBatchedUpdates();
        });

        // Then no fake zeros or positive refunds are shown, and hydration is not retriggered by row updates
        expect(screen.getByText('Coffee')).toBeTruthy();
        expect(screen.getByText('$12.34')).toBeTruthy();
        expect(screen.getByText('-$5.00')).toBeTruthy();
        expect(screen.queryByText('Expense')).toBeNull();
        expect(mockOpenReport).toHaveBeenCalledTimes(1);
    });
});
