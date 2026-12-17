import {render} from '@testing-library/react-native';

import Button from '@components/Button';
import ReviewDuplicatesPrimaryAction from '@components/MoneyReportHeaderPrimaryAction/ReviewDuplicatesPrimaryAction';
import useTransactionThreadData from '@components/MoneyReportHeaderPrimaryAction/useTransactionThreadData';

import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import Navigation from '@libs/Navigation/Navigation';
import {buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../../utils/collections/transaction';
import {getCurrencyDecimalsLocal, getOnyxData} from '../../../utils/TestHelper';
import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

const IOU_REPORT_ID = '1001';
const THREAD_REPORT_ID = '1002';
const IOU_ACTION_ID = 'iou-action-1';
const TRANSACTION_ID = 'transaction-1';
const POLICY_ID = 'policy-1';
const ACCOUNT_ID = 12345;
const THREAD_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}` as const;

// The tests press the button through the props it was rendered with
jest.mock('@components/Button', () =>
    Object.assign(
        jest.fn(() => null),
        {Text: jest.fn(() => null)},
    ),
);

jest.mock('@components/MoneyReportHeaderPrimaryAction/useTransactionThreadData', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: 12345, email: 'admin@expensify.com'})),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: jest.fn(() => ({translate: (key: string) => key})),
}));

jest.mock('@hooks/usePersonalDetails', () => ({
    __esModule: true,
    usePersonalDetail: jest.fn(() => [undefined, {status: 'loaded'}]),
    usePersonalDetailsByIDs: jest.fn(() => [undefined, {status: 'loaded'}]),
}));

jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({
    __esModule: true,
    default: jest.fn(),
}));

// The duplicate rules are tested elsewhere; here every expense on the report counts as a duplicate
jest.mock('@libs/TransactionUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/TransactionUtils'),
    isDuplicate: jest.fn(() => true),
}));

jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => jest.fn((suffix: string) => suffix));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        setNavigationActionToMicrotaskQueue: jest.fn(),
        navigate: jest.fn(),
    },
}));

const mockButton = jest.mocked(Button);
const mockSetNavigationActionToMicrotaskQueue = jest.mocked(Navigation.setNavigationActionToMicrotaskQueue);
const mockNavigate = jest.mocked(Navigation.navigate);

const iouReport: Report = {
    reportID: IOU_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: POLICY_ID,
    ownerAccountID: ACCOUNT_ID,
};

const transaction: Transaction = {
    ...createRandomTransaction(1),
    transactionID: TRANSACTION_ID,
    reportID: IOU_REPORT_ID,
};

const iouAction = {
    ...buildOptimisticIOUReportAction({
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        amount: transaction.amount,
        currency: transaction.currency,
        comment: '',
        participants: [],
        transactionID: TRANSACTION_ID,
        iouReportID: IOU_REPORT_ID,
        getCurrencyDecimals: getCurrencyDecimalsLocal,
    }),
    reportActionID: IOU_ACTION_ID,
    childReportID: THREAD_REPORT_ID,
    actorAccountID: ACCOUNT_ID,
};

const readThreadReport = async () => {
    let threadReport: OnyxEntry<Report>;
    await getOnyxData({
        key: THREAD_REPORT_KEY,
        callback: (value) => {
            threadReport = value;
        },
    });
    return threadReport;
};

const renderAndPressReviewDuplicates = async () => {
    render(
        <ReviewDuplicatesPrimaryAction
            reportID={IOU_REPORT_ID}
            chatReportID="chat-report-1"
        />,
    );
    await waitForBatchedUpdates();
    mockButton.mock.lastCall?.[0]?.onPress?.();
    await waitForBatchedUpdates();
};

describe('ReviewDuplicatesPrimaryAction', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useTransactionThreadData).mockReturnValue({
            moneyRequestReport: iouReport,
            chatReport: undefined,
            isOffline: false,
            reportActions: [iouAction],
            visibleTransactions: [transaction],
            reportTransactionIDs: [TRANSACTION_ID],
            transactionThreadReportID: undefined,
            transactionThreadReport: undefined,
            requestParentReportAction: null,
            iouTransactionID: undefined,
            transaction: undefined,
        });
        jest.mocked(useTransactionsAndViolationsForReport).mockReturnValue({
            transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`]: transaction},
            violations: {},
            isLoaded: true,
        });
        await Onyx.clear();
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}` as const]: iouReport,
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${IOU_REPORT_ID}` as const]: {[IOU_ACTION_ID]: iouAction},
        });
        await waitForBatchedUpdates();
    });

    it.each([
        {network: 'online', isOffline: false},
        {network: 'offline', isOffline: true},
    ])('links a thread without its parent to the expense before opening the review ($network)', async ({isOffline}) => {
        // Given the duplicate's thread is in Onyx without its parent link, as it is for an admin who never opened the expense
        await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: isOffline});
        await Onyx.set(THREAD_REPORT_KEY, {reportID: THREAD_REPORT_ID});
        await waitForBatchedUpdates();

        // When the admin presses Review duplicates
        await renderAndPressReviewDuplicates();

        // Then the thread is linked to the expense from the IOU action without a request, because the review page finds the expense through that link
        const threadReport = await readThreadReport();
        expect(threadReport?.parentReportID).toBe(IOU_REPORT_ID);
        expect(threadReport?.parentReportActionID).toBe(IOU_ACTION_ID);

        // And the review opens on that thread
        expect(mockSetNavigationActionToMicrotaskQueue).toHaveBeenCalledTimes(1);
        mockSetNavigationActionToMicrotaskQueue.mock.calls.at(0)?.at(0)?.();
        expect(mockNavigate).toHaveBeenCalledWith(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW.getRoute(THREAD_REPORT_ID));
    });

    it('leaves a thread that is already linked to the expense unchanged', async () => {
        // Given the duplicate's thread is in Onyx with its parent link
        const linkedThreadReport: Report = {
            reportID: THREAD_REPORT_ID,
            parentReportID: IOU_REPORT_ID,
            parentReportActionID: IOU_ACTION_ID,
            lastReadTime: '2026-01-01 00:00:00.000',
        };
        await Onyx.set(THREAD_REPORT_KEY, linkedThreadReport);
        await waitForBatchedUpdates();

        // When the admin presses Review duplicates
        await renderAndPressReviewDuplicates();

        // Then the thread isn't rewritten, so the data the server sent for it is kept
        expect(await readThreadReport()).toEqual(linkedThreadReport);
        mockSetNavigationActionToMicrotaskQueue.mock.calls.at(0)?.at(0)?.();
        expect(mockNavigate).toHaveBeenCalledWith(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW.getRoute(THREAD_REPORT_ID));
    });
});
