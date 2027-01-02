import {fireEvent, render, screen} from '@testing-library/react-native';

import type ConfirmationStep from '@components/SubStepForms/ConfirmationStep';

import type {SubPageProps} from '@hooks/useSubPage/types';

import BankInfo from '@pages/ReimbursementAccount/NonUSD/BankInfo/BankInfo';
import Confirmation from '@pages/ReimbursementAccount/NonUSD/BankInfo/subSteps/Confirmation';

import {createCorpayBankAccount} from '@userActions/BankAccounts';

import ONYXKEYS from '@src/ONYXKEYS';
import type {CorpayFields} from '@src/types/onyx/CorpayFields';

import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const POLICY_ID = 'ABC123';
const BANK_ACCOUNT_ID = 42;

type MockConfirmationStepProps = React.ComponentProps<typeof ConfirmationStep>;

jest.mock('@userActions/BankAccounts', () => ({
    clearReimbursementAccountBankCreation: jest.fn(),
    createCorpayBankAccount: jest.fn(),
    getCorpayBankAccountFields: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: () => true,
}));
jest.mock('@components/InteractiveStepWrapper', () => {
    const reactNative = jest.requireActual<typeof ReactNative>('react-native');
    return {
        __esModule: true,
        default: ({children, handleBackButtonPress}: {children: React.ReactNode; handleBackButtonPress: () => void}) => (
            <reactNative.View>
                <reactNative.Pressable
                    testID="back"
                    onPress={handleBackButtonPress}
                />
                {children}
            </reactNative.View>
        ),
    };
});
const mockPrevPage = jest.fn();
// Renders a Confirm button that finishes the sub page flow, like pressing Confirm on the last sub page
jest.mock('@hooks/useSubPage', () => {
    const reactNative = jest.requireActual<typeof ReactNative>('react-native');
    return {
        __esModule: true,
        default: ({onFinished}: {onFinished: () => void}) => ({
            CurrentPage: () => (
                <reactNative.Pressable
                    testID="confirm"
                    onPress={onFinished}
                />
            ),
            isEditing: false,
            currentPageName: 'confirmation',
            pageIndex: 2,
            nextPage: jest.fn(),
            prevPage: mockPrevPage,
            moveTo: jest.fn(),
            isRedirecting: false,
        }),
    };
});
// Renders each summary row as a pressable that respects the row's interactive flag
jest.mock('@components/SubStepForms/ConfirmationStep', () => {
    const reactNative = jest.requireActual<typeof ReactNative>('react-native');
    return {
        __esModule: true,
        default: ({summaryItems}: MockConfirmationStepProps) => (
            <reactNative.View>
                {summaryItems?.map((item) => (
                    <reactNative.Pressable
                        key={item.id}
                        testID={`row-${item.id}`}
                        accessibilityHint={item.shouldShowRightIcon ? 'chevron' : 'no-chevron'}
                        onPress={item.interactive !== false ? item.onPress : undefined}
                    />
                ))}
            </reactNative.View>
        ),
    };
});

const corpayFields: CorpayFields = {
    bankCountry: 'GB',
    bankCurrency: 'GBP',
    classification: 'Business',
    destinationCountry: 'GB',
    paymentMethods: [],
    preferredMethod: 'GBP1',
    isLoading: false,
    isSuccess: true,
    formFields: [
        {id: 'accountNumber', label: 'Account number', isRequired: true, isRequiredInValueSet: false, errorMessage: '', regEx: '', validationRules: []},
        {id: 'accountHolderName', label: 'Account holder name', isRequired: true, isRequiredInValueSet: false, errorMessage: '', regEx: '', validationRules: []},
    ],
};

async function setReimbursementAccount(created?: string) {
    await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {policyID: POLICY_ID, bankAccountID: BANK_ACCOUNT_ID, created, currency: 'GBP', country: 'GB'}});
    await Onyx.set(ONYXKEYS.CORPAY_FIELDS, corpayFields);
    await waitForBatchedUpdates();
}

describe('NonUSD BankInfo', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('does not create the Corpay bank account again once it was created', async () => {
        // Given the bank account for this policy was already created in an earlier Confirm
        await setReimbursementAccount('2026-11-30 10:00:00');
        const onSubmit = jest.fn();
        render(
            <BankInfo
                policyID={POLICY_ID}
                onSubmit={onSubmit}
                onBackButtonPress={jest.fn()}
            />,
        );
        await waitForBatchedUpdates();

        // When the user comes back to the confirmation page and presses Confirm again
        fireEvent.press(screen.getByTestId('confirm'));

        // Then no duplicate create is sent, which is what made the backend return a different error, and the flow moves forward
        expect(createCorpayBankAccount).not.toHaveBeenCalled();
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('creates the Corpay bank account when it does not exist yet', async () => {
        // Given the bank account was not created yet
        await setReimbursementAccount();
        const onSubmit = jest.fn();
        render(
            <BankInfo
                policyID={POLICY_ID}
                onSubmit={onSubmit}
                onBackButtonPress={jest.fn()}
            />,
        );
        await waitForBatchedUpdates();

        // When the user presses Confirm
        fireEvent.press(screen.getByTestId('confirm'));

        // Then the account is created as before and the step waits for the response before moving on
        expect(createCorpayBankAccount).toHaveBeenCalledTimes(1);
        expect(createCorpayBankAccount).toHaveBeenCalledWith(expect.any(Object), POLICY_ID);
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it.each([
        ['leaves the step instead of opening the editable sub pages once the account is created', '2026-11-30 10:00:00', 1, 0],
        ['goes back to the previous sub page before the account is created', undefined, 0, 1],
    ])('%s', async (_title, created, expectedLeaves, expectedPrevPages) => {
        // Given the confirmation sub page with or without a created bank account
        await setReimbursementAccount(created);
        const onBackButtonPress = jest.fn();
        render(
            <BankInfo
                policyID={POLICY_ID}
                onSubmit={jest.fn()}
                onBackButtonPress={onBackButtonPress}
            />,
        );
        await waitForBatchedUpdates();

        // When the user presses Back
        fireEvent.press(screen.getByTestId('back'));

        // Then the detail forms only open while their changes can still be sent to Corpay
        expect(onBackButtonPress).toHaveBeenCalledTimes(expectedLeaves);
        expect(mockPrevPage).toHaveBeenCalledTimes(expectedPrevPages);
    });

    it.each([
        ['locks the summary rows once the account is created', '2026-11-30 10:00:00', 'no-chevron', 0],
        ['keeps the summary rows editable before the account is created', undefined, 'chevron', 1],
    ])('%s', async (_title, created, expectedHint, expectedMoves) => {
        // Given the confirmation sub page with or without a created bank account
        await setReimbursementAccount(created);
        const onMove = jest.fn();
        const subPageProps: SubPageProps = {isEditing: false, onNext: jest.fn(), onMove, currentPageName: 'confirmation'};
        render(
            <Confirmation
                {...subPageProps}
                corpayFields={corpayFields}
                policyID={POLICY_ID}
            />,
        );
        await waitForBatchedUpdates();

        // When the user presses a bank detail row
        const row = screen.getByTestId('row-accountNumber');
        fireEvent.press(row);

        // Then the row only opens the edit page while the details can still be sent to Corpay
        expect(row).toHaveProp('accessibilityHint', expectedHint);
        expect(onMove).toHaveBeenCalledTimes(expectedMoves);
    });
});
