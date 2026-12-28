import {act, render, waitFor} from '@testing-library/react-native';

import type * as SearchContextModule from '@components/Search/SearchContext';
import PayActionCell from '@components/Search/SearchList/ListItem/ActionCell/PayActionCell';
import type {PaymentActionParams} from '@components/SettlementButton/types';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import type * as UseOnyxModule from '@hooks/useOnyx';
import {getParticipantsInvoiceReport} from '@hooks/useParticipantsInvoiceReport';
import useReportWithTransactionsAndViolations from '@hooks/useReportWithTransactionsAndViolations';

import type AdditionalPayOnyxData from '@libs/actions/IOU/types/AdditionalPayOnyxData';
import {getSearchPayOnyxData} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import {isInvoiceReport} from '@libs/ReportUtils';

import {payInvoice, payMoneyRequest} from '@userActions/IOU/PayMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions} from '@src/types/onyx';
import type {SearchReport} from '@src/types/onyx/SearchResults';

import type {UseOnyxResult} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../../utils/collections/reportActions';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TEST_INVOICE_REPORT_ID = '1001';
const TEST_CHAT_REPORT_ID = '2002';
const TEST_HASH = 12345;

const invoiceReport = {
    reportID: TEST_INVOICE_REPORT_ID,
    chatReportID: TEST_CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.INVOICE,
    currency: CONST.CURRENCY.USD,
    policyID: 'policy1',
    total: -5000,
} as Report;

const chatReport = {
    reportID: TEST_CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.CHAT,
} as Report;

function createOnyxResult<T>(value: NonNullable<T> | undefined): UseOnyxResult<T> {
    return [value, {status: 'loaded'}];
}

// Capture the onPress (confirmPayment) handler PayActionCell passes to the settlement button so the payment can be
// confirmed directly, mirroring a user picking "Pay as an individual > Mark as paid".
const mockOnPressHolder: {current?: (params: PaymentActionParams) => void} = {current: undefined};
jest.mock('@components/SettlementButton', () => ({
    __esModule: true,
    default: (props: {onPress?: (params: PaymentActionParams) => void}) => {
        mockOnPressHolder.current = props.onPress;
        return null;
    },
}));

// Capture the props PayActionCell passes to the bill payment button, so a test can build the Search updates of a bill row.
const mockBillPaymentButtonProps: {
    current?: {report?: Report; size?: string; isDisabled?: boolean; stayNormalOnDisable?: boolean; getAdditionalOnyxData?: () => AdditionalPayOnyxData};
} = {current: undefined};
jest.mock('@components/BillPaymentButton', () => ({
    __esModule: true,
    default: (props: {report?: Report; size?: string; isDisabled?: boolean; stayNormalOnDisable?: boolean; getAdditionalOnyxData?: () => AdditionalPayOnyxData}) => {
        mockBillPaymentButtonProps.current = props;
        return null;
    },
}));

jest.mock('@components/Search/SearchContext', () => ({
    ...jest.requireActual<typeof SearchContextModule>('@components/Search/SearchContext'),
    useSearchQueryContext: jest.fn(() => ({currentSearchKey: 'billsPay'})),
}));

jest.mock('@userActions/IOU/PayMoneyRequest', () => ({
    __esModule: true,
    payInvoice: jest.fn(),
    payMoneyRequest: jest.fn(),
}));

const mockLogInfo = jest.fn();
jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {
        info: (...args: unknown[]) => {
            mockLogInfo(...args);
        },
        warn: jest.fn(),
    },
}));

jest.mock('@libs/actions/Search', () => ({
    __esModule: true,
    getSearchPayOnyxData: jest.fn(() => ({optimisticData: [], successData: [], failureData: []})),
    getChatReportWithFallback: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getChatReportWithFallback,
}));

jest.mock('@libs/ReportUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/ReportUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        __esModule: true,
        canIOUBePaid: jest.fn(() => true),
        isInvoiceReport: jest.fn(() => true),
        isIndividualInvoiceRoom: jest.fn(() => false),
        getReimbursableTotal: jest.fn(() => 5000),
    };
});

jest.mock('@hooks/useReportWithTransactionsAndViolations', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: jest.fn(() => ({isOffline: false}))}));
jest.mock('@hooks/usePolicy', () => ({__esModule: true, default: jest.fn(() => undefined)}));
const mockPayReportsViaABA = jest.fn();
jest.mock('@hooks/usePayViaABA', () => ({__esModule: true, default: jest.fn(() => ({payReportsViaABA: mockPayReportsViaABA, isDownloadingABAFile: false}))}));
jest.mock('@hooks/useCurrencyList', () => ({__esModule: true, useCurrencyListActions: jest.fn(() => ({convertToDisplayString: () => '$50.00'}))}));
jest.mock('@hooks/useParticipantsInvoiceReport', () => ({__esModule: true, getParticipantsInvoiceReport: jest.fn(() => undefined)}));
jest.mock('@hooks/usePaymentContext', () => ({
    __esModule: true,
    useReportPaymentContext: jest.fn(() => ({
        currentUserLogin: 'payer@test.com',
        currentUserAccountID: 1,
        email: 'payer@test.com',
        localCurrencyCode: 'USD',
        isASAPSubmitBetaEnabled: false,
        activePolicyID: undefined,
        activePolicy: undefined,
        defaultWorkspaceName: '',
        nextStep: undefined,
        chatReportPolicy: undefined,
    })),
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn(),
    getSnapshotKeyData: jest.requireActual<typeof UseOnyxModule>('@hooks/useOnyx').getSnapshotKeyData,
}));

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    __esModule: true,
    useDelegateNoAccessState: jest.fn(() => ({isDelegateAccessRestricted: false})),
    useDelegateNoAccessActions: jest.fn(() => ({showDelegateNoAccessModal: jest.fn()})),
}));

const mockedUseNetwork = jest.mocked(useNetwork);
const mockedUseOnyx = jest.mocked(useOnyx);
const mockedUseReportWithTransactionsAndViolations = jest.mocked(useReportWithTransactionsAndViolations);
const mockedPayInvoice = jest.mocked(payInvoice);
const mockedPayMoneyRequest = jest.mocked(payMoneyRequest);
const mockedIsInvoiceReport = jest.mocked(isInvoiceReport);
const mockedGetParticipantsInvoiceReport = jest.mocked(getParticipantsInvoiceReport);

const TEST_EXPENSE_REPORT_ID = '3003';

const expenseReport = {
    reportID: TEST_EXPENSE_REPORT_ID,
    chatReportID: TEST_CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    currency: CONST.CURRENCY.USD,
    policyID: 'policy1',
    total: -5000,
} as Report;

const reportPreviewAction = {...createRandomReportAction(1), actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW};
const chatReportActions: ReportActions = {[reportPreviewAction.reportActionID]: reportPreviewAction};

describe('PayActionCell', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockOnPressHolder.current = undefined;
        mockBillPaymentButtonProps.current = undefined;
        mockedUseNetwork.mockReturnValue({isOffline: false});
        mockedIsInvoiceReport.mockReturnValue(true);
        mockedUseReportWithTransactionsAndViolations.mockReturnValue([invoiceReport, [], undefined]);
        mockedUseOnyx.mockImplementation(() => createOnyxResult(undefined));
    });

    it('calls payInvoice with the chatReport supplied as a prop (the flat `type:invoice columns:...` transaction row now resolves and passes it)', async () => {
        // Given an invoice report row whose invoice chat is resolved and passed down as a prop
        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_INVOICE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={chatReport}
            />,
        );

        // When the user confirms the payment from the cell's settlement button
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                payAsBusiness: false,
            });
        });
        await waitForBatchedUpdates();

        // Then the invoice payment should use the supplied chat report because paying an invoice needs the real invoice chat data
        expect(mockedPayInvoice).toHaveBeenCalledWith(
            expect.objectContaining({
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                invoiceReport,
            }),
        );
    });

    it('does not call payInvoice when no chatReport prop is supplied', async () => {
        // Given an invoice report row whose invoice chat is not loaded (no chatReport prop)
        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_INVOICE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={undefined}
            />,
        );

        // When the user confirms the payment from the cell's settlement button
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                payAsBusiness: false,
            });
        });

        await waitForBatchedUpdates();

        // Then no invoice payment should happen and the drop should be logged because a fallback chat report is not safe for invoices
        expect(mockedPayInvoice).not.toHaveBeenCalled();
        expect(mockLogInfo).toHaveBeenCalledWith('[SearchPay] Dropping invoice row pay: chat report is not loaded', false, {reportID: TEST_INVOICE_REPORT_ID});
    });

    it('pays a money request with a fallback chat report when no chatReport prop is supplied', async () => {
        // Given an expense report row whose chat report is not loaded (no chatReport prop) while the report itself carries a chatReportID
        mockedIsInvoiceReport.mockReturnValue(false);
        mockedUseReportWithTransactionsAndViolations.mockReturnValue([expenseReport, [], undefined]);

        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_EXPENSE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={undefined}
            />,
        );

        // When the user confirms the payment from the cell's settlement button
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                payAsBusiness: false,
            });
        });
        await waitForBatchedUpdates();

        // Then the payment should proceed with a minimal fallback chat report built from the known IDs
        expect(mockedPayMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                chatReport: {reportID: TEST_CHAT_REPORT_ID, policyID: 'policy1'},
                isFallbackChatReport: true,
            }),
        );
    });

    it('downloads the ABA file instead of marking the report as paid when paying via ABA', async () => {
        // Given an expense report row in Search
        mockedIsInvoiceReport.mockReturnValue(false);
        mockedUseReportWithTransactionsAndViolations.mockReturnValue([expenseReport, [], undefined]);
        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_EXPENSE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={chatReport}
            />,
        );

        // When "Pay via ABA" is picked from the row's settlement button
        act(() => {
            mockOnPressHolder.current?.({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, paymentMethod: CONST.PAYMENT_METHODS.ABA});
        });
        await waitForBatchedUpdates();

        // Then the report's ABA file is downloaded, which marks it as paid, instead of only marking it as "paid elsewhere" instantly
        expect(mockPayReportsViaABA).toHaveBeenCalledWith([expect.objectContaining({reportID: TEST_EXPENSE_REPORT_ID})], undefined);
        expect(mockedPayMoneyRequest).not.toHaveBeenCalled();
    });

    it('pays a money request with the loaded chat report when it is supplied', async () => {
        // Given an expense report row whose chat report is loaded and passed down as a prop
        mockedIsInvoiceReport.mockReturnValue(false);
        mockedUseReportWithTransactionsAndViolations.mockReturnValue([expenseReport, [], undefined]);

        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_EXPENSE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={chatReport}
            />,
        );

        // When the user confirms the payment from the cell's settlement button
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                payAsBusiness: false,
            });
        });
        await waitForBatchedUpdates();

        // Then the payment should use the loaded chat report
        expect(mockedPayMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                chatReport,
                isFallbackChatReport: false,
            }),
        );
    });

    it('does not pay a money request and logs the reason when the chat is not loaded and no chatReportID is available', async () => {
        // Given an expense report row whose chat report is not loaded and which has no chatReportID to build a fallback from
        mockedIsInvoiceReport.mockReturnValue(false);
        mockedUseReportWithTransactionsAndViolations.mockReturnValue([{...expenseReport, chatReportID: undefined, parentReportID: undefined}, [], undefined]);

        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_EXPENSE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={undefined}
            />,
        );

        // When the user confirms the payment from the cell's settlement button
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                payAsBusiness: false,
            });
        });

        await waitForBatchedUpdates();

        // Then no payment should happen and the drop should be logged because there is no way to resolve any chat report
        expect(mockedPayMoneyRequest).not.toHaveBeenCalled();
        expect(mockLogInfo).toHaveBeenCalledWith('[SearchPay] Dropping row pay: chat report is not loaded and no chatReportID is available', false, {reportID: TEST_EXPENSE_REPORT_ID});
    });

    it('should pass the chat report actions stored at press time to payInvoice', async () => {
        // Given an invoice report row whose chat report actions land in Onyx after the row rendered
        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_INVOICE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={chatReport}
            />,
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TEST_CHAT_REPORT_ID}`, chatReportActions);

        // When the user confirms the payment from the cell's settlement button
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                payAsBusiness: false,
            });
        });

        // Then the payment should get those actions, because the row reads them only when paying so it can update the live report preview
        await waitFor(() => expect(mockedPayInvoice).toHaveBeenCalledWith(expect.objectContaining({chatReportActions})));
    });

    it('should pass the chat report actions stored at press time to a money request payment', async () => {
        // Given an expense report row whose chat report actions land in Onyx after the row rendered
        mockedIsInvoiceReport.mockReturnValue(false);
        mockedUseReportWithTransactionsAndViolations.mockReturnValue([expenseReport, [], undefined]);

        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_EXPENSE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={chatReport}
            />,
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TEST_CHAT_REPORT_ID}`, chatReportActions);

        // When the user confirms the payment from the cell's settlement button
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                payAsBusiness: false,
            });
        });

        // Then the payment should get those actions, because the row reads them only when paying so it can update the live report preview
        await waitFor(() => expect(mockedPayMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({chatReportActions})));
    });

    it('should find the business invoice room in the Search snapshot when live Onyx does not have it', async () => {
        // Given a business invoice room that only the Search snapshot holds
        const businessInvoiceRoom = {reportID: '4004', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.INVOICE} as SearchReport;
        const businessInvoiceRoomKey = `${ONYXKEYS.COLLECTION.REPORT}4004` as const;
        mockedGetParticipantsInvoiceReport.mockImplementation((reports) => reports?.[businessInvoiceRoomKey] ?? undefined);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${TEST_HASH}`, {data: {[businessInvoiceRoomKey]: businessInvoiceRoom}});

        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_INVOICE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={chatReport}
            />,
        );

        // When the user pays the invoice as a business
        act(() => {
            mockOnPressHolder.current?.({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                payAsBusiness: true,
            });
        });

        // Then the payment should get the snapshot room, so paying as a business does not turn the individual room into a business room locally
        await waitFor(() => expect(mockedPayInvoice).toHaveBeenCalledWith(expect.objectContaining({existingB2BInvoiceReport: businessInvoiceRoom})));
    });
    it('pays a bill row with the bill payment button and updates the Search snapshot', () => {
        // Given a bill row, which has no parent chat for the settlement button to use
        const bill = {...expenseReport, type: CONST.REPORT.TYPE.BILL, chatReportID: undefined} as Report;
        mockedIsInvoiceReport.mockReturnValue(false);
        mockedUseReportWithTransactionsAndViolations.mockReturnValue([bill, [], undefined]);

        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_EXPENSE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={undefined}
            />,
        );

        // When the bill payment button builds the extra Onyx updates for the payment
        mockBillPaymentButtonProps.current?.getAdditionalOnyxData?.();

        // Then the row renders the bill payment button instead of the settlement button, and the payment updates this Search, so Ready to pay drops the paid bill
        expect(mockBillPaymentButtonProps.current?.report).toBe(bill);
        expect(mockBillPaymentButtonProps.current?.size).toBe(CONST.BUTTON_SIZE.SMALL);
        expect(mockBillPaymentButtonProps.current?.isDisabled).toBeFalsy();
        expect(mockOnPressHolder.current).toBeUndefined();
        expect(getSearchPayOnyxData).toHaveBeenCalledWith(TEST_HASH, TEST_EXPENSE_REPORT_ID, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY);
    });

    it('disables the bill payment button when offline', () => {
        // Given an offline bill row in Search, which disables Pay so the payer does not queue the payment twice
        const bill = {...expenseReport, type: CONST.REPORT.TYPE.BILL, chatReportID: undefined} as Report;
        mockedUseNetwork.mockReturnValue({isOffline: true});
        mockedIsInvoiceReport.mockReturnValue(false);
        mockedUseReportWithTransactionsAndViolations.mockReturnValue([bill, [], undefined]);

        // When the row renders its Pay cell
        render(
            <PayActionCell
                isLoading={false}
                policyID="policy1"
                reportID={TEST_EXPENSE_REPORT_ID}
                hash={TEST_HASH}
                amount={5000}
                chatReport={undefined}
            />,
        );

        // Then the bill payment button is disabled while offline
        expect(mockBillPaymentButtonProps.current?.isDisabled).toBe(true);
        expect(mockBillPaymentButtonProps.current?.stayNormalOnDisable).toBeFalsy();
    });
});
