import {act, fireEvent, renderHook, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import type {ModalStateChangePayload} from '@components/Modal/Global/ModalContext';
import {ModalProvider, useModal} from '@components/Modal/Global/ModalContext';
import type ReanimatedModalProps from '@components/Modal/ReanimatedModal/types';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useHoldMenuModal from '@hooks/useHoldMenuModal';
import useWiseQuoteConfirmModal from '@hooks/useWiseQuoteConfirmModal';

import updateSessionAuthTokens from '@userActions/Session/updateSessionAuthTokens';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockReanimatedModalProps: ReanimatedModalProps | undefined;
const mockPay = jest.fn();
const mockSubmitHoldMenu = jest.fn<Promise<typeof mockPay>, []>();

// Only the animation layer is replaced, so the test decides when the modal has finished hiding
jest.mock('@components/Modal/ReanimatedModal', () => ({
    __esModule: true,
    default: (props: ReanimatedModalProps) => {
        mockReanimatedModalProps = props;
        return props.children;
    },
}));
jest.mock('@components/RenderHTML', () => () => null);
jest.mock('@hooks/useHoldMenuSubmit', () => ({__esModule: true, default: () => ({onSubmit: mockSubmitHoldMenu, isApprove: false})}));

const REPORT_ID = '1';
const FULL_AMOUNT = '$100.00';
const wiseQuote = {
    wiseQuoteID: 'quote',
    fee: 412,
    rate: 0.8623,
    debitedAmount: 15962,
    creditedAmount: 13409,
    currency: CONST.CURRENCY.USD,
    paymentCurrency: CONST.CURRENCY.EUR,
    expectedDate: '2099-11-09',
    expiresAt: '2099-11-06T17:00:00Z',
};
const report: Report = {
    reportID: REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    currency: CONST.CURRENCY.USD,
    total: -15550,
    wiseQuote,
    wiseQuoteRequest: {full: true, amount: 15550, bankAccountID: 1, hasResponse: true},
};

function usePaymentModals() {
    return {...useWiseQuoteConfirmModal(), ...useHoldMenuModal(), ...useModal()};
}

type PaymentModals = ReturnType<typeof usePaymentModals>;

type PaymentModal = {
    name: string;
    open: (modals: PaymentModals) => Promise<ModalStateChangePayload>;
    payButton: RegExp;
};

let modals: {current: PaymentModals};

const wiseQuoteModals: PaymentModal[] = [
    {
        name: 'Wise quote',
        open: ({showWiseQuoteConfirmModal}) => showWiseQuoteConfirmModal({reportID: REPORT_ID, isPayingUnheldOnly: false, getNewQuotes: jest.fn(), onConfirm: mockPay}),
        payButton: /^Pay \$/,
    },
    {
        name: 'Wise quote carousel',
        open: ({showWiseQuoteCarouselModal}) => showWiseQuoteCarouselModal({reports: [report], quotedReportIDs: [REPORT_ID], getNewQuotes: jest.fn(), onConfirm: mockPay}),
        payButton: /^Pay all$/,
    },
];

const holdMenu: PaymentModal = {
    name: 'hold menu',
    open: ({showHoldMenu}) =>
        showHoldMenu({
            reportID: REPORT_ID,
            chatReportID: '2',
            requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            fullAmount: FULL_AMOUNT,
            transactionCount: 2,
            hasNonHeldExpenses: true,
        }),
    payButton: /^Pay \$/,
};

const paymentModals: PaymentModal[] = [...wiseQuoteModals, holdMenu];

async function openAndPressPay({open, payButton}: PaymentModal) {
    act(() => {
        open(modals.current);
    });
    await waitForBatchedUpdatesWithAct();
    fireEvent.press(screen.getByText(payButton));
    await waitForBatchedUpdatesWithAct();
}

describe('payment modals', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        mockPay.mockClear();
        mockSubmitHoldMenu.mockReset().mockResolvedValue(mockPay);
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'admin', email: 'admin@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const {result} = renderHook(usePaymentModals, {
            wrapper: ({children}: {children: React.ReactNode}) => (
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
                    <ModalProvider>{children}</ModalProvider>
                </ComposeProviders>
            ),
        });
        modals = result;
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        screen.unmount();
        await Onyx.clear();
    });

    it.each(paymentModals)('should pay once the $name has hidden', async (modal) => {
        // Given a payment the admin has just confirmed, whose modal is still hiding
        await openAndPressPay(modal);
        expect(mockPay).not.toHaveBeenCalled();

        // When the modal has hidden
        act(() => mockReanimatedModalProps?.onModalHide?.());
        await waitForBatchedUpdatesWithAct();

        // Then the payment runs once, because the admin confirmed it in this account
        expect(mockPay).toHaveBeenCalledTimes(1);
    });

    it.each(paymentModals)('should pay once when another modal opens while the $name is hiding', async (modal) => {
        // Given a payment the admin has just confirmed, whose modal is still hiding
        await openAndPressPay(modal);

        // When another modal opens before it has hidden, which takes its place
        act(() => {
            modals.current.showModal({component: () => null});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the payment still runs once, because the admin confirmed it and nothing withdrew that answer
        expect(mockPay).toHaveBeenCalledTimes(1);
    });

    it.each(paymentModals)('should pay once when the $name reports that it has hidden a second time', async (modal) => {
        // Given a confirmed payment that has already run, because another modal took the place of the hiding one
        await openAndPressPay(modal);
        const reportHiddenAgain = mockReanimatedModalProps?.onModalHide;
        act(() => {
            modals.current.showModal({component: () => null});
        });
        await waitForBatchedUpdatesWithAct();
        expect(mockPay).toHaveBeenCalledTimes(1);

        // When Android ends the hide animation of the removed modal, which reports a second time that it has hidden
        act(() => reportHiddenAgain?.());
        await waitForBatchedUpdatesWithAct();

        // Then nothing more is paid, because the admin confirmed one payment
        expect(mockPay).toHaveBeenCalledTimes(1);
    });

    it.each(paymentModals)('should not pay when the account changes while the $name is hiding', async (modal) => {
        // Given a payment the admin has just confirmed, whose modal is still hiding
        await openAndPressPay(modal);

        // When the session moves to another account, which takes the modal down
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 2, authToken: 'copilot', email: 'copilot@test.com'});
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(modal.payButton)).toBeNull();

        // Then nothing is paid, because the new account didn't confirm this payment
        expect(mockPay).not.toHaveBeenCalled();
    });

    it.each(paymentModals)('should not pay when a copilot switch replaces the token while the $name is hiding', async (modal) => {
        // Given a payment the admin has just confirmed, whose modal is still hiding
        await openAndPressPay(modal);

        // When a switch into a copilot account stores its token, while the session still has the old account ID
        await updateSessionAuthTokens('copilot', 'encrypted', CONST.AUTH_TOKEN_TYPES.DELEGATE);
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(modal.payButton)).toBeNull();

        // Then nothing is paid, because the payment would already use the token of the copilot account
        expect(mockPay).not.toHaveBeenCalled();
    });

    it('should not pay when the account changes while the hold menu still reads the data for the payment', async () => {
        // Given a payment the admin has just confirmed, whose data is slow to arrive from storage
        const paymentData = Promise.withResolvers<typeof mockPay>();
        mockSubmitHoldMenu.mockReturnValue(paymentData.promise);
        await openAndPressPay(holdMenu);
        // This does nothing, because the menu stays open until the data has arrived. Without it, the test would also pass if the menu hid too early.
        act(() => mockReanimatedModalProps?.onModalHide?.());
        await waitForBatchedUpdatesWithAct();

        // When the session moves to another account before the data has arrived
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 2, authToken: 'copilot', email: 'copilot@test.com'});
        await waitForBatchedUpdatesWithAct();
        await act(async () => paymentData.resolve(mockPay));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is paid, because the new account didn't confirm this payment
        expect(mockPay).not.toHaveBeenCalled();
    });

    it.each(paymentModals)('should pay once when the token is refreshed while the $name is hiding', async (modal) => {
        // Given a payment the admin has just confirmed, whose modal is still hiding
        await openAndPressPay(modal);

        // When the token of the same account is refreshed before the modal has hidden
        await updateSessionAuthTokens('refreshed', 'encrypted');
        await waitForBatchedUpdatesWithAct();
        act(() => mockReanimatedModalProps?.onModalHide?.());
        await waitForBatchedUpdatesWithAct();

        // Then the payment runs once, because the admin is still in the account that confirmed it
        expect(mockPay).toHaveBeenCalledTimes(1);
    });

    it.each(wiseQuoteModals)('should report an expired quote once the $name has hidden', async (modal) => {
        // Given a payment confirmed with an expired quote, whose modal is still hiding
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {wiseQuote: {expiresAt: '2020-11-06T17:00:00Z'}});
        await openAndPressPay(modal);

        // When the modal has hidden
        act(() => mockReanimatedModalProps?.onModalHide?.());
        await waitForBatchedUpdatesWithAct();

        // Then the alert opens and nothing is paid, because Wise rejects an expired quote and the admin has to review a new one
        expect(screen.getByText(translateLocal('iou.wisePaymentSummary.fxRateExpiredTitle'))).toBeTruthy();
        expect(mockPay).not.toHaveBeenCalled();
    });

    it.each(wiseQuoteModals)('should not report an expired quote when the account changes while the $name is hiding', async (modal) => {
        // Given a payment confirmed with an expired quote, which shows an alert instead of paying
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {wiseQuote: {expiresAt: '2020-11-06T17:00:00Z'}});
        await openAndPressPay(modal);

        // When the session moves to another account
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 2, authToken: 'copilot', email: 'copilot@test.com'});
        await waitForBatchedUpdatesWithAct();

        // Then no alert opens, because it would offer the new account a quote for a payment it didn't start
        expect(screen.queryByText(translateLocal('iou.wisePaymentSummary.fxRateExpiredTitle'))).toBeNull();
        expect(mockPay).not.toHaveBeenCalled();
    });
});
