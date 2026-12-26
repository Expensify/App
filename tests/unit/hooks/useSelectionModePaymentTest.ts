import {act, renderHook} from '@testing-library/react-native';

import useSelectionModePayment from '@hooks/useSelectionModePayment';
import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {payBill} from '@libs/actions/BillPay';
import type * as BillPayActions from '@libs/actions/BillPay';
import {openPaymentMethods} from '@libs/actions/PaymentMethods';
import type * as Localize from '@libs/Localize';
import Navigation from '@libs/Navigation/Navigation';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import type * as SubscriptionUtils from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

// The real English copy, so the test reads the option labels users see.
const mockTranslate = <TPath extends TranslationPaths>(key: TPath, ...parameters: TranslationParameters<TPath>) =>
    jest.requireActual<typeof Localize>('@libs/Localize').translate(CONST.LOCALES.EN, key, ...parameters);

const mockVerifyAccountAndResume = jest.fn<void, [(() => void | Promise<void>) | undefined]>();

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchQueryJSON: undefined, currentSearchKey: undefined}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
}));
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));
jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: false}),
    useLockedAccountActions: () => ({showLockedAccountModal: jest.fn()}),
}));
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: TranslationPaths, ...parameters: TranslationParameters<TranslationPaths>) => mockTranslate(key, ...parameters),
    localeCompare: (a: string, b: string) => a.localeCompare(b),
}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencyDecimals: () => 2}),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => {
    const {CURRENCY} = jest.requireActual<{default: typeof CONST}>('@src/CONST').default;
    return () => ({
        accountID: 1,
        login: 'payer@example.com',
        displayName: 'Payer',
        localCurrencyCode: CURRENCY.USD,
    });
});
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/usePayWithWiseQuote', () => () => ({payWithWiseQuote: jest.fn()}));
jest.mock('@hooks/usePayViaABA', () => () => ({payReportsViaABA: jest.fn()}));
jest.mock('@hooks/useActiveAdminPolicies', () => () => []);
jest.mock('@hooks/useLastWorkspaceNumber', () => () => 0);
jest.mock('@hooks/useParticipantsInvoiceReport', () => () => undefined);
jest.mock('@hooks/usePayChatReportActions', () => () => () => []);
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useSearchShouldCalculateTotals', () => () => false);
jest.mock('@hooks/useShouldReturnTripRooms', () => () => false);
jest.mock('@hooks/usePersonalDetailByLogin', () => ({useGetPersonalDetailsByLogin: () => () => ({})}));
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
jest.mock('@hooks/useVerifyAccountAndResume', () => ({
    __esModule: true,
    default: jest.fn(() => ({isUserValidated: true, verifyAccountAndResume: mockVerifyAccountAndResume})),
}));
jest.mock('@libs/actions/PaymentMethods', () => ({
    openPaymentMethods: jest.fn(),
}));
jest.mock('@libs/SubscriptionUtils', () => ({
    ...jest.requireActual<typeof SubscriptionUtils>('@libs/SubscriptionUtils'),
    shouldRestrictUserBillableActions: jest.fn(() => false),
}));
jest.mock('@libs/actions/BillPay', () => ({
    ...jest.requireActual<typeof BillPayActions>('@libs/actions/BillPay'),
    payBill: jest.fn(),
}));

const businessBankAccount: BankAccountList = {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Bank account lists are keyed by bankAccountID
    '7992': createMock<BankAccountList[string]>({
        methodID: 7992,
        title: 'Citibank',
        bankCurrency: CONST.CURRENCY.USD,
        bankCountry: CONST.COUNTRY.US,
        accountType: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
        accountData: {
            bankAccountID: 7992,
            allowDebit: true,
            riskChecked: true,
            state: CONST.BANK_ACCOUNT.STATE.OPEN,
            accountNumber: '0000007992',
            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
        },
    }),
};

function makeBill(currency: string): Report {
    return createMock<Report>({
        reportID: 'bill1',
        type: CONST.REPORT.TYPE.BILL,
        policyID: 'policy1',
        chatReportID: undefined,
        currency,
        total: -12500,
    });
}

describe('useSelectionModePayment for bills', () => {
    const onPaymentComplete = jest.fn();

    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useVerifyAccountAndResume).mockReturnValue({isUserValidated: true, verifyAccountAndResume: mockVerifyAccountAndResume});
        jest.mocked(shouldRestrictUserBillableActions).mockReturnValue(false);
        await Onyx.clear();
    });

    async function renderBillSelectionPayment(bill: Report) {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}`, bill);
        const rendered = renderHook(() =>
            useSelectionModePayment({
                reportID: bill.reportID,
                transactions: [],
                formattedAmount: '$125.00',
                shouldHidePaymentOptions: false,
                onlyShowPayElsewhere: false,
                hasPayAction: true,
                allExpensesSelected: true,
                onHoldMenuOpen: jest.fn(),
                onPaymentComplete,
                confirmApproval: jest.fn(),
            }),
        );
        await waitForBatchedUpdates();
        return rendered;
    }

    it('exposes the business bank account and Mark as paid options without triggering KYCWall', async () => {
        // Given a payer with an open USD business bank account selecting an approved USD bill
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, businessBankAccount);
        const bill = makeBill(CONST.CURRENCY.USD);

        // When useSelectionModePayment computes the selection submenu options
        const {result} = await renderBillSelectionPayment(bill);

        // Then the submenu lists the business bank account before Mark as paid and bypasses KYCWall
        expect(openPaymentMethods).toHaveBeenCalledTimes(1);
        expect(result.current.hasPayInSelectionMode).toBe(false);
        expect(result.current.paymentSubMenuItems.map((item) => item.text)).toEqual(['Citibank', 'Mark as paid']);

        // When the payer selects the business bank account
        await act(async () => {
            await result.current.paymentSubMenuItems.at(0)?.onSelected?.();
        });

        // Then payBill runs with the chosen business bank account and clears selection
        expect(payBill).toHaveBeenCalledWith(
            expect.objectContaining({
                report: bill,
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.VBBA,
                bankAccountID: 7992,
                accountNumber: '0000007992',
            }),
        );
        expect(onPaymentComplete).toHaveBeenCalledTimes(1);
    });

    it('marks a bill as paid and clears selection when Mark as paid is selected', async () => {
        // Given a payer selecting an approved USD bill
        const bill = makeBill(CONST.CURRENCY.USD);
        const {result} = await renderBillSelectionPayment(bill);

        // When the payer selects Mark as paid from the selection submenu
        await act(async () => {
            await result.current.paymentSubMenuItems.at(1)?.onSelected?.();
        });

        // Then payBill runs with ELSEWHERE and clears selection
        expect(payBill).toHaveBeenCalledWith(
            expect.objectContaining({
                report: bill,
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            }),
        );
        expect(onPaymentComplete).toHaveBeenCalledTimes(1);
    });

    it('offers Pay with business account instead of personal account when the payer has no business bank account', async () => {
        // Given a payer with no business bank accounts selecting a USD bill
        const bill = makeBill(CONST.CURRENCY.USD);
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());

        // When useSelectionModePayment computes the selection submenu options
        const {result} = await renderBillSelectionPayment(bill);

        // Then it shows Pay with business account and Mark as paid
        expect(result.current.paymentSubMenuItems.map((item) => item.text)).toEqual(['Pay with business account', 'Mark as paid']);

        // When the payer chooses Pay with business account
        act(() => {
            result.current.paymentSubMenuItems.at(0)?.onSelected?.();
        });

        // Then it navigates to add a business bank account for the policy without paying or clearing selection
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: 'policy1'}));
        expect(payBill).not.toHaveBeenCalled();
        expect(onPaymentComplete).not.toHaveBeenCalled();
        navigateSpy.mockRestore();
    });

    it('only offers Mark as paid for a non-USD bill', async () => {
        // Given a payer with a USD business bank account selecting a GBP bill
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, businessBankAccount);
        const bill = makeBill(CONST.CURRENCY.GBP);

        // When useSelectionModePayment computes the selection submenu options
        const {result} = await renderBillSelectionPayment(bill);

        // Then only Mark as paid is offered because ACH pays only USD bills
        expect(result.current.paymentSubMenuItems.map((item) => item.text)).toEqual(['Mark as paid']);
    });

    it('returns no payment submenu options while a bill reimbursement change is pending', async () => {
        // Given a USD bill with a pending reimbursement change
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, businessBankAccount);
        const pendingBill = createMock<Report>({
            ...makeBill(CONST.CURRENCY.USD),
            pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });

        // When useSelectionModePayment computes the selection submenu options
        const {result} = await renderBillSelectionPayment(pendingBill);

        // Then no payment options are returned while the change is in flight
        expect(result.current.paymentSubMenuItems).toEqual([]);
    });
});
