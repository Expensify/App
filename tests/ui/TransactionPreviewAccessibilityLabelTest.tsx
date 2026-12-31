import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import TransactionPreview from '@components/ReportActionItem/TransactionPreview';

import {buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import {getCurrencyDecimalsLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({name: 'Report', key: 'Report', params: {}}),
}));

jest.mock('@hooks/useScreenBoundDynamicRoute', () => () => (suffix: string) => suffix);

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

const IOU_REPORT_ID = 'tp_label_iou';
const TRANSACTION_ID = 'tp_label_transaction';

const iouReport = {
    reportID: IOU_REPORT_ID,
    type: CONST.REPORT.TYPE.IOU,
    currency: CONST.CURRENCY.USD,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
} as Report;

const baseTransaction = {
    transactionID: TRANSACTION_ID,
    reportID: IOU_REPORT_ID,
    amount: 5000,
    currency: CONST.CURRENCY.USD,
    created: '2026-11-20',
    merchant: 'Coffee Shop',
    comment: {},
} as Transaction;

const iouAction = buildOptimisticIOUReportAction({
    getCurrencyDecimals: getCurrencyDecimalsLocal,
    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
    amount: 5000,
    currency: CONST.CURRENCY.USD,
    comment: '',
    participants: [],
    transactionID: TRANSACTION_ID,
    paymentType: undefined,
    iouReportID: IOU_REPORT_ID,
});

async function renderTransactionPreview(transaction: Transaction) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <TransactionPreview
                action={iouAction}
                chatReport={undefined}
                reportID={IOU_REPORT_ID}
                iouReportID={IOU_REPORT_ID}
                transactionID={TRANSACTION_ID}
                isBillSplit={false}
                isTrackExpense={false}
                transactionPreviewWidth={300}
                shouldShowPayerAndReceiver
                onPreviewPressed={() => {}}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('TransactionPreview accessibility label', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}`, iouReport);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('reads the amount the card shows', async () => {
        // Given an ordinary expense whose card shows its amount
        // When the card renders
        await renderTransactionPreview(baseTransaction);

        // Then its label includes the amount
        expect(screen.getByLabelText(/^Coffee Shop, \$50\.00, /)).toBeOnTheScreen();
    });

    it('skips the amount while a distance route is still loading', async () => {
        // Given a distance expense whose route hasn't loaded, so the card shows "Pending..." instead of an amount
        // When the card renders
        await renderTransactionPreview({...baseTransaction, amount: 0, pendingFields: {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});

        // Then its label doesn't read a "$0.00" the card doesn't show
        expect(screen.queryByLabelText(/\$0\.00/)).not.toBeOnTheScreen();
    });

    it('skips the amount after a failed scan', async () => {
        // Given a scan that failed, so the card shows no amount
        // When the card renders
        await renderTransactionPreview({
            ...baseTransaction,
            amount: 0,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
        });

        // Then its label doesn't read a "$0.00" the card doesn't show
        expect(screen.queryByLabelText(/\$0\.00/)).not.toBeOnTheScreen();
    });
});
