import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import * as BillPay from '@libs/actions/BillPay';
import Navigation from '@libs/Navigation/Navigation';

import CreateBillPage from '@pages/bills/CreateBillPage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const RECEIVER_ACCOUNT_ID = 170;
const RECEIVER_EMAIL = 'receiver@receiver.com';
const RECEIVER_DISPLAY_NAME = 'Receiver Contact';
const BLUR_VALIDATION_DELAY_MS = 250;

function renderCreateBillPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, PersonalDetailsByLoginProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <CreateBillPage />
        </ComposeProviders>,
    );
}

describe('CreateBillPage', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.set(ONYXKEYS.SESSION, {email: 'admin@receiver.com', accountID: 1});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
            role: CONST.POLICY.ROLE.ADMIN,
            pendingAction: undefined,
            archivedDate: undefined,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}99`, createMock<Domain>({accountID: 99, email: '+@receiver.com', validated: true, technicalContactEmail: RECEIVER_EMAIL}));
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [RECEIVER_ACCOUNT_ID]: {
                accountID: RECEIVER_ACCOUNT_ID,
                login: RECEIVER_EMAIL,
                displayName: RECEIVER_DISPLAY_NAME,
            },
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('renders the technical contact name and email in the To row', async () => {
        // Given a policy admin whose domain has a technical contact with personal details
        // When the Create bill page renders
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // Then the To row shows the technical contact's display name and email
        expect(screen.getByText('To')).toBeOnTheScreen();
        expect(screen.getByText(RECEIVER_DISPLAY_NAME)).toBeOnTheScreen();
        expect(screen.getByText(RECEIVER_EMAIL)).toBeOnTheScreen();
    });

    it('shows the required field error for empty fields and format errors for invalid input', async () => {
        // Given the Create bill page with empty amount, vendor email and merchant inputs
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // When the user submits without entering those required fields
        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then each empty required field shows the consistent required field error
        expect(screen.getAllByText('This field is required')).toHaveLength(3);

        // When the user enters a zero amount and an invalid vendor email, then submits again
        fireEvent.changeText(screen.getByLabelText('Amount'), '0');
        fireEvent.changeText(screen.getByLabelText('Vendor email'), 'not-an-email');
        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then those non-empty fields show their format errors while the empty merchant keeps the required error
        expect(screen.getByText('Invalid amount')).toBeOnTheScreen();
        expect(screen.getByText('Please enter a valid email address')).toBeOnTheScreen();
        expect(screen.getAllByText('This field is required')).toHaveLength(1);
    });

    it('does not show a required error on amount when changing currency from a focused empty amount input', async () => {
        // Given a policy admin on the Create bill page with the cursor in an empty amount input
        jest.useFakeTimers();
        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const amountInput = screen.getByLabelText('Amount');
            fireEvent(amountInput, 'focus');

            // When the admin opens the currency picker, the amount input blurs, and the admin selects AUD
            fireEvent.press(screen.getByLabelText('Currency, USD'));
            fireEvent(amountInput, 'blur');
            act(() => {
                jest.advanceTimersByTime(BLUR_VALIDATION_DELAY_MS);
            });
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('AUD - A$'));
            act(() => {
                jest.advanceTimersByTime(BLUR_VALIDATION_DELAY_MS);
            });
            await waitForBatchedUpdatesWithAct();

            // Then the currency updates to AUD without showing a required error on amount, even after editing another field
            expect(screen.getByLabelText('Currency, AUD')).toBeOnTheScreen();
            expect(screen.queryByText('This field is required')).toBeNull();

            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText('This field is required')).toBeNull();
        } finally {
            jest.useRealTimers();
        }
    });

    it('still validates an empty amount input when blurring it without opening the currency picker', async () => {
        // Given a policy admin on the Create bill page with the cursor in an empty amount input
        jest.useFakeTimers();
        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const amountInput = screen.getByLabelText('Amount');
            fireEvent(amountInput, 'focus');

            // When the admin blurs the amount input without opening the currency picker
            fireEvent(amountInput, 'blur');
            act(() => {
                jest.advanceTimersByTime(BLUR_VALIDATION_DELAY_MS);
            });
            await waitForBatchedUpdatesWithAct();

            // Then the required field error shows on the amount input
            expect(screen.getByText('This field is required')).toBeOnTheScreen();
        } finally {
            jest.useRealTimers();
        }
    });

    it.each([
        CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
        ` ${CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT} `,
        CONST.TRANSACTION.DEFAULT_MERCHANT,
        ` ${CONST.TRANSACTION.DEFAULT_MERCHANT} `,
    ])('rejects reserved merchant value "%s" without creating a bill or navigating', async (invalidMerchant) => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given the Create bill page with valid amount and vendor email and a reserved merchant value
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), invalidMerchant);

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the merchant field shows the invalid merchant error and submission is blocked
            expect(screen.getByText('Please enter a valid merchant')).toBeOnTheScreen();
            expect(createBillSpy).not.toHaveBeenCalled();
            expect(dismissModalSpy).not.toHaveBeenCalled();
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });

    it('rejects a merchant longer than the maximum byte limit without creating a bill', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given the Create bill page with valid amount and vendor email and an overlong merchant
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const overlongMerchant = 'a'.repeat(CONST.MERCHANT_NAME_MAX_BYTES + 1);
            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), overlongMerchant);

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the merchant field shows the length limit error and submission is blocked
            expect(screen.getByText(`Character limit exceeded (${CONST.MERCHANT_NAME_MAX_BYTES + 1}/${CONST.MERCHANT_NAME_MAX_BYTES})`)).toBeOnTheScreen();
            expect(createBillSpy).not.toHaveBeenCalled();
            expect(dismissModalSpy).not.toHaveBeenCalled();
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });

    it('rejects a merchant with HTML tags without creating a bill', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given the Create bill page with valid amount and vendor email and a merchant containing HTML tags
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), '<✓>');

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the merchant field shows the invalid character error and submission is blocked
            expect(screen.getByText('Invalid character')).toBeOnTheScreen();
            expect(createBillSpy).not.toHaveBeenCalled();
            expect(dismissModalSpy).not.toHaveBeenCalled();
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });

    it('creates a bill and navigates when a valid merchant is entered', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given the Create bill page with valid amount, vendor email, and an ordinary merchant surrounded by whitespace
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), '  Acme Supplies  ');

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then createBill runs with the trimmed merchant and the modal dismisses to the new bill report
            expect(createBillSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    merchant: 'Acme Supplies',
                    submitterEmail: 'vendor@example.com',
                    amount: 2500,
                }),
            );
            expect(dismissModalSpy).toHaveBeenCalledWith({reportID: 'bill-report-1'});
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });
});
