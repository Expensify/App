import {act, render} from '@testing-library/react-native';

import BillPaymentButton from '@components/BillPaymentButton';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {payBill} from '@libs/actions/BillPay';
import type * as BillPayActions from '@libs/actions/BillPay';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import type * as Localize from '@libs/Localize';
import Navigation from '@libs/Navigation/Navigation';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import type * as SubscriptionUtils from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, Policy, Report} from '@src/types/onyx';

import type {ReactNode} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import {getOnyxData} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

// The real English copy, so the test reads the option labels users see
const mockTranslate = <TPath extends TranslationPaths>(key: TPath, ...parameters: TranslationParameters<TPath>) =>
    jest.requireActual<typeof Localize>('@libs/Localize').translate(CONST.LOCALES.EN, key, ...parameters);

const mockVerifyAccountAndResume = jest.fn<void, [(() => void | Promise<void>) | undefined]>();

jest.mock('@components/ButtonWithDropdownMenu', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/OfflineWithFeedback', () => ({__esModule: true, default: jest.fn(({children}: {children: ReactNode}) => children)}));
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: TranslationPaths, ...parameters: TranslationParameters<TranslationPaths>) => mockTranslate(key, ...parameters),
}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({convertToDisplayString: (amount: number, currency: string) => `${currency} ${(amount / 100).toFixed(2)}`}),
}));
jest.mock('@hooks/useVerifyAccountAndResume', () => ({
    __esModule: true,
    default: jest.fn(() => ({isUserValidated: true, verifyAccountAndResume: mockVerifyAccountAndResume})),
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
        accountData: {bankAccountID: 7992, allowDebit: true, riskChecked: true, state: CONST.BANK_ACCOUNT.STATE.OPEN, accountNumber: '0000007992', type: CONST.BANK_ACCOUNT.TYPE.BUSINESS},
    }),
};

function makeBill(currency: string): Report {
    return createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.BILL, policyID: 'policy1', currency, total: -12500});
}

async function renderOptions(report: Report) {
    render(<BillPaymentButton report={report} />);
    await waitForBatchedUpdates();
    const props = jest.mocked(ButtonWithDropdownMenu).mock.calls.at(-1)?.at(0);
    const options = props?.options ?? [];
    return {customText: props?.customText, isDisabled: props?.isDisabled, isLoading: props?.isLoading, texts: options.map((option) => option.text), options};
}

describe('BillPaymentButton', () => {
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

    it('lists the business bank account and Mark as paid, with the amount on the button', async () => {
        // Given a payer with a business bank account
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, businessBankAccount);

        // When the Pay button renders for a USD bill
        const {customText, texts, options} = await renderOptions(makeBill(CONST.CURRENCY.USD));

        // Then it shows the amount, the bank account with its last four digits, and Mark as paid, as in Classic
        expect(customText).toBe('Pay USD 125.00');
        expect(texts).toEqual(['Citibank', 'Mark as paid']);
        expect(options.at(0)?.description).toContain('7992');
    });

    it('offers Pay with business account when the payer has no business bank account', async () => {
        // Given a payer without a business bank account
        // When the Pay button renders for a USD bill
        const {texts} = await renderOptions(makeBill(CONST.CURRENCY.USD));

        // Then the payer can start adding a business bank account, or mark the bill as paid
        expect(texts).toEqual(['Pay with business account', 'Mark as paid']);
    });

    it.each([
        ['on the bank account', {isExpensifyCardSettlementAccount: true}],
        ['inside its account data', {accountData: {...businessBankAccount['7992'].accountData, isExpensifyCardSettlementAccount: true}}],
    ])('offers a business bank account that is also the Expensify Card settlement account, marked %s', async (_, overrides) => {
        // Given the payer's only business bank account also settles Expensify Card spend
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {
            // eslint-disable-next-line @typescript-eslint/naming-convention -- Bank account lists are keyed by bankAccountID
            '7992': {...businessBankAccount['7992'], ...overrides},
        });

        // When the Pay button renders for a USD bill
        const {texts} = await renderOptions(makeBill(CONST.CURRENCY.USD));

        // Then the payer can pay from it, as they can for expense reports and in Classic
        expect(texts).toEqual(['Citibank', 'Mark as paid']);
    });

    it.each([
        ['held outside the US in bankCountry', {bankCountry: CONST.COUNTRY.GB}],
        ['held outside the US in additionalData', {accountData: {...businessBankAccount['7992'].accountData, additionalData: {country: CONST.COUNTRY.CA}}}],
        ['a personal account', {accountData: {...businessBankAccount['7992'].accountData, type: CONST.BANK_ACCOUNT.TYPE.PERSONAL}}],
        ['not risk checked', {accountData: {...businessBankAccount['7992'].accountData, riskChecked: false}}],
    ])('does not offer a USD bank account that is %s', async (_, overrides) => {
        // Given a USD bank account that fails Auth ACH eligibility checks
        const ineligibleAccount = {...businessBankAccount['7992'], ...overrides};
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {
            // eslint-disable-next-line @typescript-eslint/naming-convention -- Bank account lists are keyed by bankAccountID
            '7992': ineligibleAccount,
        });

        // When the Pay button renders for a USD bill
        const {texts} = await renderOptions(makeBill(CONST.CURRENCY.USD));

        // Then the ineligible account is omitted and the payer still sees the setup option
        expect(texts).toEqual(['Pay with business account', 'Mark as paid']);
    });

    it('disables Pay while a payment or cancellation is pending and omits the spinner while offline', async () => {
        // Given a USD bill with a pending reimbursement change
        const pendingBill = createMock<Report>({
            ...makeBill(CONST.CURRENCY.USD),
            pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });

        // When the Pay button renders online and then offline
        const onlineResult = await renderOptions(pendingBill);
        await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        const offlineResult = await renderOptions(pendingBill);

        // Then Pay is disabled with no payment options in both states, and only shows a loading spinner while online
        expect(onlineResult.isDisabled).toBe(true);
        expect(onlineResult.isLoading).toBe(true);
        expect(onlineResult.options).toEqual([]);
        expect(offlineResult.isDisabled).toBe(true);
        expect(offlineResult.isLoading).toBe(false);
        expect(offlineResult.options).toEqual([]);
    });

    it('only offers Mark as paid on a bill that is not in USD', async () => {
        // Given a payer with a business bank account
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, businessBankAccount);

        // When the Pay button renders for a GBP bill
        const {texts} = await renderOptions(makeBill('GBP'));

        // Then the bill can only be marked as paid, because PayMoneyRequest pays bills by ACH only in USD
        expect(texts).toEqual(['Mark as paid']);
    });

    it('shows the reimbursable total on the button', async () => {
        // Given a USD bill whose reimbursable total differs from its total
        const bill = createMock<Report>({...makeBill(CONST.CURRENCY.USD), reimbursableTotal: -10000});

        // When the Pay button renders
        const {customText} = await renderOptions(bill);

        // Then it shows the amount that the payment sends
        expect(customText).toBe('Pay USD 100.00');
    });

    it('dismisses the payment error when the payer closes it', async () => {
        // Given a bill that a failed payment left with an error
        const bill = createMock<Report>({...makeBill(CONST.CURRENCY.USD), errorFields: {reimbursed: getMicroSecondOnyxErrorWithTranslationKey('billPay.paymentFailed')}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}`, bill);
        render(<BillPaymentButton report={bill} />);
        await waitForBatchedUpdates();

        // When the payer closes the error
        jest.mocked(OfflineWithFeedback).mock.calls.at(-1)?.at(0)?.onClose?.();
        await waitForBatchedUpdates();

        // Then the bill no longer has the error
        let storedBill: OnyxEntry<Report>;
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}`,
            callback: (value) => {
                storedBill = value;
            },
        });
        expect(storedBill?.errorFields?.reimbursed).toBeUndefined();
    });

    it('has an unvalidated payer verify their account before paying by bank account and resumes payment afterward', async () => {
        // Given an unvalidated payer with an open USD business bank account
        jest.mocked(useVerifyAccountAndResume).mockReturnValue({isUserValidated: false, verifyAccountAndResume: mockVerifyAccountAndResume});
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, businessBankAccount);
        const bill = makeBill(CONST.CURRENCY.USD);
        const {options} = await renderOptions(bill);

        // When the payer chooses the bank account option
        act(() => {
            options.at(0)?.onSelected?.();
        });
        await waitForBatchedUpdates();

        // Then account verification starts before any bank payment is sent
        expect(mockVerifyAccountAndResume).toHaveBeenCalledTimes(1);
        expect(payBill).not.toHaveBeenCalled();

        // And once verification completes, the resumed callback pays the bill with that bank account
        await act(async () => {
            await mockVerifyAccountAndResume.mock.calls.at(0)?.at(0)?.();
        });
        expect(payBill).toHaveBeenCalledWith(
            expect.objectContaining({
                report: bill,
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.VBBA,
                bankAccountID: 7992,
            }),
        );
    });

    it('lets an unvalidated payer mark a bill as paid without verifying their account', async () => {
        // Given an unvalidated payer with an open USD business bank account
        jest.mocked(useVerifyAccountAndResume).mockReturnValue({isUserValidated: false, verifyAccountAndResume: mockVerifyAccountAndResume});
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, businessBankAccount);
        const bill = makeBill(CONST.CURRENCY.USD);
        const {options} = await renderOptions(bill);

        // When the payer chooses Mark as paid
        await act(async () => {
            options.at(1)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        // Then the bill is marked as paid immediately without triggering account verification
        expect(mockVerifyAccountAndResume).not.toHaveBeenCalled();
        expect(payBill).toHaveBeenCalledWith(
            expect.objectContaining({
                report: bill,
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            }),
        );
    });

    it('sends a member of a past due policy to the restricted action page instead of paying', async () => {
        // Given a bill on a policy whose owner is past due
        const bill = makeBill(CONST.CURRENCY.USD);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${bill.policyID}`, createMock<Policy>({id: 'policy1', ownerAccountID: 99}));
        jest.mocked(shouldRestrictUserBillableActions).mockReturnValue(true);
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());
        const {options} = await renderOptions(bill);

        // When the payer chooses Mark as paid
        await act(async () => {
            options.at(-1)?.onSelected?.();
            await waitForBatchedUpdates();
        });

        // Then the bill isn't paid, and the payer sees the restricted action page, as on expense reports
        expect(payBill).not.toHaveBeenCalled();
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute('policy1'));
        navigateSpy.mockRestore();
    });

    it('uses the short Pay label and small size when rendered in a narrow cell', async () => {
        // Given a bill row button rendered with the short form and small size
        render(
            <BillPaymentButton
                report={makeBill(CONST.CURRENCY.USD)}
                size={CONST.BUTTON_SIZE.SMALL}
            />,
        );
        await waitForBatchedUpdates();

        // When the dropdown button renders
        const props = jest.mocked(ButtonWithDropdownMenu).mock.calls.at(-1)?.at(0);

        // Then it shows Pay without the amount and forwards the small size, so it does not truncate in the Search Action cell
        expect(props?.customText).toBe('Pay');
        expect(props?.shouldUseShortForm).toBe(true);
        expect(props?.size).toBe(CONST.BUTTON_SIZE.SMALL);
    });
});
